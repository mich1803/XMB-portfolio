const sectionBar = document.querySelector('#sections');
const panels = document.querySelector('#panels');
const status = document.querySelector('#menu-status');
const navigation = document.querySelector('#navigation');
const openButton = navigation.querySelector('[data-direction="enter"]');
const soundToggle = document.querySelector('#sound-toggle');
const sound = document.querySelector('#nav-sound');
const backdrop = document.querySelector('#backdrop');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

let sections = [];
let sectionIndex = 0;
let itemIndex = 0;

const element = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
};

const icon = (src, className) => {
  const img = element('img', className);
  img.src = src;
  img.alt = '';
  img.draggable = false;
  return img;
};

const safeHref = (href) => {
  if (!href) return null;
  try {
    const url = new URL(href, document.baseURI);
    return ['https:', 'http:', 'mailto:'].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
};

const playSound = () => {
  if (soundToggle.getAttribute('aria-pressed') !== 'true') return;
  sound.currentTime = 0;
  sound.play().catch(() => {});
};

const currentItem = () => sections[sectionIndex]?.items[itemIndex];

function selectItem(index, { focus = false, reveal = false } = {}) {
  const section = sections[sectionIndex];
  section.items[itemIndex]?.row.classList.remove('is-selected');
  itemIndex = index;
  const item = currentItem();
  openButton.setAttribute('aria-disabled', String(!item?.link));
  if (!item) return;
  item.row.classList.add('is-selected');
  if (focus) item.row.focus({ preventScroll: true });
  if (reveal) item.row.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

function selectSection(index, { focus = false } = {}) {
  const previous = sections[sectionIndex];
  const next = sections[index];
  if (previous !== next) {
    previous.tab.tabIndex = -1;
    previous.tab.setAttribute('aria-selected', 'false');
    previous.panel.hidden = true;
    previous.items[itemIndex]?.row.classList.remove('is-selected');
    sectionIndex = index;
  }

  next.tab.tabIndex = 0;
  next.tab.setAttribute('aria-selected', 'true');
  next.panel.hidden = false;
  selectItem(previous === next ? itemIndex : 0);
  if (focus) next.tab.focus({ preventScroll: true });
  next.tab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

function move(direction, target) {
  if (!sections.length) return;
  if (direction === 'enter') {
    currentItem()?.link?.click();
    return;
  }

  if (direction === 'left' || direction === 'right') {
    const next = sectionIndex + (direction === 'right' ? 1 : -1);
    if (!sections[next]) return;
    selectSection(next, { focus: sectionBar.contains(target) || panels.contains(target) });
  } else {
    const next = itemIndex + (direction === 'down' ? 1 : -1);
    if (!sections[sectionIndex].items[next]) return;
    selectItem(next, { focus: !navigation.contains(target), reveal: true });
  }
  playSound();
}

function renderItem(item, index) {
  const row = element('article', 'item');
  row.tabIndex = -1;
  row.append(icon(item.image, 'item-icon'));

  const content = element('div', 'item-content');
  const title = element('h3', 'item-title');
  const href = safeHref(item.enterUrl || item.link?.href);
  const link = href ? element('a', 'item-link', item.title) : null;
  if (link) {
    link.href = href;
    title.append(link);
  } else {
    title.textContent = item.title;
  }
  content.append(title);
  if (item.subtext) content.append(element('p', 'item-meta', item.subtext));
  if (item.subtext2) content.append(element('p', 'item-description', item.subtext2));

  if (item.link?.text) content.append(element('p', 'item-meta', item.link.text));
  row.append(content);
  row.addEventListener('focusin', () => selectItem(index));
  row.addEventListener('click', () => selectItem(index));
  return { row, link };
}

function renderSection(section, index) {
  const tab = element('button', 'section-tab');
  tab.type = 'button';
  tab.id = `section-${index}`;
  tab.tabIndex = -1;
  tab.setAttribute('role', 'tab');
  tab.setAttribute('aria-selected', 'false');
  tab.setAttribute('aria-controls', `panel-${index}`);
  tab.append(icon(section.icon, 'section-icon'), element('span', null, section.title));
  tab.addEventListener('click', () => {
    if (sectionIndex !== index) playSound();
    selectSection(index);
  });

  const panel = element('section', 'section-panel');
  panel.id = `panel-${index}`;
  panel.hidden = true;
  panel.tabIndex = 0;
  panel.setAttribute('role', 'tabpanel');
  panel.setAttribute('aria-labelledby', tab.id);
  panel.append(element('h2', 'sr-only', section.title));

  const items = (section.items ?? []).map(renderItem);
  if (items.length) panel.append(...items.map((item) => item.row));
  else panel.append(element('p', 'empty-section', 'No items in this section yet.'));

  sectionBar.append(tab);
  panels.append(panel);
  return { tab, panel, items };
}

const keyDirections = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Enter: 'enter',
};

document.addEventListener('keydown', (event) => {
  const direction = keyDirections[event.key];
  if (!direction || !sections.length || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (direction === 'enter' && event.target.closest('button, a')) return;
  event.preventDefault();
  move(direction, event.target);
});

navigation.addEventListener('click', (event) => {
  const button = event.target.closest('[data-direction]');
  if (button && button.getAttribute('aria-disabled') !== 'true') move(button.dataset.direction, button);
});

soundToggle.addEventListener('click', () => {
  const enabled = soundToggle.getAttribute('aria-pressed') === 'true';
  soundToggle.setAttribute('aria-pressed', String(!enabled));
  playSound();
});

function updateBackdrop() {
  if (reducedMotion.matches) {
    backdrop.pause();
    backdrop.hidden = true;
    return;
  }

  backdrop.hidden = false;
  if (!backdrop.getAttribute('src')) backdrop.src = backdrop.dataset.src;
  backdrop.play().catch(() => {});
}

async function init() {
  try {
    const response = await fetch('data/portfolio.json');
    if (!response.ok) throw new Error(`Portfolio request failed (${response.status})`);
    const data = await response.json();
    if (!data.sections?.length) throw new Error('No sections in portfolio data');
    sections = data.sections.map(renderSection);

    status.hidden = true;
    sectionBar.hidden = false;
    navigation.hidden = false;
    soundToggle.hidden = false;
    selectSection(Math.max(0, data.sections.findIndex((section) => section.active)));
  } catch (error) {
    console.error(error);
    status.textContent = 'The XMB menu could not load. Use the academic portfolio link above or reload this page.';
  }
}

init();
updateBackdrop();
reducedMotion.addEventListener('change', updateBackdrop);
