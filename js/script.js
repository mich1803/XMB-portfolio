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

const openEnterableFromSubmenu = (submenu) => {
  if (!submenu) return false;

  const link = submenu.querySelector('a[href]');
  if (link) {
    const href = link.href || link.getAttribute('href');
    if (!href) return false;

    const shouldOpenNewTab = link.target === '_blank';
    if (isMobileView) {
      window.location.assign(href);
    } else if (shouldOpenNewTab) {
      window.open(href, '_blank', 'noopener,noreferrer');
    } else {
      window.location.assign(href);
    }
    return true;
  }

  const url = submenu.dataset.enterUrl;
  if (!url) return false;

  if (isMobileView) {
    window.location.assign(url);
  } else {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
  return true;
};

const syncActiveSubmenuAlignment = () => {
  const section = sections[sectionIndex];
  const icon = section.querySelector(':scope > img');
  const contents = section.querySelector('.xmb-contents');
  const firstItem = contents.querySelector('.submenu');
  if (!firstItem) return;

  const deltaX = icon.offsetLeft - contents.offsetLeft - firstItem.offsetLeft;
  section.style.setProperty('--submenu-align-shift', `${deltaX}px`);
};

const resetSubmenuStackLayout = (section) => {
  const contents = section.querySelector('.xmb-contents');
  if (contents) contents.style.minHeight = '';

  section.querySelectorAll('.submenu').forEach((submenu) => {
    submenu.style.position = '';
    submenu.style.left = '';
    submenu.style.top = '';
    submenu.style.marginTop = '';
    submenu.style.zIndex = '';
    submenu.style.opacity = '';
  });
};

const stackActiveSubmenus = () => {
  sections.forEach((section, idx) => {
    const contents = section.querySelector('.xmb-contents');
    const submenus = Array.from(section.querySelectorAll('.submenu'));

    if (!contents || submenus.length === 0 || idx !== sectionIndex) {
      resetSubmenuStackLayout(section);
      return;
    }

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
  });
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

const triggerEnterAction = () => {
  const activeSubmenu = getActiveSubmenu();
  if (!activeSubmenu) return false;

  if (openEnterableFromSubmenu(activeSubmenu)) {
    playNavSound();
    return true;
  }

  return false;
};

const handleDirectionInput = (direction) => {
  if (sections.length === 0) return;
  if (direction === 'enter') {
    triggerEnterAction();
    return;
  }

  const focusWasInSubmenu = Boolean(document.activeElement.closest('.submenu'));
  const changed = direction === 'up' || direction === 'down'
    ? setSubsection(subsectionIndex + (direction === 'down' ? 1 : -1))
    : setSection(sectionIndex + (direction === 'right' ? 1 : -1));
  if (!changed) return;

  if (focusWasInSubmenu) {
    const submenu = getActiveSubmenu();
    const target = submenu?.querySelector('a[href]') ?? (submenu?.classList.contains('enterable') ? submenu : menu);
    target.focus({ preventScroll: true });
  }
  playNavSound();
};

const updateSubmenuState = () => {
  const currentSection = sections[sectionIndex];
  currentSection.querySelectorAll('.submenu').forEach((submenu, idx) => {
    const active = idx === subsectionIndex;
    submenu.classList.toggle('active', active);
    submenu.classList.toggle('inactive', idx < subsectionIndex);

    const link = submenu.querySelector('a[href]');
    if (link) link.tabIndex = active ? 0 : -1;
    else if (submenu.classList.contains('enterable')) submenu.tabIndex = active ? 0 : -1;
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
  sections.forEach((section, sIndex) => {
    section.addEventListener('click', () => {
      if (setSection(sIndex)) playNavSound();
    });

    section.querySelectorAll('.submenu').forEach((submenu, subIndex) => {
      submenu.addEventListener('click', (event) => {
        event.stopPropagation();
        const moved = setSubsection(subIndex);
        const nativeLink = event.target.closest('a[href]');
        const opened = !nativeLink && openEnterableFromSubmenu(submenu);
        if (moved || opened || nativeLink) playNavSound();
      });
    });
  });
};

const registerMobileJoystick = () => {
  mobileJoystick.addEventListener('click', (event) => {
    const button = event.target.closest('[data-dir]');
    if (button) handleDirectionInput(button.dataset.dir);
  });
};

const createItemNode = (item, idx) => {
  const submenu = document.createElement('div');
  const idxClass = SUBMENU_INDEX_CLASSES[idx] ?? `item-${idx + 1}`;
  submenu.className = `submenu ${idxClass}`;

  const hasAction = Boolean(item.enterUrl || item.link?.href);
  if (hasAction) submenu.classList.add('enterable');
  if (item.enterUrl) {
    submenu.dataset.enterUrl = item.enterUrl;
    if (!item.link?.href) submenu.setAttribute('role', 'link');
  }

  const img = document.createElement('img');
  img.className = item.imageClass || 'abimg';
  img.src = item.image;
  img.alt = item.alt || item.title || 'Item image';
  submenu.appendChild(img);

  const context = document.createElement('div');
  context.className = 'context';

  const title = document.createElement('p');
  title.className = 'item-title';
  title.textContent = item.title || '';
  context.appendChild(title);

  if (item.link?.href) {
    const p = document.createElement('p');
    p.className = 'subtext';

    const a = document.createElement('a');
    a.href = item.link.href;
    a.textContent = item.link.text || item.link.href;

    const isExternal = /^https?:/i.test(item.link.href);
    if (isExternal) {
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
    }

    p.appendChild(a);
    context.appendChild(p);
  } else if (item.subtext) {
    const p = document.createElement('p');
    p.className = 'subtext';
    p.textContent = item.subtext;
    context.appendChild(p);
  }

  if (item.subtext2) {
    const p2 = document.createElement('p');
    p2.className = 'subtext2';
    p2.textContent = item.subtext2;
    context.appendChild(p2);
  }

  submenu.appendChild(context);
  return submenu;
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
  ArrowDown: 'down', ArrowUp: 'up', ArrowRight: 'right', ArrowLeft: 'left', Enter: 'enter',
};

document.body.addEventListener('keydown', (event) => {
  const direction = keyDirections[event.key];
  if (!direction || sections.length === 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (direction === 'enter' && (event.repeat || event.target.closest('a[href], button'))) return;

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
