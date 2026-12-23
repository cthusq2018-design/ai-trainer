// Builds app.css (replaces the Tailwind Play CDN). Rebuild after changing classes in index.html:
//   npx tailwindcss@3.4.17 -c scripts/tailwind.config.js -i scripts/tailwind.in.css -o app.css --minify
// Classes are always written as whole strings (also inside ternaries), so the scanner finds them;
// the safelist only covers classes that may be produced outside index.html (e.g. the AI or the dictionaries).
module.exports = {
  content: ['./index.html', './i18n.ru.js', './i18n.en.js'],
  safelist: ['opacity-60', 'opacity-80', 'pointer-events-none', 'line-through'],
  theme: { extend: {} },
  plugins: []
};
