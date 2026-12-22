const video = document.getElementById('vid');
const menu = document.getElementById('menu');
const xmbMain = document.getElementById('xmb-main');
const navSound = document.getElementById('nav');
const mobileJoystick = document.getElementById('mobile-joystick');

const mobileMedia = window.matchMedia('(max-width: 900px), (pointer: coarse)');

let sections = [];
let sectionIndex = 0;
let subsectionIndex = 0;
let isMobileView = false;
let openedGroup = null;

const SECTION_TO_SUBMENU_GAP = 12;
const MIN_SELECTED_TOP = 0;
const SUBMENU_INDEX_CLASSES = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const DESKTOP_ANCHOR_OFFSET = 460;
const MOBILE_SUBMENU_WIDTH = 142;
const SCREEN_PADDING = 18;
const MOBILE_INACTIVE_SECTION_OFFSET_X = 72;

const playNavSound = () => {
  navSound.currentTime = 0;
  navSound.play().catch(() => {});
};

const moveMenu = () => {
  const section = sections[sectionIndex];
  const icon = section?.querySelector(':scope > img');
  if (!icon) return;

  const width = document.documentElement.clientWidth;
  const anchor = isMobileView
    ? Math.min(width * 0.52, width - MOBILE_SUBMENU_WIDTH - SCREEN_PADDING)
    : width / 2 - DESKTOP_ANCHOR_OFFSET;
  const x = Math.max(SCREEN_PADDING, Math.round(anchor));
  xmbMain.style.transform = `translateX(${x - section.offsetLeft - icon.offsetLeft}px)`;
};

const getActiveSubmenu = () => sections[sectionIndex]?.querySelectorAll('.submenu')[subsectionIndex] ?? null;

const syncActiveSubmenuAlignment = () => {
  const section = sections[sectionIndex];
  const icon = section.querySelector(':scope > img');
  const contents = section.querySelector('.xmb-contents');
  const firstItem = contents.querySelector('.submenu');
  if (!firstItem) return;

  const deltaX = icon.offsetLeft - contents.offsetLeft - firstItem.offsetLeft;
  section.style.setProperty('--submenu-align-shift', `${deltaX}px`);
};

const stackActiveSubmenus = () => {
  const section = sections[sectionIndex];
  const contents = section.querySelector('.xmb-contents');
  const submenus = Array.from(section.querySelectorAll('.submenu'));

  if (submenus.length === 0) return;

  const sectionIcon = section.querySelector(':scope > img');
  const activeRect = submenus[subsectionIndex].getBoundingClientRect();
  const contentsRect = contents.getBoundingClientRect();
  const iconRect = sectionIcon?.getBoundingClientRect();

  const iconAnchoredTop = iconRect
    ? Math.round(iconRect.bottom - contentsRect.top) + SECTION_TO_SUBMENU_GAP
    : MIN_SELECTED_TOP;
  const pinnedTop = Math.max(MIN_SELECTED_TOP, iconAnchoredTop);

  const tallestRow = Math.max(...submenus.map((submenu) => submenu.getBoundingClientRect().height));
  const rowStep = Math.max(90, Math.ceil(tallestRow + 16));

  submenus.forEach((submenu, subIdx) => {
    const submenuRect = submenu.getBoundingClientRect();
    let top = pinnedTop + ((subIdx - subsectionIndex) * rowStep);

    if (subIdx < subsectionIndex && iconRect) {
      const nearestSafeTop = iconRect.top - contentsRect.top - submenuRect.height - 14;
      const slotsAbove = subsectionIndex - 1 - subIdx;
      top = nearestSafeTop - (slotsAbove * rowStep);
    }

    submenu.style.position = 'absolute';
    submenu.style.left = '0';
    submenu.style.top = `${Math.round(top)}px`;
    submenu.style.marginTop = '0';
    submenu.style.zIndex = subIdx === subsectionIndex ? '3' : '2';
    submenu.style.opacity = subIdx < subsectionIndex ? '0.65' : '1';
  });

  const lastSubmenu = submenus[submenus.length - 1];
  const lastTop = parseFloat(lastSubmenu.style.top || '0');
  contents.style.minHeight = `${Math.ceil(lastTop + activeRect.height + 28)}px`;
};

const updateMobileMode = () => {
  isMobileView = mobileMedia.matches;
  document.body.classList.toggle('mobile-mode', isMobileView);
};

const refreshActiveLayout = () => {
  if (sections.length === 0) return;
  moveMenu();
  stackActiveSubmenus();
  syncActiveSubmenuAlignment();
};

const focusActiveItem = () => {
  const item = getActiveSubmenu();
  const target = item?.classList.contains('enterable') ? item : menu;
  target.focus({ preventScroll: true });
};

const handleDirectionInput = (direction) => {
  if (sections.length === 0) return;
  if (direction === 'enter') {
    const item = getActiveSubmenu();
    if (item?.classList.contains('enterable')) item.click();
    return;
  }
  if (openedGroup && (direction === 'left' || direction === 'back')) {
    closeGroup();
    return;
  }
  if (direction === 'back') return;

  const focusWasInSubmenu = Boolean(document.activeElement.closest('.submenu'));
  const changed = direction === 'up' || direction === 'down'
    ? setSubsection(subsectionIndex + (direction === 'down' ? 1 : -1))
    : setSection(sectionIndex + (direction === 'right' ? 1 : -1));
  if (!changed) return;

  if (focusWasInSubmenu) focusActiveItem();
  playNavSound();
};

const updateSubmenuState = () => {
  const currentSection = sections[sectionIndex];
  currentSection.querySelectorAll('.submenu').forEach((submenu, idx) => {
    const active = idx === subsectionIndex;
    submenu.classList.toggle('active', active);
    submenu.classList.toggle('inactive', idx < subsectionIndex);

    if (submenu.classList.contains('enterable')) submenu.tabIndex = active ? 0 : -1;
    if (submenu.matches('a[href]')) {
      const openInTab = !isMobileView && /^https?:/i.test(submenu.href);
      submenu.target = openInTab ? '_blank' : '_self';
      submenu.rel = openInTab ? 'noopener noreferrer' : '';
    }
  });
  stackActiveSubmenus();
  syncActiveSubmenuAlignment();
};

const updateSectionState = () => {
  const inactiveOffset = isMobileView ? MOBILE_INACTIVE_SECTION_OFFSET_X : 160;
  sections.forEach((section, idx) => {
    const active = idx === sectionIndex;
    section.classList.toggle('active', active);
    section.querySelector('.xmb-contents').inert = !active;
    section.style.transform = idx > sectionIndex ? `translateX(${inactiveOffset}px)` : 'translateX(0)';
  });

  moveMenu();
  updateSubmenuState();
};

const setSection = (newIndex) => {
  if (!sections[newIndex] || newIndex === sectionIndex) return false;

  if (openedGroup) restoreGroup();
  sectionIndex = newIndex;
  subsectionIndex = 0;
  updateSectionState();
  return true;
};

const setSubsection = (newIndex) => {
  const count = sections[sectionIndex].querySelectorAll('.submenu').length;
  if (newIndex < 0 || newIndex >= count || newIndex === subsectionIndex) return false;

  subsectionIndex = newIndex;
  updateSubmenuState();
  return true;
};

const registerPointerNavigation = () => {
  sections.forEach((section, index) => {
    section.addEventListener('click', (event) => {
      if (!event.target.closest('.submenu') && setSection(index)) playNavSound();
    });
  });
};

const registerMobileJoystick = () => {
  mobileJoystick.addEventListener('click', (event) => {
    const button = event.target.closest('[data-dir]');
    if (button) handleDirectionInput(button.dataset.dir);
  });
};

const createItemNode = (item, index) => {
  const href = item.link?.href || item.enterUrl;
  const isButton = Boolean(item.items?.length || item.back);
  const submenu = document.createElement(href ? 'a' : isButton ? 'button' : 'div');
  const indexClass = SUBMENU_INDEX_CLASSES[index] ?? `item-${index + 1}`;
  submenu.className = `submenu ${indexClass}`;
  if (href || isButton) submenu.classList.add('enterable');
  if (href) submenu.href = href;
  if (isButton) submenu.type = 'button';

  if (item.image) {
    const img = document.createElement('img');
    img.className = item.imageClass || 'abimg';
    img.src = item.image;
    img.alt = item.alt ?? '';
    img.width = 96;
    img.height = 96;
    submenu.appendChild(img);
  }

  const context = document.createElement('span');
  context.className = 'context';

  const title = document.createElement('span');
  title.className = 'item-title';
  title.textContent = item.title || '';
  context.appendChild(title);

  if (item.link?.text || item.subtext) {
    const detail = document.createElement('span');
    detail.className = item.link?.text ? 'subtext link-detail' : 'subtext';
    detail.textContent = item.link?.text || item.subtext;
    context.appendChild(detail);
  }

  if (item.subtext2) {
    const detail = document.createElement('span');
    detail.className = 'subtext2';
    detail.textContent = item.subtext2;
    context.appendChild(detail);
  }

  submenu.appendChild(context);
  submenu.addEventListener('click', () => {
    if (item.back) closeGroup();
    else if (item.items?.length) openGroup(item.items, index);
    else if (setSubsection(index) || href) playNavSound();
  });
  return submenu;
};

const groupControls = (open) => {
  mobileJoystick.querySelector('[data-dir="left"]').setAttribute('aria-label', open ? 'Back to publications' : 'Move left');
};

const openGroup = (items, index) => {
  const contents = sections[sectionIndex].querySelector('.xmb-contents');
  const shouldFocus = !mobileJoystick.contains(document.activeElement);
  openedGroup = { contents, rows: Array.from(contents.children), index };
  contents.replaceChildren(...[...items, { title: 'Back to publications', back: true }].map(createItemNode));
  subsectionIndex = 0;
  groupControls(true);
  updateSubmenuState();
  if (shouldFocus) focusActiveItem();
  playNavSound();
};

const restoreGroup = () => {
  const { contents, rows, index } = openedGroup;
  contents.replaceChildren(...rows);
  subsectionIndex = index;
  openedGroup = null;
  groupControls(false);
};

const closeGroup = () => {
  const shouldFocus = !mobileJoystick.contains(document.activeElement);
  restoreGroup();
  updateSubmenuState();
  if (shouldFocus) focusActiveItem();
  playNavSound();
};

const renderSections = (data) => {
  xmbMain.innerHTML = '';

  data.sections.forEach((sectionData) => {
    const section = document.createElement('div');
    section.className = 'xmb-title xmb-column';
    if (sectionData.id) section.dataset.section = sectionData.id;

    const icon = document.createElement('img');
    icon.className = sectionData.iconClass || 'messages';
    icon.src = sectionData.icon;
    icon.alt = sectionData.title;

    const title = document.createElement('p');
    title.className = 'titletext';
    title.textContent = sectionData.title;

    const contents = document.createElement('div');
    contents.className = 'xmb-contents';

    (sectionData.items || []).forEach((item, idx) => {
      contents.appendChild(createItemNode(item, idx));
    });

    section.append(icon, title, contents);
    xmbMain.appendChild(section);
  });

  sections = Array.from(document.querySelectorAll('.xmb-column'));
  sectionIndex = Math.max(0, data.sections.findIndex((section) => section.active));
  subsectionIndex = 0;
};

const loadPortfolioData = async () => {
  const response = await fetch('data/portfolio.json', { cache: 'no-store' });
  if (!response.ok) throw new Error(`Failed to load portfolio data (${response.status})`);
  return response.json();
};

const keyDirections = {
  ArrowDown: 'down', ArrowUp: 'up', ArrowRight: 'right', ArrowLeft: 'left', Enter: 'enter', Escape: 'back',
};

document.body.addEventListener('keydown', (event) => {
  const direction = keyDirections[event.key];
  if (!direction || sections.length === 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (direction === 'back' && !openedGroup) return;
  if (direction === 'enter') {
    if (event.repeat) {
      event.preventDefault();
      return;
    }
    if (event.target.closest('a[href], button')) return;
  }

  event.preventDefault();
  handleDirectionInput(direction);
});

const init = async () => {
  try {
    const data = await loadPortfolioData();
    renderSections(data);

    updateMobileMode();
    updateSectionState();
    xmbMain.querySelectorAll('img').forEach((img) => {
      if (!img.complete) img.addEventListener('load', refreshActiveLayout, { once: true });
    });
    registerPointerNavigation();
    registerMobileJoystick();
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error(error);
  }

  video.play().catch(() => {});
  video.style.opacity = '1';
  menu.style.opacity = '1';
  document.body.classList.add('app-ready');
};

let resizeFrame;
window.addEventListener('resize', () => {
  cancelAnimationFrame(resizeFrame);
  resizeFrame = requestAnimationFrame(() => {
    if (sections.length === 0) return;
    updateMobileMode();
    updateSectionState();
  });
});

xmbMain.addEventListener('transitionend', (event) => {
  if (event.propertyName === 'margin-left' && event.target.classList.contains('xmb-column')) moveMenu();
});

init();
