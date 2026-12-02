import ts from 'typescript';

function staticText(node: ts.Node | undefined): string | undefined {
  return node && (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))
    ? node.text
    : undefined;
}

function propertyPath(node: ts.Node): string[] | undefined {
  if (ts.isIdentifier(node)) return [node.text];
  if (ts.isPropertyAccessExpression(node)) {
    const parent = propertyPath(node.expression);
    return parent ? [...parent, node.name.text] : undefined;
  }
  if (ts.isElementAccessExpression(node)) {
    const parent = propertyPath(node.expression);
    const key = staticText(node.argumentExpression);
    return parent && key ? [...parent, key] : undefined;
  }
  return undefined;
}

export function collectMessageUsage(source: string, filename = 'source.ts'): Set<string> {
  const file = ts.createSourceFile(filename, source, ts.ScriptTarget.Latest, true);
  const translators = new Map<string, { namespace: string | undefined; scope: ts.Node }[]>();
  const translatorTypes = new Set<string>();
  const typeAliases = new Map<string, ts.TypeAliasDeclaration[]>();
  const dictionaries = new Map<string, string>();
  const used = new Set<string>();
  function collectTypes(node: ts.Node) {
    if (ts.isImportDeclaration(node)) {
      const path = staticText(node.moduleSpecifier);
      const bindings = node.importClause?.namedBindings;
      if (path?.endsWith('/i18n/messages') && bindings && ts.isNamedImports(bindings))
        for (const binding of bindings.elements)
          if ((binding.propertyName ?? binding.name).text === 'NamespacedTranslator')
            translatorTypes.add(binding.name.text);
    }
    if (ts.isTypeAliasDeclaration(node)) {
      const declarations = typeAliases.get(node.name.text) ?? [];
      declarations.push(node);
      typeAliases.set(node.name.text, declarations);
    }
    ts.forEachChild(node, collectTypes);
  }
  collectTypes(file);
  function alias(type: ts.TypeReferenceNode): ts.TypeNode | undefined {
    const declarations = typeAliases.get(type.typeName.getText(file));
    let scope: ts.Node | undefined = type;
    while (scope) {
      const declaration = declarations?.find((candidate) => candidate.parent === scope);
      if (declaration) return declaration.type;
      scope = scope.parent;
    }
    return undefined;
  }
  function typedNamespace(
    type: ts.TypeNode | undefined,
    seen = new Set<ts.Node>(),
  ): string | undefined {
    if (!type || seen.has(type)) return undefined;
    seen.add(type);
    if (ts.isParenthesizedTypeNode(type)) return typedNamespace(type.type, seen);
    if (!ts.isTypeReferenceNode(type)) return undefined;
    const namespace = type.typeArguments?.[0];
    if (
      translatorTypes.has(type.typeName.getText(file)) &&
      namespace &&
      ts.isLiteralTypeNode(namespace)
    )
      return staticText(namespace.literal);
    return typedNamespace(alias(type), seen);
  }
  function propertyNamespace(
    type: ts.TypeNode | undefined,
    name: string,
    seen = new Set<ts.Node>(),
  ): string | undefined {
    if (!type || seen.has(type)) return undefined;
    seen.add(type);
    if (ts.isTypeReferenceNode(type)) return propertyNamespace(alias(type), name, seen);
    if (ts.isParenthesizedTypeNode(type)) return propertyNamespace(type.type, name, seen);
    if (ts.isIntersectionTypeNode(type)) {
      const namespaces = new Set(
        type.types
          .map((part) => propertyNamespace(part, name, new Set(seen)))
          .filter((value) => value !== undefined),
      );
      return namespaces.size === 1 ? [...namespaces][0] : undefined;
    }
    if (!ts.isTypeLiteralNode(type)) return undefined;
    const property = type.members.find(
      (member) =>
        ts.isPropertySignature(member) &&
        (ts.isIdentifier(member.name) ? member.name.text : staticText(member.name)) === name,
    );
    return property && ts.isPropertySignature(property) ? typedNamespace(property.type) : undefined;
  }
  function addTranslator(name: string, namespace: string | undefined, scope: ts.Node) {
    const declarations = translators.get(name) ?? [];
    const previous = declarations.find((declaration) => declaration.scope === scope);
    if (previous) previous.namespace = namespace;
    else declarations.push({ namespace, scope });
    translators.set(name, declarations);
  }
  function dictionaryNamespace(node: ts.Node): string | undefined {
    if (ts.isIdentifier(node)) return dictionaries.get(node.text);
    if (ts.isAwaitExpression(node)) return dictionaryNamespace(node.expression);
    if (ts.isConditionalExpression(node)) {
      const left = dictionaryNamespace(node.whenTrue);
      return left !== undefined && left === dictionaryNamespace(node.whenFalse) ? left : undefined;
    }
    if (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      ['getCatalog', 'getCommonMessages'].includes(node.expression.text)
    )
      return '';
    if (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === 'getAdminMessages'
    )
      return 'admin-lite';
    return undefined;
  }
  function bindings(node: ts.Node) {
    if (ts.isParameter(node)) {
      if (ts.isIdentifier(node.name)) {
        const namespace = typedNamespace(node.type);
        addTranslator(node.name.text, namespace, node.parent);
      } else if (ts.isObjectBindingPattern(node.name)) {
        for (const element of node.name.elements) {
          if (!ts.isIdentifier(element.name)) continue;
          const property = element.propertyName;
          const name = property
            ? ts.isIdentifier(property)
              ? property.text
              : staticText(property)
            : element.name.text;
          const namespace = name ? propertyNamespace(node.type, name) : undefined;
          addTranslator(element.name.text, namespace, node.parent);
        }
      }
    }
    if (ts.isImportDeclaration(node)) {
      const path = staticText(node.moduleSpecifier);
      const name = node.importClause?.name?.text;
      const matched = path?.match(/messages\/[a-zA-Z][a-zA-Z0-9-]*\/([^/]+)\.json$/);
      if (name && matched?.[1]) dictionaries.set(name, matched[1] === 'common' ? '' : matched[1]);
    }
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name)) {
      let scope: ts.Node = node.parent;
      while (!ts.isBlock(scope) && !ts.isSourceFile(scope)) scope = scope.parent;
      addTranslator(node.name.text, typedNamespace(node.type), scope);
    }
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
      const dictionary = dictionaryNamespace(node.initializer);
      if (dictionary !== undefined) dictionaries.set(node.name.text, dictionary);
      let initializer = node.initializer;
      if (ts.isAwaitExpression(initializer)) initializer = initializer.expression;
      if (ts.isCallExpression(initializer)) {
        const callee = propertyPath(initializer.expression)?.at(-1);
        if (callee && ['getTranslations', 'useTranslations', 'createTranslator'].includes(callee)) {
          const first = initializer.arguments[0];
          let namespace = staticText(first);
          if (first && ts.isObjectLiteralExpression(first)) {
            const property = first.properties.find(
              (property) =>
                ts.isPropertyAssignment(property) && property.name.getText(file) === 'namespace',
            );
            if (property && ts.isPropertyAssignment(property))
              namespace = staticText(property.initializer);
            const messages = first.properties.find(
              (property) =>
                (ts.isPropertyAssignment(property) || ts.isShorthandPropertyAssignment(property)) &&
                property.name.getText(file) === 'messages',
            );
            if (
              messages &&
              (ts.isPropertyAssignment(messages) || ts.isShorthandPropertyAssignment(messages))
            ) {
              const prefix = dictionaryNamespace(
                ts.isPropertyAssignment(messages) ? messages.initializer : messages.name,
              );
              if (prefix) namespace = namespace ? `${prefix}.${namespace}` : prefix;
            }
          }
          let scope: ts.Node = node.parent;
          while (!ts.isBlock(scope) && !ts.isSourceFile(scope)) scope = scope.parent;
          addTranslator(node.name.text, namespace ?? '', scope);
        }
      }
    }
    ts.forEachChild(node, bindings);
  }
  bindings(file);
  function calls(node: ts.Node) {
    if (ts.isCallExpression(node)) {
      const path = propertyPath(node.expression);
      const name = path?.[0];
      if (name === 'adminLabels') {
        const selector = node.arguments[0];
        if (selector && (ts.isArrowFunction(selector) || ts.isFunctionExpression(selector))) {
          const parameter = selector.parameters[0]?.name;
          if (parameter && ts.isIdentifier(parameter)) {
            function labels(child: ts.Node) {
              const selected = propertyPath(child);
              if (selected && selected[0] === parameter?.getText(file) && selected.length > 1)
                used.add(`admin-lite.${selected.slice(1).join('.')}`);
              ts.forEachChild(child, labels);
            }
            labels(selector.body);
          }
        }
      }
      const declarations = name ? translators.get(name) : undefined;
      let current: ts.Node | undefined = node;
      let namespace: string | undefined;
      while (current) {
        const declared = declarations?.find((declaration) => declaration.scope === current);
        if (declared) {
          namespace = declared.namespace;
          break;
        }
        current = current.parent;
      }
      const key = staticText(node.arguments[0]);
      if (namespace !== undefined && key) used.add(namespace ? `${namespace}.${key}` : key);
    }
    const path = propertyPath(node);
    if (path && path.length > 1) {
      const first = path[0];
      const namespace = first ? dictionaries.get(first) : undefined;
      if (namespace !== undefined) {
        const key = path.slice(1).join('.');
        used.add(namespace ? `${namespace}.${key}` : key);
      }
    }
    ts.forEachChild(node, calls);
  }
  calls(file);
  return used;
}
