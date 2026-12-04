import ts from 'typescript';

import { legalDocuments } from '../content/legal-registry';

export type AuditLocale = 'ru' | 'uk';
export type TextEntry = {
  file: string;
  key: string;
  screen: string;
  locale: AuditLocale;
  text: string;
  seed: boolean;
  demo: boolean;
  persona?: string;
  styleExempt?: boolean;
};

const technical =
  /^(?:id|slug|url|href|src|externalId|email|password|storageKey|filename|mimeType|type|kind|blockType|blockName|version|documentVersion|format|style|mode|direction|relationTo|collection|locale|language|createdAt|updatedAt|publishedAt|status|key|countryCode|timezone|\w*(?:Url|Path|Id))$/u;

export function catalogEntries(value: unknown, file: string, locale: AuditLocale): TextEntry[] {
  const entries: TextEntry[] = [];
  function walk(node: unknown, keys: string[]) {
    if (typeof node === 'string') {
      entries.push({
        file,
        locale,
        text: node,
        key: keys.join('.'),
        screen: `${file.replace(/^messages\/(?:ru|uk)\//u, '').replace(/\.json$/u, '')}/${keys.slice(0, -1).join('.') || 'root'}`,
        seed: false,
        demo: false,
      });
    } else if (node && typeof node === 'object') {
      for (const [key, child] of Object.entries(node)) walk(child, [...keys, key]);
    }
  }
  walk(value, []);
  return entries;
}

function name(node: ts.Node): string | undefined {
  if (ts.isIdentifier(node) || ts.isStringLiteral(node)) return node.text;
  return undefined;
}

function tupleType(type: ts.TypeNode | undefined, labelled = false): boolean {
  if (!type) return false;
  if (ts.isTypeOperatorNode(type) || ts.isParenthesizedTypeNode(type))
    return tupleType(type.type, labelled);
  if (ts.isTypeReferenceNode(type)) {
    if (type.typeName.getText() === 'Label') return true;
    return type.typeName.getText() === 'Record' && tupleType(type.typeArguments?.[1], labelled);
  }
  return (
    ts.isTupleTypeNode(type) &&
    type.elements.length === 2 &&
    (labelled ||
      type.elements.every(
        (item, index) =>
          ts.isNamedTupleMember(item) && item.name.getText() === (index === 0 ? 'ru' : 'uk'),
      )) &&
    type.elements.every(
      (item) =>
        (ts.isNamedTupleMember(item) ? item.type : item).kind === ts.SyntaxKind.StringKeyword,
    )
  );
}

function labelTuple(array: ts.ArrayLiteralExpression, filename: string): boolean {
  if (array.elements.length !== 2 || !array.elements.every(ts.isStringLiteralLike)) return false;
  let container: ts.Node = array;
  while (container.parent) {
    const parent = container.parent;
    if (ts.isCallExpression(parent)) {
      const call = parent.expression.getText();
      const argument = parent.arguments.indexOf(container as ts.Expression);
      return (
        (/^f\.[\w]+$/u.test(call) && argument === 1) ||
        (filename.endsWith('/schema/fields.ts') &&
          /^(?:text|number|select|rel)$/u.test(call) &&
          argument === 1) ||
        (/^(?:label|adminLabel)$/u.test(call) && argument === 0)
      );
    }
    if (ts.isAsExpression(parent) || ts.isSatisfiesExpression(parent)) {
      if (tupleType(parent.type)) return true;
    }
    if (
      ts.isPropertyAssignment(parent) &&
      (/label/iu.test(name(parent.name) ?? '') ||
        (filename.endsWith('/badges/catalog.ts') &&
          ['title', 'description'].includes(name(parent.name) ?? '')))
    )
      return true;
    if (ts.isVariableDeclaration(parent)) {
      return (
        tupleType(parent.type, /label/iu.test(parent.name.getText())) ||
        /label/iu.test(parent.name.getText())
      );
    }
    if (
      ts.isFunctionDeclaration(parent) ||
      ts.isFunctionExpression(parent) ||
      ts.isArrowFunction(parent) ||
      ts.isMethodDeclaration(parent)
    ) {
      if (tupleType(parent.type)) return true;
      if ('name' in parent && parent.name && /label/iu.test(parent.name.getText())) return true;
      return (
        ts.isArrowFunction(parent) &&
        ts.isVariableDeclaration(parent.parent) &&
        /label/iu.test(parent.parent.name.getText())
      );
    }
    // A nested arbitrary array is not a bilingual label just because an outer call uses labels.
    if (ts.isArrayLiteralExpression(parent) || ts.isSourceFile(parent)) return false;
    container = parent;
  }
  return false;
}

function literalLocale(node: ts.Node, filename: string, text: string): AuditLocale {
  if (/\.uk\.[cm]?tsx?$/u.test(filename)) return 'uk';
  if (/\.ru\.[cm]?tsx?$/u.test(filename)) return 'ru';

  let current = node;
  while (current.parent) {
    const parent = current.parent;
    if (
      ts.isArrayLiteralExpression(parent) &&
      parent.elements.length === 3 &&
      parent.elements.every(ts.isStringLiteralLike) &&
      /^[a-z][\w-]*$/u.test((parent.elements[0] as ts.StringLiteral).text)
    )
      return parent.elements.indexOf(current as ts.Expression) === 2 ? 'uk' : 'ru';
    if (ts.isObjectLiteralExpression(parent)) {
      const property = parent.properties.find(
        (candidate) => ts.isPropertyAssignment(candidate) && name(candidate.name) === 'locale',
      );
      if (
        property &&
        ts.isPropertyAssignment(property) &&
        ts.isStringLiteral(property.initializer) &&
        (property.initializer.text === 'ru' || property.initializer.text === 'uk')
      )
        return property.initializer.text;
    }
    if (ts.isPropertyAssignment(parent)) {
      const key = name(parent.name);
      if (key === 'ru' || key === 'uk') return key;
    }
    if (ts.isConditionalExpression(parent)) {
      const condition = parent.condition.getText();
      const matched = condition.match(/(===|==|!==|!=)\s*['"](ru|uk)['"]/u);
      if (matched) {
        const positive = (matched[2] === 'uk') !== matched[1]?.startsWith('!') ? 'uk' : 'ru';
        return current === parent.whenTrue ? positive : positive === 'uk' ? 'ru' : 'uk';
      }
    }
    if (ts.isArrayLiteralExpression(parent) && labelTuple(parent, filename))
      return parent.elements.indexOf(current as ts.Expression) === 1 ? 'uk' : 'ru';
    current = parent;
  }
  return /[іїєґ]/iu.test(text) ? 'uk' : 'ru';
}

/** Parse source, never execute a seed or initialize Payload to inspect its copy. */
export function sourceEntries(source: string, file: string): TextEntry[] {
  const ast = ts.createSourceFile(
    file,
    source,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const entries: TextEntry[] = [];
  function visit(node: ts.Node) {
    if (
      ts.isStringLiteral(node) ||
      ts.isNoSubstitutionTemplateLiteral(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddle(node) ||
      ts.isTemplateTail(node) ||
      ts.isJsxText(node)
    ) {
      const text = node.text.trim();
      let context: ts.Node = node;
      let localized = /\.(?:ru|uk)\.[cm]?tsx?$/u.test(file);
      let nestedCall = false;
      let field: string | undefined;
      while (context.parent && !ts.isSourceFile(context.parent)) {
        if (ts.isCallExpression(context.parent)) nestedCall = true;
        if (ts.isArrayLiteralExpression(context.parent) && labelTuple(context.parent, file))
          localized = true;
        if (ts.isPropertyAssignment(context.parent)) {
          const property = name(context.parent.name);
          field ??= property;
          if (!nestedCall && (property === 'ru' || property === 'uk')) localized = true;
        }
        context = context.parent;
      }
      const forumCategory =
        file.includes('/demo/forum.') &&
        ts.isArrayLiteralExpression(node.parent) &&
        node.parent.elements.length === 4 &&
        node.parent.elements[0] === node;
      const moduleReference =
        ts.isImportDeclaration(node.parent) ||
        ts.isExportDeclaration(node.parent) ||
        (ts.isCallExpression(node.parent) &&
          node.parent.expression.kind === ts.SyntaxKind.ImportKeyword);
      const directive =
        ts.isExpressionStatement(node.parent) &&
        ts.isSourceFile(node.parent.parent) &&
        /^use (?:client|server|strict)$/u.test(text);
      const readerField =
        ts.isPropertyAssignment(node.parent) &&
        node.parent.initializer === node &&
        /^(?:title|description|caption|alt|summary|body|text|question|answer|subject|preheader|heading|intro)$/u.test(
          name(node.parent.name) ?? '',
        );
      const seed = /(?:^|\/)(?:demo\/|seed[^/]*\.)/u.test(file);
      if (
        text &&
        !/^\/[^\s]+$/u.test(text) &&
        !moduleReference &&
        !directive &&
        !forumCategory &&
        (/[а-яіїєґ]/iu.test(text) ||
          ts.isJsxText(node) ||
          ((localized || (seed && readerField)) && !technical.test(field ?? '')))
      ) {
        const position = ast.getLineAndCharacterOfPosition(node.getStart(ast));
        const keys: string[] = [];
        let parent = node.parent;
        while (parent && !ts.isSourceFile(parent)) {
          if (ts.isPropertyAssignment(parent)) keys.unshift(name(parent.name) ?? 'field');
          if (ts.isVariableDeclaration(parent)) keys.unshift(parent.name.getText(ast));
          parent = parent.parent;
        }
        const base = {
          file,
          key: `${keys.join('.') || 'text'}:${position.line + 1}:${position.character + 1}`,
          screen: `${file}:${keys.slice(0, 2).join('.') || 'copy'}`,
          locale: literalLocale(node, file, text),
          text,
          seed,
          demo: file.includes('/demo/'),
        };
        if (file.includes('/demo/forum.') && text.includes(' | ')) {
          for (const [index, reply] of text.split(' | ').entries())
            entries.push({ ...base, key: `${base.key}.reply.${index}`, text: reply });
        } else entries.push(base);
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(ast);
  return entries;
}

/** JSON exports require explicit locale; metadata and Lexical formatting aren't reader text. */
export function exportEntries(value: unknown, file: string): TextEntry[] {
  const entries: TextEntry[] = [];
  function walk(
    node: unknown,
    keys: string[],
    locale?: AuditLocale,
    lexical = false,
    exempt = false,
    collection?: string,
  ) {
    if (!node || typeof node !== 'object') return;
    const object = node as Record<string, unknown>;
    const ownLocale = object.locale === 'ru' || object.locale === 'uk' ? object.locale : locale;
    const ownCollection = typeof object.collection === 'string' ? object.collection : collection;
    const legal =
      (ownCollection === 'legalDocuments' && object.lawyerReviewed === true) ||
      (ownCollection === 'pages' &&
        object.lawyerReviewRequired === false &&
        legalDocuments.some(({ key }) => key === object.key));
    for (const [key, child] of Object.entries(object)) {
      const childLocale = key === 'ru' || key === 'uk' ? key : ownLocale;
      const path = [...keys, key];
      if (typeof child === 'string' && !technical.test(key) && (!lexical || key === 'text')) {
        if (!childLocale) throw new Error(`Missing ru/uk locale: ${file}#${path.join('.')}`);
        entries.push({
          file,
          key: path.join('.'),
          screen: `${file}:${keys.slice(0, 3).join('.')}`,
          locale: childLocale,
          text: child,
          seed: false,
          demo: false,
          styleExempt: exempt || legal,
        });
      } else if (child && typeof child === 'object') {
        walk(
          child,
          path,
          childLocale,
          key === 'fields' ? false : lexical || key === 'root',
          exempt || legal,
          ownCollection,
        );
      }
    }
  }
  walk(value, []);
  return entries;
}
