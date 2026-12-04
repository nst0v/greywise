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
  const dictionaryTypes = new Map<string, string>();
  const dictionaryFactories = new Map<string, string>();
  const typeAliases = new Map<string, ts.TypeAliasDeclaration[]>();
  const dictionaries = new Map<string, { namespace: string | undefined; scope: ts.Node }[]>();
  const used = new Set<string>();
  function collectTypes(node: ts.Node) {
    if (ts.isImportDeclaration(node)) {
      const path = staticText(node.moduleSpecifier);
      const bindings = node.importClause?.namedBindings;
      if (path?.endsWith('/i18n/messages') && bindings && ts.isNamedImports(bindings))
        for (const binding of bindings.elements)
          if ((binding.propertyName ?? binding.name).text === 'NamespacedTranslator')
            translatorTypes.add(binding.name.text);
      const copyModules = [
        ['public-content', 'content', 'ContentCopy', 'contentCopy'],
        ['advertising', 'advertising', undefined, 'advertisingCopy'],
        ['settings', 'settings', undefined, 'settingsCopy'],
        ['analytics', 'analytics', undefined, 'analyticsCopy'],
      ] as const;
      for (const [directory, namespace, type, factory] of copyModules) {
        const matches =
          path?.endsWith(`/${directory}/copy`) ||
          (path === './copy' && filename.split('/').at(-2) === directory);
        if (matches && bindings && ts.isNamedImports(bindings))
          for (const binding of bindings.elements) {
            const imported = (binding.propertyName ?? binding.name).text;
            if (imported === type) dictionaryTypes.set(binding.name.text, namespace);
            if (imported === factory) dictionaryFactories.set(binding.name.text, namespace);
          }
      }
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
    dictionary = false,
  ): string | undefined {
    if (!type || seen.has(type)) return undefined;
    seen.add(type);
    if (ts.isParenthesizedTypeNode(type)) return typedNamespace(type.type, seen, dictionary);
    if (!ts.isTypeReferenceNode(type)) return undefined;
    const resolved = alias(type);
    if (resolved) return typedNamespace(resolved, seen, dictionary);
    if (dictionary) {
      const namespace = dictionaryTypes.get(type.typeName.getText(file));
      if (namespace !== undefined) return namespace;
      if (['Pick', 'Readonly'].includes(type.typeName.getText(file)))
        return typedNamespace(type.typeArguments?.[0], seen, true);
    }
    const namespace = type.typeArguments?.[0];
    if (
      !dictionary &&
      translatorTypes.has(type.typeName.getText(file)) &&
      namespace &&
      ts.isLiteralTypeNode(namespace)
    )
      return staticText(namespace.literal);
    return undefined;
  }
  function propertyNamespace(
    type: ts.TypeNode | undefined,
    name: string,
    seen = new Set<ts.Node>(),
    dictionary = false,
  ): string | undefined {
    if (!type || seen.has(type)) return undefined;
    seen.add(type);
    if (ts.isTypeReferenceNode(type)) {
      const wrapper = type.typeName.getText(file);
      if (dictionary && ['Pick', 'Readonly'].includes(wrapper)) {
        const keys = type.typeArguments?.[1];
        const parts = keys && ts.isUnionTypeNode(keys) ? keys.types : keys ? [keys] : [];
        if (
          wrapper === 'Pick' &&
          !parts.some((part) => ts.isLiteralTypeNode(part) && staticText(part.literal) === name)
        )
          return undefined;
        return propertyNamespace(type.typeArguments?.[0], name, seen, true);
      }
      return propertyNamespace(alias(type), name, seen, dictionary);
    }
    if (ts.isParenthesizedTypeNode(type))
      return propertyNamespace(type.type, name, seen, dictionary);
    if (ts.isIntersectionTypeNode(type)) {
      const namespaces = new Set(
        type.types
          .map((part) => propertyNamespace(part, name, new Set(seen), dictionary))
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
    return property && ts.isPropertySignature(property)
      ? typedNamespace(property.type, new Set(), dictionary)
      : undefined;
  }
  function addBinding(
    bindings: typeof dictionaries,
    name: string,
    namespace: string | undefined,
    scope: ts.Node,
  ) {
    const declarations = bindings.get(name) ?? [];
    const previous = declarations.find((declaration) => declaration.scope === scope);
    if (previous) previous.namespace = namespace;
    else declarations.push({ namespace, scope });
    bindings.set(name, declarations);
  }
  function bindingNamespace(
    bindings: typeof dictionaries,
    name: string,
    node: ts.Node,
  ): string | undefined {
    const declarations = bindings.get(name);
    let current: ts.Node | undefined = node;
    while (current) {
      const declaration = declarations?.find((candidate) => candidate.scope === current);
      if (declaration) return declaration.namespace;
      current = current.parent;
    }
    return undefined;
  }
  function dictionaryNamespace(node: ts.Node): string | undefined {
    if (ts.isIdentifier(node)) return bindingNamespace(dictionaries, node.text, node);
    const path = propertyPath(node);
    if (path && path.length > 1 && path[0]) {
      const namespace = bindingNamespace(dictionaries, path[0], node);
      if (namespace !== undefined) return [namespace, ...path.slice(1)].filter(Boolean).join('.');
    }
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
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression))
      return dictionaryFactories.get(node.expression.text);
    return undefined;
  }
  function bindings(node: ts.Node) {
    if (ts.isParameter(node)) {
      if (ts.isIdentifier(node.name)) {
        const namespace = typedNamespace(node.type);
        addBinding(translators, node.name.text, namespace, node.parent);
        addBinding(
          dictionaries,
          node.name.text,
          typedNamespace(node.type, new Set(), true),
          node.parent,
        );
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
          addBinding(translators, element.name.text, namespace, node.parent);
          addBinding(
            dictionaries,
            element.name.text,
            name ? propertyNamespace(node.type, name, new Set(), true) : undefined,
            node.parent,
          );
        }
      }
    }
    if (ts.isImportDeclaration(node)) {
      const path = staticText(node.moduleSpecifier);
      const name = node.importClause?.name?.text;
      const matched = path?.match(/messages\/[a-zA-Z][a-zA-Z0-9-]*\/([^/]+)\.json$/);
      if (name && matched?.[1])
        addBinding(dictionaries, name, matched[1] === 'common' ? '' : matched[1], file);
    }
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name)) {
      let scope: ts.Node = node.parent;
      while (!ts.isBlock(scope) && !ts.isSourceFile(scope)) scope = scope.parent;
      addBinding(translators, node.name.text, typedNamespace(node.type), scope);
      addBinding(dictionaries, node.name.text, typedNamespace(node.type, new Set(), true), scope);
    }
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
      const dictionary = dictionaryNamespace(node.initializer);
      if (dictionary !== undefined) {
        let scope: ts.Node = node.parent;
        while (!ts.isBlock(scope) && !ts.isSourceFile(scope)) scope = scope.parent;
        addBinding(dictionaries, node.name.text, dictionary, scope);
      }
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
          addBinding(translators, node.name.text, namespace ?? '', scope);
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
      const namespace = name ? bindingNamespace(translators, name, node) : undefined;
      const key = staticText(node.arguments[0]);
      if (namespace !== undefined && key) used.add(namespace ? `${namespace}.${key}` : key);
    }
    const path = propertyPath(node);
    if (path && path.length > 1) {
      const first = path[0];
      const namespace = first ? bindingNamespace(dictionaries, first, node) : undefined;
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
