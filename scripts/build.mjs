import { build, context } from 'esbuild';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const watch = process.argv.includes('--watch');
const options = {
  entryPoints: ['src/index.js'],
  bundle: true,
  inject: ['src/lib/base64.js'],
  platform: 'browser',
  target: 'es2020',
  format: 'iife',
  minify: !watch,
  legalComments: 'eof',
  outfile: 'dist/index.js',
  metafile: true,
};
if (watch) {
  const ctx = await context(options);
  await ctx.watch();
  console.log('Watching extension source...');
} else {
  const result = await build(options);
  // Preserve third-party licenses for the code shipped in the standalone bundle.
  const packages = new Set();
  for (const file of Object.keys(result.metafile.inputs)) {
    const match = /^node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(file);
    if (match) packages.add(match[1]);
  }
  const licenses = [];
  for (const name of [...packages].sort()) {
    const dir = join('node_modules', name);
    const metadata = JSON.parse(await readFile(join(dir, 'package.json'), 'utf8'));
    const filename = (await readdir(dir)).find(file => /^licen[cs]e(?:\..*)?$/i.test(file));
    const notice = filename
      ? await readFile(join(dir, filename), 'utf8')
      : `License: ${metadata.license}\nAuthor: ${metadata.author}\nSource: ${metadata.repository?.url}\nNo separate license text in the published package.`;
    licenses.push(`${name}@${metadata.version}\n${notice}`);
  }
  await writeFile('dist/THIRD_PARTY_NOTICES.txt', licenses.join('\n\n---\n\n') + '\n');
}
