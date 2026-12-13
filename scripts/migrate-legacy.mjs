#!/usr/bin/env node
// One-off migration of the legacy mukosey.com (htdocs/) into this Eleventy site.
//
// The legacy site keeps its content in JavaScript that builds pages with document.write:
// data/scripts/projectlist.js (project list), data/scripts/pro/<id>.js (facts, links,
// galleries, embeds), data/scripts/studio.js (awards, press) and the description text inside
// each data/<id>.html. Rather than parse that JavaScript, this script runs it in a vm sandbox
// with stubbed browser globals, once per language, and reads the arrays it fills.
//
// Usage: node scripts/migrate-legacy.mjs [path/to/htdocs] [--no-media]
// Writes src/projects/<slug>/, src/_data/{categories,awards,press,bio}.yaml, src/legacy/
// and migration-report.md. Re-running overwrites generated files.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { parse as parseHtml } from 'node-html-parser';
import TurndownService from 'turndown';
import YAML from 'yaml';
import { textCorrections, embedCorrections } from './legacy-corrections.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const copyMedia = !args.includes('--no-media');
const legacyRoot = path.resolve(args.find(a => !a.startsWith('--')) ?? path.join(root, '..', 'htdocs'));
const legacyData = path.join(legacyRoot, 'data');
const out = {
  projects: path.join(root, 'src', 'projects'),
  data: path.join(root, 'src', '_data'),
  legacy: path.join(root, 'src', 'legacy'),
  awards: path.join(root, 'src', 'assets', 'awards'),
  bio: path.join(root, 'src', 'assets', 'bio'),
};

const LANGS = ['ru', 'en'];
const report = { warnings: [], copied: new Set(), documents: new Set(), missing: new Set(), corrections: [] };
const warn = msg => report.warnings.push(msg);

// Category ids in the legacy index order (ProTags), which old ?type=N links use.
const CATEGORY_IDS = ['buildings', 'territories', 'transport', 'interiors', 'residential-interiors',
  'small-objects', 'exhibitions', 'concepts', 'media', 'education-culture'];
// Default gallery sections (legacy pro0.js Lmenu), index 5 is the text ("Info") view.
const SECTION_DEFAULT_SUFFIX = ['gr', 'ph', 'vd', 'mp', 'pn'];

// ---------------------------------------------------------------------------------------------
// Running the legacy scripts

const readScript = name => fs.readFileSync(path.join(legacyData, 'scripts', name), 'utf8').replace(/^﻿/, '');
const scripts = Object.fromEntries(['proarrays.js', 'protags.js', 'projectlist.js', 'studio.js', 'pro0.js']
  .map(name => [name, new vm.Script(readScript(name), { filename: name })]));

function legacyContext(lang, { id = '', description = '', title = '' } = {}) {
  const Lang = LANGS.indexOf(lang);
  const ctx = {
    Lang,
    LS: LANGS,
    datez: new Date(),
    console,
    location: { search: Lang ? '?lang=en' : '?lang=ru', pathname: `/data/${id}.html`, hostname: 'mukosey.com', hash: '' },
    history: { replaceState() {}, pushState() {} },
    document: {
      title,
      getElementById: elementId => (elementId === 'description' ? { content: description } : null),
      write() {},
    },
  };
  vm.createContext(ctx);
  for (const name of ['proarrays.js', 'protags.js', 'projectlist.js', 'studio.js']) scripts[name].runInContext(ctx);
  return ctx;
}

// Plain JSON copy, so values from the sandbox realm behave like normal arrays here.
const plain = value => JSON.parse(JSON.stringify(value ?? null));

// ---------------------------------------------------------------------------------------------
// HTML to Markdown

const turndown = new TurndownService({ emDelimiter: '*', strongDelimiter: '**', linkStyle: 'inlined' });
turndown.remove(['script', 'style']);
turndown.addRule('underline', { filter: ['u'], replacement: content => content });
turndown.addRule('nobr', { filter: node => node.nodeName === 'NOBR', replacement: content => content });

let projectUrlsById = new Map(); // legacy id -> slug, filled before any text is converted
const legacySections = {}; // legacy id -> { legacy section index: new section index }

const isExternal = href => /^(https?:)?\/\//i.test(href) || /^(mailto|tel):/i.test(href);
const localPrefix = lang => (lang === 'en' ? '/en' : '');

// Old internal links become new URLs; old relative files get their old public path under /data/.
// Legacy section index -> new section index for the project whose text is being converted.
let currentSectionMap = null;

// Gallery position as the project page addresses it: #s<section>-<item>, both 1-based, or #info.
function galleryAnchor(part, pic) {
  if (part === 5 || !currentSectionMap?.has(part)) return '#info';
  return `#s${currentSectionMap.get(part) + 1}-${pic + 1}`;
}

function rewriteHref(rawHref, lang) {
  let href = rawHref.trim().replace(/\s+/g, ' ');
  const jump = href.match(/partNum=(\d+);\s*iPic=(\d+)/);
  if (jump) return galleryAnchor(Number(jump[1]), Number(jump[2]));
  if (!href || href.startsWith('#') || /^javascript:/i.test(href)) return href;
  const own = href.match(/^https?:\/\/(www\.)?mukosey\.(com|ru)(\/.*)?$/i);
  if (own) href = own[3] || '/';
  if (isExternal(href)) return href;

  const [pathPart, hash = ''] = href.split('#');
  const cleanPath = pathPart.split('?')[0].replace(/^\.\.\//, '/').replace(/^\.\//, '');
  const page = cleanPath.replace(/^\/?(data\/)?/, '');
  const anchor = hash ? '#' + hash : '';
  const prefix = localPrefix(lang);

  if (cleanPath === '/' || /^\/?index\.html$/.test(cleanPath)) return prefix + '/';
  const pageName = page.replace(/\.html$/, '');
  if (/\.html$/.test(page) && !page.includes('/')) {
    if (projectUrlsById.has(pageName)) return `${prefix}/projects/${projectUrlsById.get(pageName)}/${anchor}`;
    const pages = { port: 'projects', awards: 'awards', press: 'press', mukosey: 'bio', about: 'bio', team: 'bio' };
    if (pages[pageName]) return `${prefix}/${pages[pageName]}/${anchor}`;
  }
  // Any other relative path is a legacy file such as images/foo.pdf; it keeps its public URL.
  const legacyPath = cleanPath.startsWith('/') ? cleanPath.slice(1) : 'data/' + cleanPath;
  registerDocument(legacyPath);
  return '/' + encodeURI(decodeURI(legacyPath)) + anchor;
}

function registerDocument(legacyPath) {
  const source = path.join(legacyRoot, decodeURI(legacyPath));
  if (fs.existsSync(source) && fs.statSync(source).isFile()) report.documents.add(decodeURI(legacyPath));
  else report.missing.add(decodeURI(legacyPath));
}

function rewriteLinksInHtml(html, lang) {
  // Anchors are never self-closing; the legacy data has typos such as href="..."en/>.
  const doc = parseHtml(`<div>${String(html).replace(/(<a\b[^>]*?")[a-z]*\/>/gi, '$1>')}</div>`);
  for (const a of doc.querySelectorAll('a')) {
    const href = a.getAttribute('href');
    if (href == null) continue;
    const rewritten = rewriteHref(href, lang);
    // team.html never existed; javascript: links without a gallery position do nothing.
    if (!rewritten || rewritten === '#' || /^javascript:/i.test(rewritten) || /team\.html/.test(href)) a.replaceWith(a.innerHTML);
    else a.setAttribute('href', rewritten);
  }
  return doc.firstChild.innerHTML;
}

const tidyMarkdown = md => md
  .replace(/ /g, ' ')
  .replace(/[ \t]+\n/g, '\n')
  .replace(/\n{3,}/g, '\n\n')
  .trim();

// Inline fragment (fact values, titles): no paragraphs.
function inlineMarkdown(html, lang) {
  if (html == null) return '';
  const md = turndown.turndown(rewriteLinksInHtml(String(html).replace(/<br\s*\/?>/gi, ' '), lang));
  return tidyMarkdown(md).replace(/\s*\n+\s*/g, ' ');
}

// Description text: the legacy pages mark every paragraph with <BR>.
function blockMarkdown(html, lang) {
  const chunks = String(html).replace(/<!--[\s\S]*?-->/g, '').split(/(?:\s*<br\s*\/?>\s*)+/i);
  return chunks.map(chunk => tidyMarkdown(turndown.turndown(rewriteLinksInHtml(chunk, lang))))
    .filter(Boolean).join('\n\n');
}

const decodeText = html => tidyMarkdown(parseHtml(`<div>${String(html ?? '')}</div>`).text).replace(/\s+/g, ' ');
const stripLabel = label => decodeText(label).replace(/:\s*$/, '').trim();
// Menu labels were hand-wrapped for a narrow column: "Визуали-<BR>зации", "Map+<BR>Street".
const menuLabel = label => decodeText(String(label ?? '')
  .replace(/-\s*<br\s*\/?>\s*/gi, '\u00ad') // keep the hand-made break point as a soft hyphen
  .replace(/\s*<br\s*\/?>\s*/gi, ' '))
  .replace(/\s*([+&/])\s*/g, ' $1 ')
  .trim();

// ---------------------------------------------------------------------------------------------
// Files

function copyFile(source, target) {
  report.copied.add(path.relative(root, target));
  if (!copyMedia) return true;
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(source, target);
  return true;
}

function copyLegacyImage(legacyRelative, targetDir) {
  const source = path.join(legacyData, legacyRelative);
  if (!fs.existsSync(source)) {
    report.missing.add('data/' + legacyRelative);
    return null;
  }
  const name = path.basename(legacyRelative);
  copyFile(source, path.join(targetDir, name));
  return name;
}

function slugify(text) {
  return text.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/&[a-z]+;/g, ' ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

// ---------------------------------------------------------------------------------------------
// Projects

function readProjectHtml(id) {
  const html = fs.readFileSync(path.join(legacyData, `${id}.html`), 'utf8');
  const doc = parseHtml(html, { comment: true });
  const description = doc.querySelector('meta[name=description]')?.getAttribute('content') ?? '';
  const title = doc.querySelector('title')?.text ?? '';
  const h1 = doc.querySelector('h1');
  const heading = Object.fromEntries(LANGS.map(lang =>
    [lang, decodeText(h1?.querySelector(lang === 'ru' ? '.rus' : '.eng')?.innerHTML ?? '')]));

  // The description sits between the "ТЕКСТ" comment and the closing of its wrapper span.
  const textBlock = html.split('<!-- ТЕКСТ -->')[1]?.split(/<\/SPAN>\s*<\/SPAN>\s*<\/DIV>/i)[0] ?? '';
  const text = {};
  for (const [lang, cls] of [['ru', 'rus'], ['en', 'eng']]) {
    const match = textBlock.match(new RegExp(`<SPAN class="${cls}">([\\s\\S]*?)(?=<SPAN class="(?:rus|eng)">|$)`, 'i'));
    text[lang] = (match?.[1] ?? '').replace(/<\/SPAN>\s*$/i, '');
  }
  if (!textBlock) warn(`${id}: description block not found`);
  return { description, title, heading, text };
}

function runProject(lang, project, page) {
  const ctx = legacyContext(lang, { id: project.id, description: page.description, title: page.title });
  ctx.proName = project.id;
  ctx.proNum = ctx.Projects.findIndex(p => p[0] === project.id);
  scripts['pro0.js'].runInContext(ctx);
  const file = `pro/${project.id}.js`;
  new vm.Script(readScript(file), { filename: file }).runInContext(ctx);
  return plain({
    DATA: ctx.DATA, pText: ctx.pText, links: ctx.exDATA[0], conPro: ctx.conPro,
    Lmenu: ctx.Lmenu, iframes: ctx.iframes, pagenames: ctx.pagenames,
  });
}

const pick = (value, lang) => (Array.isArray(value) ? value[LANGS.indexOf(lang)] ?? value[0] : value);

// Legacy facts: DATA[i] = [label, ...values]; shown only when DATA[i][1] is set.
function factValue(index, values, lang) {
  if (index === 0) return values.map(v => pick(v, lang)).filter(Boolean).join(', ');
  if (index === 5) {
    return values.map(v => pick(v, lang)).filter(Boolean)
      .reduce((acc, v, i, all) => acc + v + (i === all.length - 1 ? '' : /:\s*$/.test(v) ? ' ' : ', '), '');
  }
  return values.map(v => pick(v, lang) ?? '').join('');
}

function buildFacts(runs) {
  const facts = [];
  const count = Math.max(runs.ru.DATA.length, runs.en.DATA.length);
  for (let i = 0; i < count; i++) {
    const shown = LANGS.filter(lang => runs[lang].DATA[i]?.[1]);
    if (!shown.length) continue;
    const fact = { label: {}, value: {} };
    for (const lang of LANGS) {
      const row = runs[lang].DATA[i] ?? [];
      fact.label[lang] = stripLabel(pick(row[0], lang) ?? '');
      fact.value[lang] = inlineMarkdown(factValue(i, row.slice(1), lang), lang);
    }
    facts.push(fact);
  }
  return facts;
}

function buildSections(project, runs, bundleDir) {
  const counts = project.counts;
  const sections = [];
  const sectionIndexMap = new Map();
  for (let i = 0; i < 5; i++) {
    const picCount = counts[i] ?? 0;
    const frames = runs.ru.iframes[i] ?? null;
    const itemCount = frames ? frames.length : picCount;
    if (!itemCount) continue;
    const suffix = pick(runs.ru.Lmenu[i]?.[1], 'ru') ?? SECTION_DEFAULT_SUFFIX[i];
    const titleOf = lang => {
      const label = runs[lang].Lmenu[i]?.[0];
      return menuLabel(Array.isArray(label) ? label[0] : label);
    };
    const section = { title: { ru: titleOf('ru'), en: titleOf('en') }, items: [] };
    if (frames && picCount > frames.length) warn(`${project.id}: section ${i} has ${picCount} images but only ${frames.length} were reachable; extra images kept`);
    const total = Math.max(itemCount, picCount);
    for (let k = 0; k < total; k++) {
      const item = {};
      if (k < picCount) {
        const file = copyLegacyImage(`images/${project.id}/${project.id}${suffix}${k}.jpg`, bundleDir);
        if (!file) continue;
        item.image = file;
      } else {
        const src = String(frames[k]).trim();
        if (!isExternal(src) && /\.(jpe?g|png|gif)$/i.test(src)) {
          const file = copyLegacyImage(src.replace(/^\/?(data\/)?/, ''), bundleDir);
          if (!file) continue;
          item.image = file;
        } else {
          item.embed = isExternal(src) ? src.replace(/^http:\/\/(www\.)?youtube/, 'https://www.youtube') : rewriteHref(src, 'ru');
          for (const [wrong, right, note] of embedCorrections) {
            if (item.embed.startsWith(wrong)) {
              report.corrections.push(`${project.id}: embed ${wrong} -> ${right.slice(0, 60)}... (${note})`);
              item.embed = right + item.embed.slice(wrong.length);
            }
          }
          if (/^http:\/\//.test(item.embed)) warn(`${project.id}: embed ${item.embed} uses http://, browsers block it on an https page`);
          if (/\/\/goo\.gl\//.test(item.embed)) warn(`${project.id}: embed ${item.embed} is a goo.gl short link, which Google has shut down`);
        }
      }
      const caption = runs.ru.pagenames[i]?.[k];
      if (caption) {
        item.caption = { ru: decodeText(pick(caption, 'ru')), en: decodeText(pick(caption, 'en')) };
      }
      section.items.push(item);
    }
    if (section.items.length) {
      sectionIndexMap.set(i, sections.length);
      sections.push(section);
    }
  }
  return { sections, sectionIndexMap };
}

function migrateProjects() {
  const base = legacyContext('ru');
  const baseEn = legacyContext('en');
  const list = plain(base.Projects).map((p, rank) => ({
    id: p[0], categories: p[1], title: { ru: decodeText(p[2][0]), en: decodeText(p[2][1]) },
    start: p[3]?.[0] ?? 0, year: p[4], counts: p[5] ?? [], rank,
  }));

  // Slugs from English titles, as the earlier rewrite attempt named them.
  const used = new Map();
  for (const project of list) {
    let slug = slugify(project.title.en) || project.id;
    const n = (used.get(slug) ?? 0) + 1;
    used.set(slug, n);
    if (n > 1) slug = `${slug}-${n}`;
    project.slug = slug;
  }
  projectUrlsById = new Map(list.map(p => [p.id, p.slug]));

  const categories = plain(base.ProTags).map((tag, i) => ({
    id: CATEGORY_IDS[i], title: { ru: decodeText(tag[0][0]), en: decodeText(tag[0][1]) },
  }));

  // Without media only the text files are rewritten; existing images stay.
  // Project folders are replaced; files beside them (projects.11tydata.js) stay.
  if (copyMedia && fs.existsSync(out.projects)) {
    for (const entry of fs.readdirSync(out.projects, { withFileTypes: true })) {
      if (entry.isDirectory()) fs.rmSync(path.join(out.projects, entry.name), { recursive: true, force: true });
    }
  }
  for (const project of list) {
    const page = readProjectHtml(project.id);
    const runs = { ru: runProject('ru', project, page), en: runProject('en', project, page) };
    const bundleDir = path.join(out.projects, project.slug);
    fs.mkdirSync(bundleDir, { recursive: true });

    const cover = fs.existsSync(path.join(legacyData, 'images', 'icons', `${project.id}.jpg`))
      ? (copyFile(path.join(legacyData, 'images', 'icons', `${project.id}.jpg`), path.join(bundleDir, 'cover.jpg')), 'cover.jpg')
      : (warn(`${project.id}: no cover image`), undefined);

    const { sections, sectionIndexMap } = buildSections(project, runs, bundleDir);
    currentSectionMap = sectionIndexMap;
    legacySections[project.id] = Object.fromEntries(sectionIndexMap);
    const text = {};
    for (const lang of LANGS) {
      let md = blockMarkdown(page.text[lang], lang);
      const fromScript = (runs[lang].pText[LANGS.indexOf(lang)] ?? []).slice(1).join('<BR>');
      if (!md && fromScript) md = blockMarkdown(fromScript, lang);
      text[lang] = md;
    }

    const links = (runs.ru.links ?? []).slice(1).map(link => ({
      title: { ru: inlineMarkdown(link[0], 'ru'), en: inlineMarkdown(link[1], 'en') },
      url: rewriteHref(String(link[2] ?? ''), 'ru'),
    })).filter(link => link.url);

    const related = (runs.ru.conPro ?? []).slice(1)
      .map(id => projectUrlsById.get(id) ?? (warn(`${project.id}: related project "${id}" is not published, dropped`), null))
      .filter(Boolean);

    const startSection = project.start === 5 || !sectionIndexMap.has(project.start)
      ? (project.start === 5 || !sections.length ? 'info' : 0)
      : sectionIndexMap.get(project.start);

    const data = {
      title: project.title,
      heading: page.heading,
      year: project.year,
      rank: project.rank,
      categories: project.categories.map(i => CATEGORY_IDS[i]),
      legacyId: project.id,
      cover,
      start: String(startSection),
      facts: buildFacts(runs),
      sections,
      links,
      related,
      text,
    };
    for (const key of Object.keys(data)) if (data[key] === undefined) delete data[key];
    fs.writeFileSync(path.join(bundleDir, 'index.md'), `---\n${YAML.stringify(data, { lineWidth: 0 })}---\n`);
  }
  // Old deep links (?part=N&pic=M) are translated by the redirect pages with this map.
  fs.writeFileSync(path.join(out.data, 'legacy-sections.json'), JSON.stringify(legacySections, null, 1) + '\n');
  return { list, categories, base, baseEn };
}

// ---------------------------------------------------------------------------------------------
// Awards and press

function migrateAwards(base, baseEn) {
  if (copyMedia) fs.rmSync(out.awards, { recursive: true, force: true });
  const ru = plain(base.Awards[1]);
  const en = plain(baseEn.Awards[1]);
  return ru.map((a, i) => {
    const id = `${a[4]}${a[5] ?? ''}`;
    const diplomaSource = path.join(legacyData, 'images', 'awards', `${id}.jpg`);
    const diploma = fs.existsSync(diplomaSource) ? (copyFile(diplomaSource, path.join(out.awards, `${id}.jpg`)), `${id}.jpg`) : undefined;
    if (!projectUrlsById.has(a[4])) warn(`award "${decodeText(a[0])}" points to unpublished project "${a[4]}"`);
    const award = {
      id,
      year: a[2],
      competition: { ru: decodeText(a[0]), en: decodeText(en[i][1]) },
      award: { ru: decodeText(a[3][0]), en: decodeText(a[3][1]) },
      project: projectUrlsById.get(a[4]) ?? a[4],
      url: a[6] ? rewriteHref(a[6], 'ru') : undefined,
      diploma,
    };
    for (const key of Object.keys(award)) if (award[key] === undefined) delete award[key];
    return award;
  });
}

function migratePress(base) {
  return plain(base.Pubs[1]).map(p => {
    const projects = (p[4] ?? []).filter(Boolean).map(id => {
      if (!projectUrlsById.has(id)) warn(`press item "${decodeText(p[0][0])}" points to unpublished project "${id}", link dropped`);
      return projectUrlsById.get(id);
    }).filter(Boolean);
    const item = {
      year: p[2],
      outlet: { ru: decodeText(p[1][0]), en: decodeText(p[1][1]) },
      title: { ru: decodeText(p[0][0]), en: decodeText(p[0][1]) },
      url: rewriteHref(String(p[3]), 'ru'),
    };
    if (projects.length) item.projects = projects;
    return item;
  });
}

// ---------------------------------------------------------------------------------------------
// Biography (data/mukosey.html: one table per language)

function migrateBio() {
  let html = fs.readFileSync(path.join(legacyData, 'mukosey.html'), 'utf8');
  // Repairs for broken markup in the English table.
  html = html
    .replace('https://www.abd-architects.ru/ target=blanc"', 'https://www.abd-architects.ru/" target=blanc')
    .replace(/<a class="wbg" href="\s*<a class="wbg" href="https:\/\/mukosey\.livejournal\.com\/691\.html#cutid1"[^>]*>Проект International<\/a>,\s*">Project Russia<\/a>/,
      '<a class="wbg" href="https://mukosey.livejournal.com/691.html#cutid1">Project Russia</a>')
    .replace(/<a class="wbg" href="\s*<a class="wbg" href="https:\/\/mukosey\.livejournal\.com\/691\.html#cutid2"[^>]*>Проект International<\/a>,\s*"[^>]*>Project International<\/a>/,
      '<a class="wbg" href="https://mukosey.livejournal.com/691.html#cutid2">Project International</a>');
  const doc = parseHtml(html);
  const bio = {};
  for (const [lang, cls] of [['ru', 'rus'], ['en', 'eng']]) {
    const table = doc.querySelector(`table.${cls}`);
    const entry = { intro: '', sections: [] };
    let section = null;
    for (const tr of table.querySelectorAll('tr')) {
      const cells = tr.querySelectorAll('td');
      if (!cells.length) continue;
      if (cells[0].classList.contains('lm')) {
        section = { title: decodeText(cells[0].innerHTML), rows: [] };
        entry.sections.push(section);
      } else if (cells.length === 1) {
        const md = blockMarkdown(cells[0].innerHTML, lang);
        if (!md) continue;
        if (section) section.rows.push({ text: md });
        else entry.intro = md;
      } else {
        const text = inlineMarkdown(cells[1].innerHTML, lang);
        if (section && text) section.rows.push({ years: decodeText(cells[0].innerHTML), text });
      }
    }
    bio[lang] = entry;
  }
  const photo = path.join(legacyData, 'images', 'im.gif');
  if (fs.existsSync(photo)) {
    copyFile(photo, path.join(out.bio, 'mukosey.gif'));
    bio.photo = 'mukosey.gif';
  }
  return bio;
}

// ---------------------------------------------------------------------------------------------

function copyDocuments() {
  if (copyMedia) fs.rmSync(out.legacy, { recursive: true, force: true });
  for (const doc of [...report.documents]) {
    // An embedded mini-site (data/images/<id>/<folder>/index.html) needs its whole folder.
    const parts = doc.split('/');
    if (/\.html?$/i.test(doc) && parts.length > 4) {
      const dir = parts.slice(0, -1).join('/');
      if (copyMedia) fs.cpSync(path.join(legacyRoot, dir), path.join(out.legacy, dir), { recursive: true });
      for (const file of fs.readdirSync(path.join(legacyRoot, dir), { recursive: true })) {
        const rel = `${dir}/${file}`;
        if (fs.statSync(path.join(legacyRoot, rel)).isFile()) { report.documents.add(rel); report.copied.add(`src/legacy/${rel}`); }
      }
      continue;
    }
    copyFile(path.join(legacyRoot, doc), path.join(out.legacy, doc));
  }
}

function writeYaml(name, data, comment) {
  fs.mkdirSync(out.data, { recursive: true });
  fs.writeFileSync(path.join(out.data, name), `# ${comment}\n${YAML.stringify(data, { lineWidth: 0 })}`);
}

// Fixes typos in the written files; an entry that no longer matches is reported.
function applyTextCorrections() {
  for (const [file, wrong, right, note] of textCorrections) {
    const target = path.join(root, 'src', file);
    const text = fs.readFileSync(target, 'utf8');
    const count = text.split(wrong).length - 1;
    if (!count) { warn(`correction "${wrong}" -> "${right}" did not match in ${file}`); continue; }
    fs.writeFileSync(target, text.replaceAll(wrong, right));
    report.corrections.push(`${file}: "${wrong}" -> "${right}"${count > 1 ? ` (${count}x)` : ''} (${note})`);
  }
}

function writeReport(list) {
  const unreferenced = [];
  const walk = dir => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(pdf|mp4|mp3|docx?|pptx?|zip)$/i.test(entry.name)) {
        const rel = path.relative(legacyRoot, full);
        if (!report.documents.has(rel)) unreferenced.push(`${rel} (${(fs.statSync(full).size / 1e6).toFixed(1)} MB)`);
      }
    }
  };
  walk(path.join(legacyData, 'images'));
  const lines = [
    '# Legacy migration report', '',
    `Generated by \`scripts/migrate-legacy.mjs\` from \`${path.relative(root, legacyRoot)}\`.`, '',
    `- Projects: ${list.length}`,
    `- Files copied: ${report.copied.size}`,
    `- Legacy documents kept at their old URLs (src/legacy/): ${report.documents.size}`, '',
    '## Warnings', '', ...(report.warnings.length ? report.warnings.map(w => `- ${w}`) : ['None.']), '',
    '## Corrections applied (scripts/legacy-corrections.mjs)', '', ...report.corrections.map(c => `- ${c}`), '',
    '## Referenced but missing in the legacy site', '',
    ...(report.missing.size ? [...report.missing].sort().map(m => `- ${m}`) : ['None.']), '',
    '## Documents in data/images that nothing links to (not copied)', '',
    ...(unreferenced.length ? unreferenced.sort().map(u => `- ${u}`) : ['None.']), '',
    '## Old project ids and new URLs', '',
    '| Old | New |', '| --- | --- |',
    ...list.map(p => `| data/${p.id}.html | /projects/${p.slug}/ |`), '',
  ];
  fs.writeFileSync(path.join(root, 'migration-report.md'), lines.join('\n'));
}

const { list, categories, base, baseEn } = migrateProjects();
writeYaml('categories.yaml', categories, 'Project categories. Order matters: old links address them by index (port.html?type=N).');
writeYaml('awards.yaml', migrateAwards(base, baseEn), 'Awards. `project` is a project folder name; `diploma` a file in src/assets/awards/.');
writeYaml('press.yaml', migratePress(base), 'Press. `projects` lists project folder names the article is about.');
writeYaml('bio.yaml', migrateBio(), 'Biography page. Row texts are Markdown.');
copyDocuments();
applyTextCorrections();
writeReport(list);
console.log(`Migrated ${list.length} projects, copied ${report.copied.size} files, ${report.warnings.length} warnings. See migration-report.md.`);
