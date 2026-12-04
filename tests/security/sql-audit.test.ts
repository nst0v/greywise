import { readFileSync, readdirSync } from 'node:fs';

import ts from 'typescript';
import { describe, expect, it } from 'vitest';

function files(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = `${directory}/${entry.name}`;
    return entry.isDirectory() ? files(path) : [path];
  });
}

const sourceFiles = files('src').filter(
  (file) => file.endsWith('.ts') && !file.includes('.test.') && !file.includes('/migrations/'),
);

function quotedIdentifier(expression: ts.Expression): boolean {
  if (!ts.isCallExpression(expression)) return false;
  if (ts.isIdentifier(expression.expression)) return expression.expression.text === 'quote';
  if (!ts.isPropertyAccessExpression(expression.expression)) return false;
  const target = expression.expression.expression;
  return (
    expression.expression.name.text === 'join' &&
    ts.isCallExpression(target) &&
    ts.isPropertyAccessExpression(target.expression) &&
    target.expression.name.text === 'map' &&
    target.arguments.some(
      (argument) =>
        ts.isArrowFunction(argument) &&
        !ts.isBlock(argument.body) &&
        quotedIdentifier(argument.body),
    )
  );
}

function sqlTag(tag: ts.Expression): boolean {
  if (ts.isIdentifier(tag)) return tag.text === 'sql';
  if (!ts.isPropertyAccessExpression(tag) || tag.name.text !== 'sql') return false;
  const target = tag.expression;
  if (!ts.isParenthesizedExpression(target) || !ts.isAwaitExpression(target.expression))
    return false;
  const imported = target.expression.expression;
  return (
    ts.isCallExpression(imported) &&
    imported.expression.kind === ts.SyntaxKind.ImportKeyword &&
    imported.arguments[0] !== undefined &&
    ts.isStringLiteral(imported.arguments[0]) &&
    imported.arguments[0].text === '@payloadcms/db-postgres'
  );
}

describe('raw SQL trust boundaries', () => {
  it('uses Drizzle parameter templates or PostgreSQL placeholders at every runtime query site', () => {
    const violations: string[] = [];
    let sites = 0;
    for (const path of sourceFiles) {
      const source = ts.createSourceFile(
        path,
        readFileSync(path, 'utf8'),
        ts.ScriptTarget.Latest,
        true,
      );
      const declarations = new Map<string, ts.Expression>();
      function collect(node: ts.Node) {
        if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer)
          declarations.set(node.name.text, node.initializer);
        ts.forEachChild(node, collect);
      }
      collect(source);
      function parameterized(expression: ts.Expression): boolean {
        if (ts.isTaggedTemplateExpression(expression)) return sqlTag(expression.tag);
        if (ts.isConditionalExpression(expression))
          return parameterized(expression.whenTrue) && parameterized(expression.whenFalse);
        if (ts.isIdentifier(expression)) {
          const declaration = declarations.get(expression.text);
          return (
            declaration !== undefined && declaration !== expression && parameterized(declaration)
          );
        }
        return false;
      }
      function visit(node: ts.Node) {
        if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
          const operation = node.expression.name.text;
          const input = node.arguments[0];
          const location = `${path}:${source.getLineAndCharacterOfPosition(node.getStart()).line + 1}`;
          if (node.expression.getText(source) === 'sql.raw')
            violations.push(`${location}: sql.raw`);
          if (operation === 'execute' || operation === 'query') {
            sites++;
            const valid =
              input &&
              (operation === 'execute'
                ? parameterized(input)
                : ts.isStringLiteral(input) ||
                  ts.isNoSubstitutionTemplateLiteral(input) ||
                  (path === 'src/modules/demo/purge.ts' &&
                    ts.isTemplateExpression(input) &&
                    input.templateSpans.every((span) => quotedIdentifier(span.expression))));
            if (!valid) violations.push(`${location}: unreviewed ${operation} argument`);
          }
        }
        ts.forEachChild(node, visit);
      }
      visit(source);
    }
    expect(sites).toBeGreaterThan(200);
    expect(violations).toEqual([]);
  });
});
