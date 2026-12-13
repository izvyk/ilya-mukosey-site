# mukosey.com

Bilingual Eleventy site of Ilya Mukosey (architecture / design / media). It replaces the legacy hand-written site, whose design it keeps. Russian pages are at `/`, English ones under `/en/`.

## Development

Use Node.js 24.

```sh
npm ci
npm run dev                 # http://localhost:8080
fastImages=1 npm run dev    # skips image processing, for template work
npm run build               # output: public/
npm test                    # build and checks
```

The first build converts every project image to WebP and JPEG, which takes a couple of minutes; results are cached in `.cache/images/` and reused afterwards. Tests check `public/`, or the folder in `SITE_OUTPUT`.

## Content

- Projects: `src/projects/<name>/index.md` with the project's images next to it. One file holds both languages. The folder name is the page address: `/projects/<name>/`.
- Awards, press, biography: `src/_data/awards.yaml`, `press.yaml`, `bio.yaml`. Text fields use Markdown.
- Contacts: `src/_data/contacts.json`. Categories: `src/_data/categories.yaml`, also editable in the CMS (add only, at the end); their order matters for old `port.html?type=N` links.
- Interface strings: `src/_data/i18n.js`.
- Editing in the browser: Sveltia CMS at `/admin/` (sign in with a GitHub token, or "Work with Local Repository" in Chrome/Edge).

A project page shows one slide at a time; the address of a slide is `#s<section>-<n>` (both from 1) and `#info` is the text view. Without JavaScript all slides are shown in a column.

## Old site

`scripts/migrate-legacy.mjs` converted the legacy site (`../htdocs`) into this structure by running its JavaScript data files in a sandbox; `migration-report.md` lists what it found. Re-running it overwrites the projects, data files and `src/legacy/`, so do not run it again after content has been edited here.

Old addresses keep working: `/data/<old-id>.html?lang=en` and `port.html`, `awards.html`, `press.html`, `mukosey.html` are redirect pages, and legacy PDFs and embedded mini-sites in `src/legacy/` are served at their old URLs under `/data/images/`.

Pixel graphics in `src/assets/svg/` were redrawn from the legacy GIFs on a clean grid: the corner logo and its hover state, the wordmark, and the walking fish (it walks on hover or tap).

## Deployment

Cloudflare Workers Builds deploys every push to `master` (build command `npm test`, deploy command `npx wrangler deploy`) to the test address `ilya.mukosey.de`, which Cloudflare Access limits to the family. `wrangler.jsonc` serves `public/` as static assets on that domain only; `src/static/_headers` sets caching and protects `/admin/`. Legacy documents (`src/legacy/`) are not in Git, so the test deployment does not have the old PDFs.

The public server behind mukosey.com is not deployed to yet.
