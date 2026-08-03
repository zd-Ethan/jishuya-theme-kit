import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import {
  normalizePath,
  readPackageVersion,
  readText,
  sha256,
  WORKSPACE_ROOT,
} from './shared';

interface VariableCatalog {
  library: string;
  version: string;
  sourceFiles: string[];
  sourceHash: string;
  variables: string[];
}

function uniqueMatches(content: string, expression: RegExp): string[] {
  return [...content.matchAll(expression)]
    .map((match) => match[1])
    .filter((value): value is string => Boolean(value))
    .filter((value, index, values) => values.indexOf(value) === index)
    .sort();
}

async function createCatalog(
  library: string,
  packageRoot: string,
  sourceFiles: string[],
  expression: RegExp,
): Promise<VariableCatalog> {
  const contents = await Promise.all(sourceFiles.map((file) => readText(file)));
  return {
    library,
    version: await readPackageVersion(packageRoot),
    sourceFiles: sourceFiles.map((file) => normalizePath(path.relative(WORKSPACE_ROOT, file))),
    sourceHash: sha256(contents.join('\n')),
    variables: uniqueMatches(contents.join('\n'), expression),
  };
}

async function extractVxeCatalog(
  label: string,
  pcUiRoot: string,
  tableRoot: string,
): Promise<VariableCatalog> {
  const sourceFiles = [
    path.join(pcUiRoot, 'es/style.css'),
    path.join(tableRoot, 'es/style.css'),
  ];
  const catalog = await createCatalog(
    label,
    tableRoot,
    sourceFiles,
    /(--vxe-[a-z0-9-]*color[a-z0-9-]*)\s*:/g,
  );
  catalog.version = `${await readPackageVersion(pcUiRoot)} / ${await readPackageVersion(tableRoot)}`;
  return catalog;
}

async function main(): Promise<void> {
  const nodeModules = path.join(WORKSPACE_ROOT, 'node_modules');
  const outputDirectory = path.join(WORKSPACE_ROOT, 'generated/catalogs');
  const arcoRoot = path.join(nodeModules, '@arco-design/web-vue');
  const naiveRoot = path.join(nodeModules, 'naive-ui');
  const currentVxePcRoot = path.join(nodeModules, 'vxe-pc-ui');
  const currentVxeTableRoot = path.join(nodeModules, 'vxe-table');
  const legacyVxePcRoot = path.join(nodeModules, 'vxe-pc-ui-legacy');
  const legacyVxeTableRoot = path.join(nodeModules, 'vxe-table-legacy');

  const catalogs = await Promise.all([
    createCatalog(
      'Arco Design Vue',
      arcoRoot,
      [
        path.join(arcoRoot, 'es/style/theme/global.less'),
        path.join(arcoRoot, 'es/style/theme/component.less'),
        path.join(arcoRoot, 'es/style/theme/css-variables.less'),
      ],
      /(@[a-z][a-z0-9_-]*)\s*:/gi,
    ),
    createCatalog(
      'Naive UI',
      naiveRoot,
      [
        path.join(naiveRoot, 'es/_styles/common/light.mjs'),
        path.join(naiveRoot, 'es/_styles/common/dark.mjs'),
        path.join(naiveRoot, 'es/button/styles/light.d.ts'),
        path.join(naiveRoot, 'es/input/styles/light.d.ts'),
        path.join(naiveRoot, 'es/card/styles/light.d.ts'),
        path.join(naiveRoot, 'es/menu/styles/light.d.ts'),
        path.join(naiveRoot, 'es/tabs/styles/light.d.ts'),
      ],
      /^\s{2,8}([a-z][a-zA-Z0-9]+):/gm,
    ),
    extractVxeCatalog('VXE current', currentVxePcRoot, currentVxeTableRoot),
    extractVxeCatalog('VXE legacy', legacyVxePcRoot, legacyVxeTableRoot),
  ]);

  await mkdir(outputDirectory, { recursive: true });
  await Promise.all(
    catalogs.map((catalog) => {
      const fileName = `${catalog.library.toLowerCase().replaceAll(/[^a-z0-9]+/g, '-')}.json`;
      return writeFile(
        path.join(outputDirectory, fileName),
        `${JSON.stringify(catalog, null, 2)}\n`,
        'utf8',
      );
    }),
  );

  for (const catalog of catalogs) {
    console.log(`${catalog.library}: ${catalog.variables.length} 个变量 (${catalog.version})`);
  }
}

await main();
