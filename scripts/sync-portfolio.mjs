import { copyFile, readFile, readdir, writeFile } from 'node:fs/promises';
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

async function collection(name, icon) {
  const directory = join(content, name);
  const files = (await readdir(directory)).filter((file) => file.endsWith('.md'));
  const entries = await Promise.all(files.map((file) => frontmatter(join(directory, file))));
  const translations = new Map(
    entries.filter((entry) => entry.language === 'en' && entry.translation_of)
      .map((entry) => [entry.translation_of, entry]),
  );

  return entries.filter((entry) => {
    if (entry.translation_of) return false;
    if (name !== 'publications') return true;
    const override = config.publications?.[entry.publication_key] ?? {};
    const type = override.type ?? entry.type;
    return entry.visible !== false && override.visible !== false && type !== false;
  }).map((entry) => ({
    ...entry,
    ...translations.get(entry.id),
    id: entry.id,
  })).sort((a, b) => String(b.date ?? '').localeCompare(String(a.date ?? ''))).map((entry) => ({
    title: entry.title,
    image: image(icon),
    subtext: name === 'publications'
      ? (entry.journal || entry.date?.slice(0, 4))
      : metadata(entry.institution, entry.date?.slice(0, 4)),
    subtext2: entry.featured_description ?? entry.description,
    enterUrl: route(`${name}/${entry.id}/`),
  }));
}

const [publications, projects, posts] = await Promise.all([
  collection('publications', 'eq'), collection('projects', 'chip'), collection('posts', 'video'),
]);
const socialIcons = new Map([
  ['Github', 'github'], ['Mail', 'mail'], ['Google Scholar', 'graduation'],
  ['ORCID', 'research'], ['LinkedIn', 'linkedin'],
]);

const sections = [
  section('about', 'About Me', 'new_user', [{
    title: bio.name,
    image: 'images/profile.jpeg',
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
  section('research', 'Publications', 'research', publications),
  section('projects', 'Projects', 'pc', projects),
  section('blog', 'Blog', 'video', posts),
  section('contacts', 'Contacts', 'contacts', SOCIALS.filter((link) => link.isActive).map((link) => ({
    title: link.name === 'Github' ? 'GitHub' : link.name === 'Mail' ? 'Email' : link.name,
    image: image(socialIcons.get(link.name) ?? 'contacts'),
    link: { href: link.href, text: link.name === 'Mail' ? link.href.replace(/^mailto:/, '') : link.linkTitle },
  }))),
];

await copyFile(join(academic, 'public', bio.avatar), new URL('../images/profile.jpeg', import.meta.url));
await writeFile(new URL('../data/portfolio.json', import.meta.url), `${JSON.stringify({ sections }, null, 2)}\n`);
console.log(`Synced ${sections.length} sections from ${academic}`);
