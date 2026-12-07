const { readFile } = require('node:fs/promises');
const { createServer } = require('node:http');
const { join } = require('node:path');

const files = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/index.html', ['index.html', 'text/html; charset=utf-8']],
  ['/favicon.png', ['favicon.png', 'image/png']],
  ['/style.css', ['style.css', 'text/css; charset=utf-8']],
  ['/mots.js', ['mots.js', 'text/javascript; charset=utf-8']],
  ['/audio.js', ['audio.js', 'text/javascript; charset=utf-8']],
  ['/vendor/astronomy.js', ['node_modules/astronomy-engine/astronomy.browser.min.js', 'text/javascript; charset=utf-8']],
  ['/vendor/tone.js', ['node_modules/tone/build/Tone.js', 'text/javascript; charset=utf-8']],
  ['/vendor/silkscreen.woff2', ['node_modules/@fontsource/silkscreen/files/silkscreen-latin-400-normal.woff2', 'font/woff2']],
]);

const server = createServer(async (request, response) => {
  const [pathname] = request.url.split('?');
  const file = files.get(pathname);
  if (!file) {
    response.writeHead(404).end('Not found.');
    return;
  }

  const [filename, contentType] = file;
  try {
    const content = await readFile(join(__dirname, filename));
    response.writeHead(200, { 'Content-Type': contentType, 'Content-Length': content.length });
    response.end(request.method === 'HEAD' ? undefined : content);
  } catch (error) {
    console.error(error.message);
    response.writeHead(500).end('Could not load the page resource. Run npm install and restart the server.');
  }
});

const port = Number(process.env.PORT ?? 3000);
server.listen(port, '127.0.0.1', () => {
  console.log('Music of the Spheres is running at http://127.0.0.1:' + server.address().port);
});
