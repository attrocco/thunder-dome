// Builds desktop/src/app from studio/index.html: swaps CDN scripts, Google Fonts and model URLs for local copies.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), studio = path.join(root, '..', 'studio'), out = path.join(root, 'src', 'app'), nm = path.join(root, 'node_modules');
fs.rmSync(out, { recursive: true, force: true });
['libs', 'models', 'fonts'].forEach(d => fs.mkdirSync(path.join(out, d), { recursive: true }));
let s = fs.readFileSync(path.join(studio, 'index.html'), 'utf8');
const libs = {
  'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js': ['libs/three.min.js', 'three/build/three.min.js'],
  'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js': ['libs/jszip.min.js', 'jszip/dist/jszip.min.js'],
  'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js': ['libs/GLTFLoader.js', 'three/examples/js/loaders/GLTFLoader.js'],
  'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/OBJLoader.js': ['libs/OBJLoader.js', 'three/examples/js/loaders/OBJLoader.js'],
  'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/utils/SkeletonUtils.js': ['libs/SkeletonUtils.js', 'three/examples/js/utils/SkeletonUtils.js']
};
for (const [url, [rel, src]] of Object.entries(libs)) {
  const tag = '<script src="' + url + '"></script>';
  if (!s.includes(tag)) throw new Error('Missing script tag: ' + url);
  s = s.replace(tag, '<script src="' + rel + '"></script>');
  fs.copyFileSync(path.join(nm, src), path.join(out, rel));
}
s = s.replace('<link rel="preconnect" href="https://fonts.googleapis.com">\n', '');
s = s.replace(/<link href="https:\/\/fonts\.googleapis\.com\/css2\?family=Poppins[^"]*" rel="stylesheet">/, '<link href="fonts/fonts.css" rel="stylesheet">');
const imports = [];
for (const fam of ['poppins', 'rubik']) {
  const d = path.join(nm, '@fontsource', fam);
  fs.cpSync(path.join(d, 'files'), path.join(out, 'fonts', fam, 'files'), { recursive: true });
  for (const w of ['400', '500', '600', '700', '800']) { fs.copyFileSync(path.join(d, w + '.css'), path.join(out, 'fonts', fam, w + '.css')); imports.push('@import "' + fam + '/' + w + '.css";'); }
}
fs.writeFileSync(path.join(out, 'fonts', 'fonts.css'), imports.join('\n') + '\n');
s = s.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<script src="shim.js"></script>');
fs.copyFileSync(path.join(root, 'src', 'shim.js'), path.join(out, 'shim.js'));
const i = s.indexOf('RT.LIBURL='), j = s.indexOf('};', i) + 1;
const mp = JSON.parse(s.slice(i + 'RT.LIBURL='.length, j));
const local = {}; for (const k of Object.keys(mp)) local[k] = 'models/' + k + '.glb';
s = s.slice(0, i) + 'RT.LIBURL=' + JSON.stringify(local) + s.slice(j);
for (const f of fs.readdirSync(path.join(studio, 'models'))) if (f.endsWith('.glb')) fs.copyFileSync(path.join(studio, 'models', f), path.join(out, 'models', f));
const missing = Object.keys(mp).filter(k => !fs.existsSync(path.join(out, 'models', k + '.glb')));
if (missing.length) throw new Error('Missing models: ' + missing.join(', '));
fs.writeFileSync(path.join(out, 'index.html'), s);
console.log('App built with', Object.keys(mp).length, 'models');
