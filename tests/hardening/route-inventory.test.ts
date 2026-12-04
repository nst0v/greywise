import { readFile, readdir } from 'node:fs/promises';

import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { accessRoutes, authoredServerActions } from './access-routes';

const methods = ['GET', 'POST', 'DELETE', 'PUT', 'PATCH', 'OPTIONS', 'HEAD'];
function exportedFunctions(source: string) {
  const parsed = ts.createSourceFile('source.tsx', source, ts.ScriptTarget.Latest, true);
  return parsed.statements.flatMap((statement) => {
    if (
      !ts.canHaveModifiers(statement) ||
      !ts.getModifiers(statement)?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword)
    )
      return [];
    if (ts.isFunctionDeclaration(statement) && statement.name) return [statement.name.text];
    if (ts.isVariableStatement(statement))
      return statement.declarationList.declarations.flatMap((declaration) =>
        ts.isIdentifier(declaration.name) ? [declaration.name.text] : [],
      );
    return [];
  });
}

describe('security scanner inventory drift', () => {
  it('covers every filesystem page and every exported route method', async () => {
    const files = await readdir('src/app', { recursive: true });
    const routes = files
      .filter((file) => /(?:^|\/)(?:page\.tsx|route\.tsx?)$/u.test(file))
      .map((file) => `src/app/${file}`)
      .sort();
    expect(accessRoutes.map(({ source }) => source).sort()).toEqual(routes);
    expect(new Set(accessRoutes.map(({ source }) => source)).size).toBe(routes.length);
    for (const route of accessRoutes) {
      if (route.source.endsWith('/page.tsx')) continue;
      expect([...route.methods].sort(), route.source).toEqual(
        exportedFunctions(await readFile(route.source, 'utf8'))
          .filter((name) => methods.includes(name))
          .sort(),
      );
    }
  });
  it('covers every authored server action module and its exported actions', async () => {
    const files = (await readdir('src', { recursive: true })).filter(
      (file) => /\.(?:ts|tsx)$/u.test(file) && !file.endsWith('.test.ts'),
    );
    const modules: string[] = [];
    for (const file of files) {
      const source = await readFile(`src/${file}`, 'utf8');
      if (/^['"]use server['"];$/mu.test(source) || /^\s+'use server';$/mu.test(source))
        modules.push(`src/${file}`);
    }
    expect(modules.sort()).toEqual(Object.keys(authoredServerActions).sort());
    for (const [file, names] of Object.entries(authoredServerActions)) {
      if (file.endsWith('/layout.tsx')) continue;
      expect(
        exportedFunctions(await readFile(file, 'utf8'))
          .filter((name) => !['CopyResult'].includes(name))
          .sort(),
        file,
      ).toEqual([...names].sort());
    }
  });
});
