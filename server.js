const { readFile } = require('node:fs/promises');
const { createServer } = require('node:http');
const { join } = require('node:path');
const files = require('./files');

const server = createServer(async (request, response) => {
  const [pathname] = request.url.split('?');
  const file = files.get(pathname === '/' ? '/index.html' : pathname);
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
