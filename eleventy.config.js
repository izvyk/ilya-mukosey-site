const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const Image = require('@11ty/eleventy-img').default;
const htmlmin = require('html-minifier-terser');
const markdownIt = require('markdown-it');
const sass = require('sass');

const YAML = require('yaml');

const site = require('./src/_data/site.json');
const i18n = require('./src/_data/i18n.js');

const LANGS = site.langs;
const isDev = Boolean(process.env.dev);
const md = markdownIt({ html: false, linkify: false, typographer: false });

// Links that leave the site open in a new tab, as on the legacy site.
const defaultLinkOpen = md.renderer.rules.link_open || ((tokens, idx, options, env, self) => self.renderToken(tokens, idx, options));
md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
  const href = tokens[idx].attrGet('href') || '';
  if (/^https?:\/\//.test(href) || /^\/data\//.test(href)) {
    tokens[idx].attrSet('target', '_blank');
    tokens[idx].attrSet('rel', 'noopener');
  }
  return defaultLinkOpen(tokens, idx, options, env, self);
};

const escapeAttribute = value => String(value ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const langPrefix = lang => (lang === LANGS[0] ? '' : `/${lang}`);

module.exports = function (eleventyConfig) {
  eleventyConfig.addDataExtension('yaml', contents => YAML.parse(contents));
  eleventyConfig.addGlobalData('env', { dev: isDev });

  // ?v=<hash> on the stylesheet and script, so a deploy reaches returning visitors at once;
  // their file names are fixed, unlike the hashed image names.
  const assetVersions = {};
  eleventyConfig.on('eleventy.before', () => {
    for (const [name, dir] of [['css', 'src/styles'], ['js', 'src/assets/js']]) {
      const hash = createHash('sha256');
      for (const file of fs.readdirSync(dir).sort()) hash.update(fs.readFileSync(path.join(dir, file)));
      assetVersions[name] = hash.digest('hex').slice(0, 10);
    }
  });
  eleventyConfig.addFilter('version', name => assetVersions[name]);
  // Generated images live in a cache outside the output, keyed by dependency versions, and only
  // the variants a build uses are copied into it (same approach as lena-mukosey-site).
  const cacheKey = createHash('sha256').update(fs.readFileSync('package-lock.json')).digest('hex').slice(0, 12);
  const imageFiles = new Map();
  eleventyConfig.on('eleventy.before', () => imageFiles.clear());
  eleventyConfig.on('eleventy.after', ({ directories, incremental, runMode }) => {
    // directories.output follows --output; the older dir.output always pointed at public/.
    const outputDir = path.join(directories.output, 'assets', 'img');
    // Only a one-off build clears old variants. While serving, a failed rebuild would otherwise
    // leave the folder empty, because only images rendered in that rebuild get copied back.
    if (!incremental && runMode === 'build') fs.rmSync(outputDir, { recursive: true, force: true });
    fs.mkdirSync(outputDir, { recursive: true });
    for (const [filename, source] of imageFiles) fs.copyFileSync(source, path.join(outputDir, filename));
  });

  async function responsiveImage(source, widths) {
    if (process.env.fastImages) {
      // Template work without image processing: one placeholder entry per format.
      if (!fs.existsSync(source)) throw new Error(`Missing image ${source}`);
      const entry = { url: '/assets/svg/favicon.svg', width: 1, height: 1, srcset: '/assets/svg/favicon.svg 1w' };
      return { webp: [{ ...entry, sourceType: 'image/webp' }], jpeg: [{ ...entry, sourceType: 'image/jpeg' }] };
    }
    const metadata = await Image(source, {
      widths,
      formats: ['webp', 'jpeg'],
      sharpWebpOptions: { quality: 80 },
      sharpJpegOptions: { quality: 82, progressive: true },
      outputDir: `.cache/images/${cacheKey}`,
      urlPath: '/assets/img/',
    });
    for (const image of Object.values(metadata).flat()) imageFiles.set(image.filename, image.outputPath);
    return metadata;
  }

  function pictureHtml(metadata, { alt = '', sizes = '100vw', className = '', lazy = true, priority = false }) {
    const jpeg = metadata.jpeg;
    const largest = jpeg[jpeg.length - 1];
    const sources = Object.values(metadata)
      .map(format => `<source type="${format[0].sourceType}" srcset="${format.map(entry => entry.srcset).join(', ')}" sizes="${sizes}">`)
      .join('');
    // A grey box of the image's proportions shows until the image arrives (--placeholder in site.scss);
    // --ratio lets CSS size that box before the file arrives.
    const ratio = (largest.width / largest.height).toFixed(4);
    return `<picture${className ? ` class="${className}"` : ''} style="--ratio: ${ratio}">${sources}<img src="${jpeg[0].url}" width="${largest.width}" height="${largest.height}" alt="${escapeAttribute(alt)}"${lazy ? ' loading="lazy"' : ''}${priority ? ' fetchpriority="high"' : ''} decoding="async" onload="this.classList.add('is-loaded')"></picture>`;
  }

  // {% projectImage project, file, alt, kind %} where kind is "cover" or "slide".
  eleventyConfig.addAsyncShortcode('projectImage', async function (project, file, alt, kind = 'slide', lazy = true) {
    const source = path.join(path.dirname(project.inputPath), file);
    if (kind === 'cover') {
      // 125px = --cover in site.scss; 2x for dense screens. Most icons are 125px originals anyway.
      return pictureHtml(await responsiveImage(source, [125, 250]), { alt, sizes: '125px', className: 'cover', lazy });
    }
    // The slide area is the window minus the left column (--gutter) and right margin (--edge);
    // 700px is $mobile in site.scss, below which slides take the full width.
    return pictureHtml(await responsiveImage(source, [800, 1600]), { alt, sizes: '(max-width: 700px) 100vw, calc(100vw - 145px)', lazy, priority: !lazy });
  });

  eleventyConfig.addAsyncShortcode('assetImage', async function (file, alt, widths = [400], sizes = '400px', className = '', lazy = true) {
    return pictureHtml(await responsiveImage(path.join('src', 'assets', file), widths), { alt, sizes, className, lazy });
  });

  eleventyConfig.addAsyncShortcode('assetImageUrl', async function (file, width = 1600) {
    const metadata = await responsiveImage(path.join('src', 'assets', file), [width]);
    return metadata.jpeg[metadata.jpeg.length - 1].url;
  });

  eleventyConfig.addAsyncShortcode('ogImage', async function (project) {
    const file = project?.data.sections?.flatMap(s => s.items).find(item => item.image)?.image;
    // Pages without a project image (home, lists, awards...) preview with the wordmark.
    const source = file ? path.join(path.dirname(project.inputPath), file) : 'src/assets/og-default.png';
    const metadata = await responsiveImage(source, [1200]);
    const image = metadata.jpeg[0];
    return `<meta property="og:image" content="${site.url}${image.url}"><meta property="og:image:width" content="${image.width}"><meta property="og:image:height" content="${image.height}">`;
  });

  // SVGs are inlined so CSS can animate and recolour them.
  eleventyConfig.addShortcode('svg', name => fs.readFileSync(path.join('src', 'assets', 'svg', `${name}.svg`), 'utf8').trim());

  // ------------------------------------------------------------------------------------------
  // Text helpers

  eleventyConfig.addFilter('t', (key, lang) => {
    const entry = key.split('.').reduce((node, part) => node?.[part], i18n);
    if (!entry) throw new Error(`Missing translation "${key}"`);
    return entry[lang] ?? entry[LANGS[0]];
  });
  eleventyConfig.addFilter('l', (value, lang) => (value && typeof value === 'object' ? value[lang] || value[LANGS[0]] || '' : value ?? ''));
  eleventyConfig.addFilter('md', text => md.render(String(text ?? '')));
  eleventyConfig.addFilter('mdInline', text => md.renderInline(String(text ?? '')));
  eleventyConfig.addFilter('plain', text => String(text ?? '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\\(.)/g, '$1').replace(/[*_`#>]/g, '').replace(/\s+/g, ' ').trim());
  eleventyConfig.addFilter('truncate', (text, length = 160) => (text.length > length ? text.slice(0, length - 1).replace(/\s+\S*$/, '') + '…' : text));
  eleventyConfig.addFilter('localUrl', (url, lang) => langPrefix(lang) + url);
  eleventyConfig.addFilter('otherLang', lang => LANGS.find(other => other !== lang));
  eleventyConfig.addFilter('byYear', items => {
    const groups = [];
    // Newest year first, keeping the file order within a year.
    for (const item of [...items].sort((a, b) => b.year - a.year)) {
      if (groups.at(-1)?.year !== item.year) groups.push({ year: item.year, items: [] });
      groups.at(-1).items.push(item);
    }
    return groups;
  });
  eleventyConfig.addFilter('where', (items, key, value) => (items || []).filter(item => {
    const field = key.split('.').reduce((node, part) => node?.[part], item);
    return Array.isArray(field) ? field.includes(value) : field === value;
  }));
  // Gallery order of a project: every slide of every section, then the text ("info") view, in a
  // loop, as the legacy arrows went. Ids are the page's hash addresses: s<section>-<n>, 1-based.
  eleventyConfig.addFilter('slidesOf', data => {
    const slides = [];
    (data.sections || []).forEach((section, s) => (section.items || []).forEach((item, n) => {
      slides.push({ id: `s${s + 1}-${n + 1}`, section: s, n, item, sectionTitle: section.title });
    }));
    const order = [...slides.map(slide => slide.id), 'info'];
    const around = id => {
      const i = order.indexOf(id);
      return { prev: order[(i - 1 + order.length) % order.length], next: order[(i + 1) % order.length], position: i + 1 };
    };
    slides.forEach(slide => Object.assign(slide, around(slide.id)));
    const start = data.start === 'info' || !slides.length ? 'info'
      : `s${Math.min(Number(data.start) || 0, data.sections.length - 1) + 1}-1`;
    return { slides, info: around('info'), total: order.length, start };
  });
  eleventyConfig.addFilter('isPdf', url => /\.pdf(?:$|[?#])/i.test(String(url)));
  eleventyConfig.addFilter('pickCategories', (categories, ids) => (ids === 'all' ? categories : categories.filter(c => (ids || []).includes(c.id))));
  eleventyConfig.addShortcode('year', () => String(new Date().getFullYear()));

  // ------------------------------------------------------------------------------------------
  // Collections. Each project folder holds index.md with both languages plus its images; pages
  // for each language are generated from these collections by the templates in src/pages/.

  const byOrder = (a, b) => b.data.year - a.data.year
    || (a.data.rank ?? -1) - (b.data.rank ?? -1)
    || a.data.title.ru.localeCompare(b.data.title.ru, 'ru');

  eleventyConfig.addCollection('projects', api => api.getFilteredByGlob('src/projects/*/index.md')
    .filter(p => p.data.draft !== true)
    .sort(byOrder)
    .map(p => {
      p.data.slug = p.fileSlug;
      return p;
    }));

  const projectUrl = (slug, lang) => `${langPrefix(lang)}/projects/${slug}/`;
  eleventyConfig.addFilter('projectUrl', projectUrl);

  eleventyConfig.addCollection('projectPages', api => {
    const projects = api.getFilteredByGlob('src/projects/*/index.md').filter(p => p.data.draft !== true).sort(byOrder);
    return LANGS.flatMap(lang => projects.map(project => ({
      lang,
      project,
      url: projectUrl(project.fileSlug, lang),
      altUrl: projectUrl(project.fileSlug, LANGS.find(other => other !== lang)),
    })));
  });

  // Categories that have at least one project; the legacy site hid empty ones too.
  const usedCategories = api => {
    const used = new Set(api.getFilteredByGlob('src/projects/*/index.md').filter(p => p.data.draft !== true).flatMap(p => p.data.categories || []));
    return YAML.parse(fs.readFileSync('src/_data/categories.yaml', 'utf8')).filter(c => used.has(c.id));
  };
  eleventyConfig.addCollection('usedCategories', usedCategories);

  eleventyConfig.addCollection('listPages', api => {
    const categories = usedCategories(api);
    return LANGS.flatMap(lang => [null, ...categories].map(category => {
      const suffix = category ? `${category.id}/` : '';
      return {
        lang,
        category,
        url: `${langPrefix(lang)}/projects/${suffix}`,
        altUrl: `${langPrefix(LANGS.find(other => other !== lang))}/projects/${suffix}`,
      };
    }));
  });

  // Old addresses (/data/<id>.html?lang=en, port.html?type=N) keep working as redirect pages.
  // Old addresses (/data/<id>.html?lang=en&part=2&pic=3, port.html?type=N) keep working as redirect pages.
  eleventyConfig.addCollection('legacyRedirects', api => {
    const projects = api.getFilteredByGlob('src/projects/*/index.md').filter(p => p.data.legacyId && p.data.draft !== true);
    // Legacy gallery section index -> new section index, written by scripts/migrate-legacy.mjs.
    const legacySections = JSON.parse(fs.readFileSync('src/_data/legacy-sections.json', 'utf8'));
    // Category ids by legacy index (?type=N); an empty category has no page, so it maps to "".
    const used = new Set(usedCategories(api).map(c => c.id));
    const categoryIds = YAML.parse(fs.readFileSync('src/_data/categories.yaml', 'utf8')).map(c => (used.has(c.id) ? c.id : ''));
    const page = (from, to, extra = {}) => ({ from, to: { ru: to, en: `/en${to}` }, ...extra });
    return [
      ...projects.map(p => page(`/data/${p.data.legacyId}.html`, `/projects/${p.fileSlug}/`, { sections: legacySections[p.data.legacyId] || {} })),
      page('/data/port.html', '/projects/', { categoryIds }),
      page('/data/awards.html', '/awards/'),
      page('/data/press.html', '/press/'),
      page('/data/mukosey.html', '/bio/'),
      page('/data/about.html', '/bio/'),
      page('/data/index.html', '/'),
      // Pages of projects that were already hidden on the legacy site, and a test page.
      ...['astereo', 'dyh', 'svet_I', 'vidn', 'vjs'].map(id => page(`/data/${id}.html`, '/projects/')),
    ];
  });

  // ------------------------------------------------------------------------------------------
  // Styles: src/styles/site.scss becomes /assets/site.css.

  eleventyConfig.addTemplateFormats('scss');
  eleventyConfig.addExtension('scss', {
    outputFileExtension: 'css',
    compile(input, inputPath) {
      if (path.basename(inputPath).startsWith('_')) return undefined;
      const result = sass.compileString(input, { loadPaths: [path.dirname(inputPath)], style: isDev ? 'expanded' : 'compressed' });
      this.addDependencies(inputPath, result.loadedUrls.filter(url => url.protocol === 'file:').map(url => url.pathname));
      return () => result.css;
    },
  });

  if (!isDev) {
    eleventyConfig.addTransform('htmlmin', async function (content) {
      if (typeof this.page.outputPath !== 'string' || !this.page.outputPath.endsWith('.html')) return content;
      return htmlmin.minify(content, { collapseWhitespace: true, conservativeCollapse: true, removeComments: true, minifyCSS: true, minifyJS: true, useShortDoctype: true });
    });
  }

  // ------------------------------------------------------------------------------------------
  // Files served as they are.

  eleventyConfig.addPassthroughCopy({ 'src/legacy': '/' }); // old PDFs and mini-sites keep their URLs
  eleventyConfig.addPassthroughCopy({ 'src/static': '/' });
  eleventyConfig.addPassthroughCopy('src/assets/js');
  eleventyConfig.addPassthroughCopy('src/assets/svg');
  eleventyConfig.addPassthroughCopy('src/admin');
  eleventyConfig.ignores.add('src/admin/**');
  eleventyConfig.ignores.add('src/legacy/**');
  eleventyConfig.ignores.add('src/static/**');
  eleventyConfig.ignores.add('README.md');
  eleventyConfig.ignores.add('migration-report.md');
  eleventyConfig.ignores.add('CONTENT-ISSUES.md');

  eleventyConfig.setServerOptions({ showAllHosts: false });

  return {
    dir: { input: 'src', output: 'public', includes: '_includes', data: '_data' },
    templateFormats: ['njk', 'md', 'scss'],
    markdownTemplateEngine: false,
    htmlTemplateEngine: 'njk',
  };
};
