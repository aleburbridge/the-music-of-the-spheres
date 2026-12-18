# Music of the Spheres

[Listen at stuffbyalex.net/the-music-of-the-spheres/](https://stuffbyalex.net/the-music-of-the-spheres/)

With Node.js 22, run `npm ci` and then `npm start` to open a local server at
[localhost:3000](http://127.0.0.1:3000/).

`npm run build` creates a static site in `dist/`. The build and local server
share the list of public files in `files.js`. Keep asset URLs relative so they
work under the project path.

Every push to `master` builds and deploys this repository through GitHub Actions
to GitHub Pages. The project inherits the custom domain from
[aleburbridge.github.io](https://github.com/aleburbridge/aleburbridge.github.io).
