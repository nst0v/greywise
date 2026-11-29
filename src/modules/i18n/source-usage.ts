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
  const translators = new Map<string, { namespace: string; scope: ts.Node }[]>();
  const dictionaries = new Map<string, string>();
  const used = new Set<string>();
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
    if (ts.isImportDeclaration(node)) {
      const path = staticText(node.moduleSpecifier);
      const name = node.importClause?.name?.text;
      const matched = path?.match(/messages\/[a-zA-Z][a-zA-Z0-9-]*\/([^/]+)\.json$/);
      if (name && matched?.[1]) dictionaries.set(name, matched[1] === 'common' ? '' : matched[1]);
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
          const declarations = translators.get(node.name.text) ?? [];
          declarations.push({ namespace: namespace ?? '', scope });
          translators.set(node.name.text, declarations);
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
