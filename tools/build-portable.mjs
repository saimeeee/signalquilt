// Build the downloadable edition from the same files that run on GitHub Pages.
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const source = new URL('../', import.meta.url);
const destination = process.argv[2];
if (!destination || process.argv.length !== 3) {
  console.error('Usage: node tools/build-portable.mjs OUTPUT.html');
  process.exit(2);
}

const read = async (name) => (await readFile(new URL(name, source), 'utf8')).replaceAll('\r\n', '\n');
if (resolve(destination) === fileURLToPath(new URL('index.html', source))) {
  throw new Error('Choose a destination other than the source index.html.');
}

let html = await read('index.html');
for (const match of html.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="([\w.-]+\.css)"[^>]*>/gi)) {
  const css = await read(match[1]);
  html = html.replace(match[0], () => `<style>\n${css}\n</style>`);
}
// Inlining a deferred script executes it immediately. Place the bundle after the DOM.
const scripts = [];
for (const match of html.matchAll(/<script\b[^>]*src="([\w.-]+\.js)"[^>]*><\/script>/gi)) {
  const code = (await read(match[1])).replace(/<\/script/gi, '<\\/script');
  scripts.push(`<script>\n${code}\n</script>`);
  html = html.replace(match[0], '');
}
if (!scripts.length) throw new Error('No source scripts were found.');
const license = (await read('LICENSE')).replaceAll('--', '‐‐');
html = html.replace('</body>', () => `<!--\n${license}\n-->\n${scripts.join('\n')}\n</body>`);
await writeFile(destination, html, { flag: 'wx' });
console.log(`Built ${destination}`);
