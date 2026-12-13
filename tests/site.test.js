// Checks the built site in public/ (run `npm test`, which builds first).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const YAML = require('yaml');

const root = path.join(__dirname, '..');
// The built site: public/ by default, or another --output folder, so tests need not touch a running dev server's output.
const out = path.resolve(root, process.env.SITE_OUTPUT || 'public');
const readYaml = file => YAML.parse(fs.readFileSync(path.join(root, file), 'utf8'));

const projectDirs = fs.readdirSync(path.join(root, 'src', 'projects'), { withFileTypes: true })
  .filter(entry => entry.isDirectory())
  .map(entry => entry.name);
const frontMatter = slug => YAML.parse(fs.readFileSync(path.join(root, 'src', 'projects', slug, 'index.md'), 'utf8').split(/^---$/m)[1]);
const projects = projectDirs.map(slug => ({ slug, data: frontMatter(slug) })).filter(p => p.data.draft !== true);

const htmlFiles = [];
(function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      // Legacy mini-sites under /data/images are served as they were.
      if (path.relative(out, full) !== path.join('data', 'images') && entry.name !== 'admin') walk(full);
    } else if (entry.name.endsWith('.html')) htmlFiles.push(full);
  }
})(out);

const existsInOutput = url => {
  const clean = decodeURIComponent(url.split(/[?#]/)[0]);
  const target = path.join(out, clean);
  if (clean.endsWith('/')) return fs.existsSync(path.join(target, 'index.html'));
  return fs.existsSync(target);
};

test('every project has a Russian and an English page', () => {
  for (const { slug } of projects) {
    assert.ok(fs.existsSync(path.join(out, 'projects', slug, 'index.html')), `/projects/${slug}/`);
    assert.ok(fs.existsSync(path.join(out, 'en', 'projects', slug, 'index.html')), `/en/projects/${slug}/`);
  }
});

test('old project addresses redirect to the new pages', () => {
  for (const { slug, data } of projects.filter(p => p.data.legacyId)) {
    const html = fs.readFileSync(path.join(out, 'data', `${data.legacyId}.html`), 'utf8');
    assert.match(html, new RegExp(`/projects/${slug}/`), `data/${data.legacyId}.html`);
    assert.match(html, new RegExp(`/en/projects/${slug}/`), `data/${data.legacyId}.html (English)`);
  }
  for (const page of ['port', 'awards', 'press', 'mukosey', 'astereo', 'dyh', 'svet_I', 'vidn', 'vjs']) {
    assert.ok(fs.existsSync(path.join(out, 'data', `${page}.html`)), `data/${page}.html`);
  }
});

test('redirect pages translate old query strings', () => {
  const vm = require('node:vm');
  const run = (file, search, hash = '') => {
    const script = fs.readFileSync(path.join(out, 'data', file), 'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
    let target;
    vm.runInNewContext(script, { location: { search, hash, replace: url => { target = url; } } });
    return target;
  };
  assert.equal(run('amma.html', '?lang=en'), '/en/projects/amma-norilsk/');
  assert.equal(run('amma.html', '?type=0&part=5&pic=0&lang=ru'), '/projects/amma-norilsk/#info');
  assert.equal(run('amma.html', '?type=0&part=1&pic=2&lang=ru'), '/projects/amma-norilsk/#s2-3');
  assert.equal(run('port.html', '?type=8&lang=en'), '/en/projects/media/');
  assert.equal(run('port.html', '?type=4&lang=ru'), '/projects/', 'empty category falls back to all projects');
  assert.equal(run('awards.html', '?lang=ru', '#dmiblago0'), '/awards/#dmiblago0');
});

test('internal links and images point to files that exist', () => {
  const broken = [];
  for (const file of htmlFiles) {
    const html = fs.readFileSync(file, 'utf8');
    for (const [, attr, url] of html.matchAll(/\s(href|src|srcset|data-src)="([^"]+)"/g)) {
      const urls = attr === 'srcset' ? url.split(',').map(part => part.trim().split(' ')[0]) : [url];
      for (const u of urls) {
        if (!u.startsWith('/') || u.startsWith('//')) continue;
        // Legacy documents may be kept on the server only, outside Git (src/legacy/ absent).
        if (u.startsWith('/data/images/') && !fs.existsSync(path.join(root, 'src', 'legacy'))) continue;
        if (!existsInOutput(u)) broken.push(`${path.relative(out, file)}: ${u}`);
      }
    }
  }
  assert.deepEqual(broken, []);
});

test('pages contain no template leftovers', () => {
  for (const file of htmlFiles) {
    const html = fs.readFileSync(file, 'utf8');
    assert.doesNotMatch(html, />\s*(undefined|null|\[object Object\])\s*</, path.relative(out, file));
    assert.doesNotMatch(html, /\{\{|\{%/, path.relative(out, file));
  }
});

test('projects use known categories and existing related projects', () => {
  const categoryIds = readYaml('src/_data/categories.yaml').map(c => c.id);
  const slugs = new Set(projects.map(p => p.slug));
  for (const { slug, data } of projects) {
    assert.ok(data.title?.ru && data.title?.en, `${slug}: title in both languages`);
    assert.ok(Number.isInteger(data.year), `${slug}: year`);
    for (const c of data.categories) assert.ok(categoryIds.includes(c), `${slug}: category ${c}`);
    for (const other of data.related || []) assert.ok(slugs.has(other), `${slug}: related ${other}`);
  }
});

test('awards and press point to existing projects', () => {
  const slugs = new Set(projects.map(p => p.slug));
  for (const award of readYaml('src/_data/awards.yaml')) assert.ok(slugs.has(award.project), `award ${award.id}: ${award.project}`);
  for (const item of readYaml('src/_data/press.yaml')) {
    for (const slug of item.projects || []) assert.ok(slugs.has(slug), `press "${item.title.ru}": ${slug}`);
  }
});

test('CMS categories match the site categories', () => {
  const config = YAML.parse(fs.readFileSync(path.join(root, 'src', 'admin', 'config.yml'), 'utf8'));
  const field = config.collections.find(c => c.name === 'projects').fields.find(f => f.name === 'categories');
  assert.deepEqual(field.options.map(o => o.value), readYaml('src/_data/categories.yaml').map(c => c.id));
});
