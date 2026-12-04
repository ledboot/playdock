const fs = require('node:fs');
const path = require('node:path');

const loaderPath = path.join(
  __dirname,
  '..',
  'node_modules',
  'next',
  'dist',
  'compiled',
  '@next',
  'font',
  'dist',
  'google',
  'loader.js',
);

if (!fs.existsSync(loaderPath)) {
  process.exit(0);
}

const source = fs.readFileSync(loaderPath, 'utf8');
const patchedToken = 'const m = /\\.(woff|woff2|eot|ttf|otf)(?:$|\\?)/';
if (source.includes(patchedToken)) {
  process.exit(0);
}

const target = 'const ext = /\\.(woff|woff2|eot|ttf|otf)$/.exec(googleFontFileUrl)[1];';
const replacement =
  'const m = /\\.(woff|woff2|eot|ttf|otf)(?:$|\\?)/.exec(googleFontFileUrl); const ext = m ? m[1] : "woff2";';

if (!source.includes(target)) {
  console.error('Unexpected Next.js google font loader format at:', loaderPath);
  process.exit(1);
}

fs.writeFileSync(loaderPath, source.replace(target, replacement));
