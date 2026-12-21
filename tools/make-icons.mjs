// Membuat src/legacy/icons.css: hanya ikon Tabler yang dipakai, font woff2 dari node_modules (offline).
import { readFileSync, writeFileSync } from 'node:fs';
const used = new Set();
for (const f of ['index.html', 'public/legacy/app.js']) for (const m of readFileSync(f, 'utf8').matchAll(/\bti-([a-z0-9-]+)/g)) used.add(m[1]);
const css = readFileSync('node_modules/@tabler/icons-webfont/tabler-icons.css', 'utf8');
const rules = [];
for (const name of [...used].sort()) {
  const m = css.match(new RegExp(`\\.ti-${name}:before\\s*\\{\\s*content:\\s*"([^"]+)"`));
  if (!m) { console.error('missing icon', name); process.exitCode = 1; continue; }
  rules.push(`.ti-${name}:before{content:"${m[1]}"}`);
}
writeFileSync('src/legacy/icons.css', `/* Dibuat oleh tools/make-icons.mjs — Tabler Icons 2.44.0 (MIT) */
@font-face{font-family:"tabler-icons";font-style:normal;font-weight:400;src:url("@tabler/icons-webfont/fonts/tabler-icons.woff2") format("woff2")}
.ti{font-family:"tabler-icons"!important;speak:none;font-style:normal;font-weight:normal;font-variant:normal;text-transform:none;line-height:1;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale}
${rules.join('\n')}
`);
console.log(rules.length, 'icons');
