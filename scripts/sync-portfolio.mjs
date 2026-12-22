import { readFile, readdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { basename, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const academic = resolve(process.argv[2] ?? '../academic-portfolio');
const fromAcademic = createRequire(join(academic, 'package.json'));
const { load: parseYaml } = fromAcademic('js-yaml');
const { SITE } = await import(pathToFileURL(join(academic, 'src/config/site.ts')));
const { SOCIALS } = await import(pathToFileURL(join(academic, 'src/config/social.ts')));
const content = join(academic, 'src/content');

async function frontmatter(file) {
  const markdown = await readFile(file, 'utf8');
  const header = markdown.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)?.[1];
  if (!header) throw new Error(`Missing frontmatter in ${file}`);
  return { ...parseYaml(header), id: basename(file, '.md') };
}

const base = `${SITE.website.replace(/\/+$/, '')}/`;
const route = (path = '') => new URL(path, base).href;
const image = (name) => `images/${name}.png`;
const metadata = (...parts) => parts.filter(Boolean).join(' · ');
const section = (id, title, icon, items) => ({ id, title, icon: image(icon), items });
const [bio, cv, config] = await Promise.all([
  frontmatter(join(content, 'bio.md')),
  frontmatter(join(content, 'cv.md')),
  readFile(join(academic, 'src/data/scholar-publications.json'), 'utf8').then(JSON.parse),
]);

async function collection(name) {
  const directory = join(content, name);
  const files = (await readdir(directory)).filter((file) => file.endsWith('.md'));
  const entries = await Promise.all(files.map((file) => frontmatter(join(directory, file))));
  const translations = new Map(
    entries.filter((entry) => entry.language === 'en' && entry.translation_of)
      .map((entry) => [entry.translation_of, entry]),
  );

  return entries.filter((entry) => !entry.translation_of)
    .map((entry) => ({ ...entry, ...translations.get(entry.id), id: entry.id }))
    .sort((a, b) => String(b.date ?? '').localeCompare(String(a.date ?? '')));
}

const itemFor = (name, entry, icon) => ({
  title: entry.title,
  image: icon && image(icon),
  subtext: name === 'publications'
    ? (entry.journal || entry.date?.slice(0, 4))
    : metadata(entry.institution, entry.date?.slice(0, 4)),
  subtext2: entry.featured_description ?? entry.description,
  enterUrl: route(`${name}/${entry.id}/`),
});

const [publications, projects, posts] = await Promise.all([
  collection('publications'), collection('projects'), collection('posts'),
]);
const research = [];
const conferences = [];
for (const entry of publications) {
  const override = config.publications?.[entry.publication_key] ?? {};
  const type = override.type ?? entry.type;
  if (entry.visible === false || override.visible === false || type === false) continue;

  const conference = typeof type === 'string'
    && /^conference\b/i.test(type)
    && !/\b(?:paper|proceedings)\b/i.test(type);
  (conference ? conferences : research).push(itemFor('publications', entry));
}
if (conferences.length) research.push({ title: 'Conference contributions…', items: conferences });

const projectIcons = new Map([
  ['playmaker', 'camcorder'],
  ['the-kiss', 'pixel-frame'],
  ['ecdsa-blockchain', 'coin'],
  ['two-suns-gravity-visualizer', 'sun'],
]);
const postIcons = new Map([
  ['basket', 'basketball'],
  ['codenames-llm-showdown', 'robot-lens'],
]);
const socialIcons = new Map([
  ['Github', 'github'], ['Mail', 'mail'], ['Google Scholar', 'graduation'],
  ['ORCID', 'research'], ['LinkedIn', 'linkedin'],
]);

const sections = [
  section('about', 'About Me', 'new_user', [{
    title: bio.name,
    image: image('propic'),
    imageClass: 'profile-photo',
    subtext: metadata(bio.institution, bio.location),
    subtext2: bio.shortBio,
    enterUrl: route(),
  }]),
  section('education', 'Education', 'graduation', cv.education.map((entry, index) => ({
    title: entry.degree,
    image: image(['graph', 'math', 'pc'][index] ?? 'graduation'),
    subtext: metadata(entry.institution, entry.period),
    subtext2: metadata(entry.description, entry.thesis && `Thesis: ${entry.thesis}`),
    enterUrl: entry.thesis_url,
  }))),
  section('experience', 'Experience', 'experience', cv.experience.map((entry, index) => ({
    title: entry.role,
    image: image(index === 0 ? 'eq' : 'chip'),
    subtext: metadata(entry.institution, entry.period),
    subtext2: entry.description,
  }))),
  section('research', 'Publications', 'research', research),
  section('projects', 'Projects', 'pc', projects.map((entry) => itemFor('projects', entry, projectIcons.get(entry.id) ?? 'chip'))),
  section('blog', 'Blog', 'diary', posts.map((entry) => itemFor('posts', entry, postIcons.get(entry.id) ?? 'diary'))),
  section('contacts', 'Contacts', 'contacts', SOCIALS.filter((link) => link.isActive).map((link) => ({
    title: link.name === 'Github' ? 'GitHub' : link.name === 'Mail' ? 'Email' : link.name,
    image: image(socialIcons.get(link.name) ?? 'contacts'),
    link: { href: link.href, text: link.name === 'Mail' ? link.href.replace(/^mailto:/, '') : link.linkTitle },
  }))),
];

await writeFile(new URL('../data/portfolio.json', import.meta.url), `${JSON.stringify({ sections }, null, 2)}\n`);
console.log(`Synced ${sections.length} sections from ${academic}`);
