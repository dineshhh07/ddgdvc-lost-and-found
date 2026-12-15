import {
  Briefcase,
  Calendar,
  Check,
  Copy,
  CreditCard,
  FileText,
  Globe,
  Info,
  Key,
  Mail,
  MapPin,
  Menu,
  Package,
  Search,
  ShieldAlert,
  Shirt,
  Smartphone,
  Tag,
  X,
  createElement as createLucideElement,
} from 'lucide';

/**
 * Site configuration & campus placeholders.
 * Replace the placeholder contact details and optional social URLs before production launch.
 */
const SITE_CONFIG = {
  collegeName: 'Dwaraka Doss Goverdhan Doss Vaishnav College',
  collegeShort: 'DDGDVC',
  campusDesk: {
    officeName: 'Security & Admin Lost Property Desk (Placeholder)',
    location:
      'Main Block Ground Floor, Near Principal Office, Arumbakkam, Chennai - 600106 (Placeholder)',
    hours: 'Monday – Saturday, 8:30 AM – 4:30 PM (Placeholder)',
    phone: '+91 44 0000 0000 (Placeholder)',
    email: 'lostandfound-desk@example.edu (Placeholder)',
  },
  socials: {
    // Leave empty to hide from footer; add full https:// URLs when ready
    website: '',
    mail: '',
  },
};

const CATEGORY_META = {
  electronics: { label: 'Electronics', icon: Smartphone },
  documents: { label: 'Documents', icon: FileText },
  keys: { label: 'Keys', icon: Key },
  clothing: { label: 'Clothing', icon: Shirt },
  bags: { label: 'Bags', icon: Briefcase },
  'id-cards': { label: 'ID Cards', icon: CreditCard },
  others: { label: 'Others', icon: Package },
};

const ITEMS_PER_PAGE = 12;
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const INDIAN_PHONE_REGEX = /^(?:\+91[\s-]?)?[6-9]\d{9}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function createIcon(iconNode, size = 18) {
  return createLucideElement([
    'svg',
    {
      xmlns: 'http://www.w3.org/2000/svg',
      width: String(size),
      height: String(size),
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    },
    iconNode,
  ]);
}

function el(tag, className = '', text = null) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== null) node.textContent = text;
  return node;
}

function getTodayIST() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function formatRelativeDate(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  const itemUtc = Date.UTC(y, m - 1, d);
  const todayParts = getTodayIST().split('-').map(Number);
  const todayUtc = Date.UTC(todayParts[0], todayParts[1] - 1, todayParts[2]);
  const diffDays = Math.round((todayUtc - itemUtc) / (24 * 60 * 60 * 1000));

  if (diffDays <= 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 30) return `${diffDays} days ago`;
  const months = Math.floor(diffDays / 30);
  return months === 1 ? '1 month ago' : `${months} months ago`;
}

function formatReadableDate(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Intl.DateTimeFormat('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

function isValidClientContact(value) {
  const cleanedPhone = value.replace(/[\s()-]/g, '');
  return INDIAN_PHONE_REGEX.test(cleanedPhone) || EMAIL_REGEX.test(value);
}

function buildSafeContactElement(contactValue) {
  const trimmed = String(contactValue || '').trim();
  const cleanedPhone = trimmed.replace(/[\s()-]/g, '');
  if (INDIAN_PHONE_REGEX.test(cleanedPhone)) {
    const link = el('a', '', trimmed);
    link.href = `tel:${cleanedPhone}`;
    return link;
  }
  if (EMAIL_REGEX.test(trimmed)) {
    const link = el('a', '', trimmed);
    link.href = `mailto:${trimmed}`;
    return link;
  }
  return el('span', '', trimmed);
}

async function compressImageFile(file) {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error('Only JPEG, PNG, and WebP images are supported.');
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error('Image size must be 3 MB or less.');
  }

  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const maxDim = 1200;
      let { width, height } = img;
      if (width <= maxDim && height <= maxDim && file.size <= 600 * 1024) {
        resolve(file);
        return;
      }

      if (width > height && width > maxDim) {
        height = Math.round((height * maxDim) / width);
        width = maxDim;
      } else if (height > maxDim) {
        width = Math.round((width * maxDim) / height);
        height = maxDim;
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }

      ctx.drawImage(img, 0, 0, width, height);
      const outputType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
      canvas.toBlob(
        (blob) => {
          if (!blob || blob.size >= file.size) {
            resolve(file);
            return;
          }
          const ext = outputType === 'image/png' ? 'png' : 'jpg';
          resolve(new File([blob], `upload.${ext}`, { type: outputType }));
        },
        outputType,
        0.82
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });
}

document.addEventListener('DOMContentLoaded', () => {
  const API_URL = '/api';

  // Application State
  const browseState = {
    search: '',
    type: '',
    category: '',
    sort: 'newest',
    page: 1,
  };
  const queryCache = new Map();
  let currentAbortController = null;
  let searchDebounceTimer = null;
  let activeModal = null;
  let previouslyFocusedElement = null;
  let formStartedAt = Date.now();
  let selectedUploadFile = null;
  let selectedPreviewUrl = null;
  let adminKeyInMemory = '';

  // DOM Elements
  const portalView = document.getElementById('portal-view');
  const manageView = document.getElementById('manage-view');
  const manageContent = document.getElementById('manage-content');
  const adminView = document.getElementById('admin-view');
  const adminAuthForm = document.getElementById('admin-auth-form');
  const adminKeyInput = document.getElementById('admin-key-input');
  const adminAuthError = document.getElementById('admin-auth-error');
  const adminPanel = document.getElementById('admin-panel');
  const adminStatus = document.getElementById('admin-status');
  const adminItemsList = document.getElementById('admin-items-list');
  const adminLogoutBtn = document.getElementById('admin-logout-btn');

  const collegeLogoImg = document.getElementById('college-logo-img');
  const logoFallback = document.getElementById('logo-fallback');
  const menuToggleBtn = document.getElementById('menu-toggle');
  const menuToggleIcon = document.getElementById('menu-toggle-icon');
  const primaryNav = document.getElementById('primary-nav');
  const navLinks = primaryNav.querySelectorAll('a[data-nav]');
  const reportBtn = document.getElementById('report-btn');

  const heroSearchForm = document.getElementById('hero-search-form');
  const heroSearchIcon = document.getElementById('hero-search-icon');
  const globalSearchInput = document.getElementById('global-search');
  const heroTypePills = document.querySelectorAll('.type-pill');
  const ctaLostBtn = document.getElementById('cta-lost');
  const ctaFoundBtn = document.getElementById('cta-found');

  const statReported = document.getElementById('stat-reported');
  const statResolved = document.getElementById('stat-resolved');
  const statOpen = document.getElementById('stat-open');
  const statBreakdown = document.getElementById('stat-breakdown');

  const browseSection = document.getElementById('browse-section');
  const howSection = document.getElementById('how-it-works-section');
  const contactSection = document.getElementById('contact-section');
  const resultsStatus = document.getElementById('results-status');
  const browseTypeTabs = document.querySelectorAll('.tab-chip');
  const sortSelect = document.getElementById('sort-select');
  const filterChips = document.querySelectorAll('.filter-chip');
  const itemsContainer = document.getElementById('items-container');
  const paginationControls = document.getElementById('pagination-controls');

  const campusDeskDetails = document.getElementById('campus-desk-details');
  const footerSocials = document.getElementById('footer-socials');

  // Detail Modal
  const detailModal = document.getElementById('detail-modal');
  const closeDetailBtn = document.getElementById('close-detail-btn');
  const detailModalTitle = document.getElementById('detail-modal-title');
  const detailModalBody = document.getElementById('detail-modal-body');

  // Report Modal
  const reportModal = document.getElementById('report-modal');
  const closeReportBtn = document.getElementById('close-report-btn');
  const reportForm = document.getElementById('report-form');
  const reportSuccess = document.getElementById('report-success');
  const reportSubmitBtn = document.getElementById('report-submit-btn');
  const reportFormStatus = document.getElementById('report-form-status');
  const itemTitleInput = document.getElementById('item-title');
  const itemCategoryInput = document.getElementById('item-category');
  const itemDateInput = document.getElementById('item-date');
  const itemLocationInput = document.getElementById('item-location');
  const itemDescInput = document.getElementById('item-desc');
  const itemContactInput = document.getElementById('item-contact');
  const hpWebsiteInput = document.getElementById('hp-website');
  const titleCount = document.getElementById('title-count');
  const locationCount = document.getElementById('location-count');
  const descCount = document.getElementById('desc-count');
  const imageDropzone = document.getElementById('image-dropzone');
  const itemImageInput = document.getElementById('item-image');
  const dropzonePrompt = document.getElementById('dropzone-prompt');
  const imagePreviewWrap = document.getElementById('image-preview-wrap');
  const imagePreview = document.getElementById('image-preview');
  const removeImageBtn = document.getElementById('remove-image-btn');

  // Initialize static UI icons safely
  heroSearchIcon.appendChild(createIcon(Search, 18));
  menuToggleIcon.appendChild(createIcon(Menu, 22));
  closeDetailBtn.appendChild(createIcon(X, 20));
  closeReportBtn.appendChild(createIcon(X, 20));

  // Logo fallback without external network call
  collegeLogoImg.addEventListener('error', () => {
    collegeLogoImg.hidden = true;
    logoFallback.hidden = false;
  });

  // Render Campus Desk & Optional Socials from SITE_CONFIG
  function renderCampusConfig() {
    const deskRows = [
      ['Office', SITE_CONFIG.campusDesk.officeName],
      ['Location', SITE_CONFIG.campusDesk.location],
      ['Hours', SITE_CONFIG.campusDesk.hours],
      ['Phone', SITE_CONFIG.campusDesk.phone],
      ['Email', SITE_CONFIG.campusDesk.email],
    ];
    campusDeskDetails.replaceChildren(
      ...deskRows.map(([label, value]) => {
        const row = el('div', 'guidance-row');
        row.appendChild(el('span', 'guidance-label', label));
        row.appendChild(el('span', 'guidance-value', value));
        return row;
      })
    );

    const socialEntries = [];
    if (SITE_CONFIG.socials.website) {
      socialEntries.push({
        href: SITE_CONFIG.socials.website,
        label: 'College Website',
        icon: Globe,
      });
    }
    if (SITE_CONFIG.socials.mail) {
      socialEntries.push({
        href: SITE_CONFIG.socials.mail,
        label: 'Email Lost & Found Desk',
        icon: Mail,
      });
    }

    if (socialEntries.length > 0) {
      footerSocials.hidden = false;
      footerSocials.replaceChildren(
        ...socialEntries.map((entry) => {
          const a = el('a');
          a.href = entry.href;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.setAttribute('aria-label', entry.label);
          a.appendChild(createIcon(entry.icon, 18));
          return a;
        })
      );
    }
  }
  renderCampusConfig();

  // Mobile Menu
  function setMobileMenu(open) {
    primaryNav.classList.toggle('open', open);
    menuToggleBtn.setAttribute('aria-expanded', String(open));
    menuToggleBtn.setAttribute(
      'aria-label',
      open ? 'Close navigation menu' : 'Open navigation menu'
    );
    menuToggleIcon.replaceChildren(createIcon(open ? X : Menu, 22));
  }

  menuToggleBtn.addEventListener('click', () => {
    const isOpen = primaryNav.classList.contains('open');
    setMobileMenu(!isOpen);
  });

  primaryNav.addEventListener('click', (e) => {
    if (e.target.closest('a, button')) {
      setMobileMenu(false);
    }
  });

  // Accessible Modal Helpers
  function getFocusableElements(container) {
    return Array.from(
      container.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
    ).filter((node) => !node.hidden && node.offsetParent !== null);
  }

  function openModal(overlay) {
    if (activeModal && activeModal !== overlay) {
      closeModal(activeModal);
    }
    previouslyFocusedElement = document.activeElement;
    activeModal = overlay;
    overlay.hidden = false;
    document.body.classList.add('modal-open');

    const focusables = getFocusableElements(overlay);
    if (focusables.length > 0) {
      focusables[0].focus();
    }
  }

  function closeModal(overlay) {
    if (!overlay) return;
    overlay.hidden = true;
    if (activeModal === overlay) {
      activeModal = null;
      document.body.classList.remove('modal-open');
      if (previouslyFocusedElement instanceof HTMLElement) {
        previouslyFocusedElement.focus();
      }
      previouslyFocusedElement = null;
    }
  }

  document.addEventListener('keydown', (e) => {
    if (!activeModal) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      closeModal(activeModal);
      return;
    }
    if (e.key === 'Tab') {
      const focusables = getFocusableElements(activeModal);
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  [detailModal, reportModal].forEach((overlay) => {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeModal(overlay);
    });
  });

  closeDetailBtn.addEventListener('click', () => closeModal(detailModal));
  closeReportBtn.addEventListener('click', () => closeModal(reportModal));

  // Stats
  async function fetchStats() {
    try {
      const res = await fetch(`${API_URL}/stats`);
      if (!res.ok) return;
      const data = await res.json();
      statReported.textContent = String(data.totalReported ?? 0);
      statResolved.textContent = String(data.resolved ?? 0);
      statOpen.textContent = String(data.openTotal ?? 0);
      statBreakdown.textContent = `${data.openLost ?? 0} lost · ${data.openFound ?? 0} found`;
    } catch {
      // Non-critical stats failure keeps placeholders
    }
  }

  // Browse UI Sync & Fetching
  function syncBrowseControlsFromState() {
    globalSearchInput.value = browseState.search;
    sortSelect.value = browseState.sort;

    heroTypePills.forEach((pill) => {
      const active = pill.dataset.heroType === browseState.type;
      pill.classList.toggle('active', active);
      pill.setAttribute('aria-checked', String(active));
    });

    browseTypeTabs.forEach((tab) => {
      const active = tab.dataset.browseType === browseState.type;
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-selected', String(active));
    });

    filterChips.forEach((chip) => {
      chip.classList.toggle('active', chip.dataset.category === browseState.category);
    });
  }

  function updateBrowseUrlHash(push = false) {
    const params = new URLSearchParams();
    if (browseState.search) params.set('search', browseState.search);
    if (browseState.type) params.set('type', browseState.type);
    if (browseState.category) params.set('category', browseState.category);
    if (browseState.sort !== 'newest') params.set('sort', browseState.sort);
    if (browseState.page > 1) params.set('page', String(browseState.page));

    const qs = params.toString();
    const targetHash = qs ? `#/browse?${qs}` : '#/browse';
    if (window.location.hash !== targetHash) {
      if (push) {
        window.location.hash = targetHash;
      } else {
        history.replaceState(null, '', targetHash);
      }
    }
  }

  function renderSkeletonCards() {
    itemsContainer.setAttribute('aria-busy', 'true');
    const nodes = [];
    for (let i = 0; i < 6; i += 1) {
      const card = el('div', 'skeleton-card');
      card.setAttribute('aria-hidden', 'true');
      card.appendChild(el('div', 'skeleton-box skeleton-media'));
      card.appendChild(el('div', 'skeleton-box skeleton-line'));
      card.appendChild(el('div', 'skeleton-box skeleton-line short'));
      nodes.push(card);
    }
    itemsContainer.replaceChildren(...nodes);
  }

  function createMediaElement(item) {
    const media = el('div', 'card-media');
    const meta = CATEGORY_META[item.category] || CATEGORY_META.others;

    const makePlaceholder = () => {
      const ph = el('div', 'card-media-placeholder');
      ph.appendChild(createIcon(meta.icon, 36));
      ph.appendChild(el('span', '', meta.label));
      return ph;
    };

    if (item.image_path && item.image_path.startsWith('/uploads/')) {
      const img = el('img', 'card-image');
      img.src = item.image_path;
      img.alt = `${item.title} photo`;
      img.loading = 'lazy';
      img.decoding = 'async';
      img.width = 400;
      img.height = 225;
      img.addEventListener('error', () => {
        media.replaceChildren(makePlaceholder());
      });
      media.appendChild(img);
    } else {
      media.appendChild(makePlaceholder());
    }
    return media;
  }

  function createItemCard(item, index) {
    const card = el('article', 'item-card animate-fade-in');
    card.style.animationDelay = `${Math.min(index, 8) * 0.04}s`;

    card.appendChild(createMediaElement(item));

    const header = el('div', 'card-header');
    const badgeClass =
      item.status === 'resolved'
        ? 'badge badge-resolved'
        : `badge badge-${item.type}`;
    const badgeText = item.status === 'resolved' ? `${item.type} · returned` : item.type;
    header.appendChild(el('span', badgeClass, badgeText));

    const catMeta = CATEGORY_META[item.category] || CATEGORY_META.others;
    const catTag = el('span', 'category-tag');
    catTag.appendChild(createIcon(catMeta.icon, 15));
    catTag.appendChild(el('span', '', catMeta.label));
    header.appendChild(catTag);
    card.appendChild(header);

    const body = el('div', 'card-body');
    body.appendChild(el('h3', 'item-title', item.title));

    const info = el('div', 'item-info');

    const locRow = el('div', 'item-info-row');
    const locIcon = el('span', 'item-info-icon');
    locIcon.appendChild(createIcon(MapPin, 16));
    locRow.appendChild(locIcon);
    locRow.appendChild(el('span', '', item.location));
    info.appendChild(locRow);

    const dateRow = el('div', 'item-info-row');
    const dateIcon = el('span', 'item-info-icon');
    dateIcon.appendChild(createIcon(Calendar, 16));
    dateRow.appendChild(dateIcon);
    dateRow.appendChild(el('span', '', formatReadableDate(item.date)));
    info.appendChild(dateRow);

    if (item.description) {
      const descRow = el('div', 'item-info-row');
      const descIcon = el('span', 'item-info-icon');
      descIcon.appendChild(createIcon(Info, 16));
      const previewText =
        item.description.length > 75
          ? `${item.description.slice(0, 75)}...`
          : item.description;
      descRow.appendChild(descIcon);
      descRow.appendChild(el('span', '', previewText));
      info.appendChild(descRow);
    }

    body.appendChild(info);
    card.appendChild(body);

    const footer = el('div', 'card-footer');
    footer.appendChild(el('span', 'relative-date', formatRelativeDate(item.date)));

    const detailsBtn = el('button', 'btn btn-secondary btn-small', 'View details');
    detailsBtn.type = 'button';
    detailsBtn.addEventListener('click', () => openItemDetailModal(item));
    footer.appendChild(detailsBtn);

    card.appendChild(footer);
    return card;
  }

  function renderPagination(data) {
    paginationControls.replaceChildren();
    if (!data || data.totalPages <= 1) return;

    const prevBtn = el('button', 'btn btn-secondary btn-small', 'Previous');
    prevBtn.type = 'button';
    prevBtn.disabled = data.page <= 1;
    prevBtn.addEventListener('click', () => {
      browseState.page = Math.max(1, data.page - 1);
      updateBrowseUrlHash();
      fetchItems();
      browseSection.scrollIntoView({ behavior: 'smooth' });
    });

    const pageInfo = el(
      'span',
      'results-status',
      `Page ${data.page} of ${data.totalPages}`
    );

    const nextBtn = el('button', 'btn btn-secondary btn-small', 'Next');
    nextBtn.type = 'button';
    nextBtn.disabled = !data.hasMore;
    nextBtn.addEventListener('click', () => {
      browseState.page = data.page + 1;
      updateBrowseUrlHash();
      fetchItems();
      browseSection.scrollIntoView({ behavior: 'smooth' });
    });

    paginationControls.append(prevBtn, pageInfo, nextBtn);
  }

  function renderBrowseResult(data) {
    itemsContainer.setAttribute('aria-busy', 'false');
    const list = data.items || [];
    const total = data.total || 0;

    resultsStatus.textContent =
      total === 1 ? '1 active listing found' : `${total} active listings found`;

    if (list.length === 0) {
      const empty = el('div', 'empty-state');
      empty.appendChild(el('h3', '', 'No matching items found'));
      empty.appendChild(
        el(
          'p',
          '',
          'Try adjusting your search keywords or category filters, or report an item if it is not listed yet.'
        )
      );
      const actions = el('div', 'state-actions');
      const resetBtn = el('button', 'btn btn-secondary btn-small', 'Clear filters');
      resetBtn.type = 'button';
      resetBtn.addEventListener('click', () => {
        browseState.search = '';
        browseState.type = '';
        browseState.category = '';
        browseState.sort = 'newest';
        browseState.page = 1;
        syncBrowseControlsFromState();
        updateBrowseUrlHash();
        fetchItems();
      });
      const postBtn = el('button', 'btn btn-primary btn-small', 'Report an Item');
      postBtn.type = 'button';
      postBtn.addEventListener('click', () => openReportModal('lost'));
      actions.append(resetBtn, postBtn);
      empty.appendChild(actions);
      itemsContainer.replaceChildren(empty);
      paginationControls.replaceChildren();
      return;
    }

    itemsContainer.replaceChildren(
      ...list.map((item, idx) => createItemCard(item, idx))
    );
    renderPagination(data);
  }

  function renderBrowseError(message) {
    itemsContainer.setAttribute('aria-busy', 'false');
    resultsStatus.textContent = 'Could not load listings.';
    const box = el('div', 'error-state');
    box.appendChild(el('h3', '', 'Unable to load items'));
    box.appendChild(el('p', '', message || 'Please check your connection and try again.'));
    const actions = el('div', 'state-actions');
    const retryBtn = el('button', 'btn btn-primary btn-small', 'Retry');
    retryBtn.type = 'button';
    retryBtn.addEventListener('click', () => fetchItems({ skipCache: true }));
    actions.appendChild(retryBtn);
    box.appendChild(actions);
    itemsContainer.replaceChildren(box);
    paginationControls.replaceChildren();
  }

  async function fetchItems({ skipCache = false } = {}) {
    const params = new URLSearchParams({
      search: browseState.search,
      type: browseState.type,
      category: browseState.category,
      sort: browseState.sort,
      page: String(browseState.page),
      limit: String(ITEMS_PER_PAGE),
      status: 'open',
    });
    const cacheKey = params.toString();

    if (!skipCache && queryCache.has(cacheKey)) {
      renderBrowseResult(queryCache.get(cacheKey));
      return;
    }

    if (currentAbortController) {
      currentAbortController.abort();
    }
    currentAbortController = new AbortController();
    renderSkeletonCards();

    try {
      const res = await fetch(`${API_URL}/items?${cacheKey}`, {
        signal: currentAbortController.signal,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        renderBrowseError(data.error || 'Server returned an error.');
        return;
      }

      if (queryCache.size >= 25) {
        const firstKey = queryCache.keys().next().value;
        queryCache.delete(firstKey);
      }
      queryCache.set(cacheKey, data);
      renderBrowseResult(data);
    } catch (err) {
      if (err.name === 'AbortError') return;
      renderBrowseError('Network error while loading campus listings.');
    }
  }

  // Detail Modal
  function openItemDetailModal(item) {
    detailModalTitle.textContent = item.title;
    const nodes = [];

    if (item.image_path && item.image_path.startsWith('/uploads/')) {
      const img = el('img', 'detail-image');
      img.src = item.image_path;
      img.alt = `${item.title} photo`;
      img.addEventListener('error', () => img.remove());
      nodes.push(img);
    }

    const badges = el('div', 'detail-badges');
    const badgeClass =
      item.status === 'resolved'
        ? 'badge badge-resolved'
        : `badge badge-${item.type}`;
    badges.appendChild(
      el('span', badgeClass, item.status === 'resolved' ? 'Returned' : item.type)
    );

    const catMeta = CATEGORY_META[item.category] || CATEGORY_META.others;
    const catPill = el('span', 'category-tag');
    catPill.appendChild(createIcon(catMeta.icon, 15));
    catPill.appendChild(el('span', '', catMeta.label));
    badges.appendChild(catPill);
    nodes.push(badges);

    nodes.push(el('h3', 'detail-title', item.title));

    const meta = el('div', 'detail-meta');
    const locLine = el('div', 'item-info-row');
    locLine.append(
      createIcon(MapPin, 16),
      el('span', '', `Location: ${item.location}`)
    );
    const dateLine = el('div', 'item-info-row');
    dateLine.append(
      createIcon(Calendar, 16),
      el(
        'span',
        '',
        `Date: ${formatReadableDate(item.date)} (${formatRelativeDate(item.date)})`
      )
    );
    const catLine = el('div', 'item-info-row');
    catLine.append(
      createIcon(Tag, 16),
      el('span', '', `Category: ${catMeta.label}`)
    );
    meta.append(locLine, dateLine, catLine);
    nodes.push(meta);

    if (item.description) {
      nodes.push(el('div', 'detail-description', item.description));
    }

    const contactBox = el('div', 'contact-reveal-box');
    const contactStatus = el('p', 'field-hint', 'Contact details are protected against automated scraping.');
    const showContactBtn = el('button', 'btn btn-primary btn-small', 'Show contact');
    showContactBtn.type = 'button';

    showContactBtn.addEventListener('click', async () => {
      showContactBtn.disabled = true;
      showContactBtn.textContent = 'Revealing...';
      try {
        const res = await fetch(`${API_URL}/items/${encodeURIComponent(item.id)}/contact`, {
          method: 'POST',
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          contactStatus.textContent = data.error || 'Could not retrieve contact info.';
          showContactBtn.disabled = false;
          showContactBtn.textContent = 'Show contact';
          return;
        }
        const label = el('strong', '', 'Contact: ');
        const contactNode = buildSafeContactElement(data.contact);
        contactBox.replaceChildren(label, contactNode);
      } catch {
        contactStatus.textContent = 'Network error. Please try again.';
        showContactBtn.disabled = false;
        showContactBtn.textContent = 'Show contact';
      }
    });

    contactBox.append(showContactBtn, contactStatus);
    nodes.push(contactBox);

    const safety = el('div', 'safety-note');
    const safetyRow = el('div', 'item-info-row');
    safetyRow.append(
      createIcon(ShieldAlert, 16),
      el(
        'span',
        '',
        'Safety note: Meet in a public area on campus during college hours, or hand valuable items to the Security Office.'
      )
    );
    safety.appendChild(safetyRow);
    nodes.push(safety);

    detailModalBody.replaceChildren(...nodes);
    openModal(detailModal);
  }

  // Report Modal & Validation
  function clearImageSelection() {
    selectedUploadFile = null;
    if (selectedPreviewUrl) {
      URL.revokeObjectURL(selectedPreviewUrl);
      selectedPreviewUrl = null;
    }
    itemImageInput.value = '';
    itemImageInput.hidden = false;
    dropzonePrompt.hidden = false;
    imagePreviewWrap.hidden = true;
    imagePreview.removeAttribute('src');
  }

  function clearFieldErrors() {
    reportFormStatus.hidden = true;
    reportFormStatus.textContent = '';
    ['title', 'category', 'date', 'location', 'description', 'contact', 'image'].forEach(
      (field) => {
        const errEl = document.getElementById(`error-${field}`);
        if (errEl) {
          errEl.hidden = true;
          errEl.textContent = '';
        }
      }
    );
  }

  function setFieldError(field, message) {
    const errEl = document.getElementById(`error-${field}`);
    if (errEl) {
      errEl.textContent = message;
      errEl.hidden = false;
    }
  }

  function updateCharCounters() {
    titleCount.textContent = `${itemTitleInput.value.length}/80`;
    locationCount.textContent = `${itemLocationInput.value.length}/120`;
    descCount.textContent = `${itemDescInput.value.length}/1000`;
  }

  function openReportModal(defaultType = 'lost') {
    reportForm.reset();
    reportForm.hidden = false;
    reportSuccess.hidden = true;
    reportSuccess.replaceChildren();
    clearFieldErrors();
    clearImageSelection();

    const radio = reportForm.querySelector(
      `input[name="type"][value="${defaultType === 'found' ? 'found' : 'lost'}"]`
    );
    if (radio) radio.checked = true;

    const today = getTodayIST();
    itemDateInput.max = today;
    itemDateInput.value = today;
    updateCharCounters();
    formStartedAt = Date.now();
    openModal(reportModal);
  }

  reportBtn.addEventListener('click', () => openReportModal('lost'));
  ctaLostBtn.addEventListener('click', () => openReportModal('lost'));
  ctaFoundBtn.addEventListener('click', () => openReportModal('found'));

  [itemTitleInput, itemLocationInput, itemDescInput].forEach((input) => {
    input.addEventListener('input', updateCharCounters);
  });

  async function handleImageSelected(file) {
    const errEl = document.getElementById('error-image');
    errEl.hidden = true;
    errEl.textContent = '';

    if (!file) return;
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      setFieldError('image', 'Only JPEG, PNG, and WebP images are allowed.');
      clearImageSelection();
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setFieldError('image', 'Image size must be 3 MB or less.');
      clearImageSelection();
      return;
    }

    try {
      const processed = await compressImageFile(file);
      selectedUploadFile = processed;
      if (selectedPreviewUrl) URL.revokeObjectURL(selectedPreviewUrl);
      selectedPreviewUrl = URL.createObjectURL(processed);
      imagePreview.src = selectedPreviewUrl;
      dropzonePrompt.hidden = true;
      itemImageInput.hidden = true;
      imagePreviewWrap.hidden = false;
    } catch (err) {
      setFieldError('image', err.message || 'Could not process image.');
      clearImageSelection();
    }
  }

  itemImageInput.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (file) handleImageSelected(file);
  });

  removeImageBtn.addEventListener('click', () => {
    clearImageSelection();
    document.getElementById('error-image').hidden = true;
  });

  ['dragenter', 'dragover'].forEach((evt) => {
    imageDropzone.addEventListener(evt, (e) => {
      e.preventDefault();
      imageDropzone.classList.add('drag-over');
    });
  });

  ['dragleave', 'drop'].forEach((evt) => {
    imageDropzone.addEventListener(evt, (e) => {
      e.preventDefault();
      imageDropzone.classList.remove('drag-over');
    });
  });

  imageDropzone.addEventListener('drop', (e) => {
    const file = e.dataTransfer?.files?.[0];
    if (file) handleImageSelected(file);
  });

  function renderReportSuccess(item, manageToken) {
    const manageUrl = `${window.location.origin}/#/manage/${encodeURIComponent(
      item.id
    )}?token=${encodeURIComponent(manageToken)}`;

    reportForm.hidden = true;
    reportSuccess.hidden = false;

    const banner = el(
      'div',
      'success-banner',
      'Your report is live on the DDGDVC Lost & Found board.'
    );

    const linkBox = el('div', 'manage-link-box');
    const warning = el(
      'p',
      '',
      'Save this link. You need it to mark the item as returned or delete it. It is only shown once.'
    );
    const urlDisplay = el('div', 'manage-link-url', manageUrl);

    const copyBtn = el('button', 'btn btn-primary btn-small');
    copyBtn.type = 'button';
    copyBtn.append(createIcon(Copy, 15), el('span', '', 'Copy manage link'));

    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(manageUrl);
        copyBtn.replaceChildren(createIcon(Check, 15), el('span', '', 'Copied!'));
      } catch {
        const range = document.createRange();
        range.selectNodeContents(urlDisplay);
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(range);
      }
    });

    const openLink = el('a', 'btn btn-secondary btn-small', 'Open manage page');
    openLink.href = `#/manage/${encodeURIComponent(item.id)}?token=${encodeURIComponent(
      manageToken
    )}`;
    openLink.addEventListener('click', () => closeModal(reportModal));

    const btnRow = el('div', 'manage-actions');
    btnRow.append(copyBtn, openLink);
    linkBox.append(warning, urlDisplay, btnRow);

    const doneBtn = el('button', 'btn btn-secondary btn-block', 'Back to Listings');
    doneBtn.type = 'button';
    doneBtn.addEventListener('click', () => closeModal(reportModal));

    reportSuccess.replaceChildren(banner, linkBox, doneBtn);
  }

  reportForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearFieldErrors();

    const title = itemTitleInput.value.trim();
    const category = itemCategoryInput.value;
    const date = itemDateInput.value;
    const location = itemLocationInput.value.trim();
    const description = itemDescInput.value.trim();
    const contact = itemContactInput.value.trim();
    const type = reportForm.type.value;

    let hasClientError = false;
    if (title.length < 2 || title.length > 80) {
      setFieldError('title', 'Enter an item name between 2 and 80 characters.');
      hasClientError = true;
    }
    if (!date || date > getTodayIST()) {
      setFieldError('date', 'Choose a valid date (today or earlier).');
      hasClientError = true;
    }
    if (location.length < 2 || location.length > 120) {
      setFieldError('location', 'Enter a location between 2 and 120 characters.');
      hasClientError = true;
    }
    if (description.length > 1000) {
      setFieldError('description', 'Description must be 1000 characters or less.');
      hasClientError = true;
    }
    if (!isValidClientContact(contact)) {
      setFieldError(
        'contact',
        'Enter a valid 10-digit Indian mobile number or email address.'
      );
      hasClientError = true;
    }

    if (hasClientError) return;

    const formData = new FormData();
    formData.append('type', type);
    formData.append('title', title);
    formData.append('category', category);
    formData.append('date', date);
    formData.append('location', location);
    formData.append('description', description);
    formData.append('contact', contact);
    formData.append('website', hpWebsiteInput.value);
    formData.append('form_started_at', String(formStartedAt));
    if (selectedUploadFile) {
      formData.append('image', selectedUploadFile);
    }

    reportSubmitBtn.disabled = true;
    reportSubmitBtn.textContent = 'Submitting...';

    try {
      const res = await fetch(`${API_URL}/items`, {
        method: 'POST',
        body: formData,
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        reportFormStatus.textContent = data.error || 'Could not submit report.';
        reportFormStatus.hidden = false;
        if (data.details && typeof data.details === 'object') {
          Object.entries(data.details).forEach(([field, msg]) => {
            setFieldError(field, String(msg));
          });
        }
        return;
      }

      queryCache.clear();
      browseState.page = 1;
      fetchStats();
      fetchItems({ skipCache: true });
      renderReportSuccess(data.item, data.manageToken);
    } catch {
      reportFormStatus.textContent = 'Network error while submitting report.';
      reportFormStatus.hidden = false;
    } finally {
      reportSubmitBtn.disabled = false;
      reportSubmitBtn.textContent = 'Post Report';
    }
  });

  // Hero & Browse Controls
  heroTypePills.forEach((pill) => {
    pill.addEventListener('click', () => {
      browseState.type = pill.dataset.heroType || '';
      browseState.page = 1;
      syncBrowseControlsFromState();
      updateBrowseUrlHash();
      fetchItems();
    });
  });

  heroSearchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    clearTimeout(searchDebounceTimer);
    browseState.search = globalSearchInput.value.trim();
    browseState.page = 1;
    syncBrowseControlsFromState();
    updateBrowseUrlHash();
    fetchItems();
    browseSection.scrollIntoView({ behavior: 'smooth' });
  });

  globalSearchInput.addEventListener('input', () => {
    clearTimeout(searchDebounceTimer);
    searchDebounceTimer = setTimeout(() => {
      browseState.search = globalSearchInput.value.trim();
      browseState.page = 1;
      updateBrowseUrlHash();
      fetchItems();
    }, 300);
  });

  browseTypeTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      browseState.type = tab.dataset.browseType || '';
      browseState.page = 1;
      syncBrowseControlsFromState();
      updateBrowseUrlHash();
      fetchItems();
    });
  });

  sortSelect.addEventListener('change', () => {
    browseState.sort = sortSelect.value;
    browseState.page = 1;
    updateBrowseUrlHash();
    fetchItems();
  });

  filterChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      browseState.category = chip.dataset.category || '';
      browseState.page = 1;
      syncBrowseControlsFromState();
      updateBrowseUrlHash();
      fetchItems();
    });
  });

  // Manage View (/#/manage/:id?token=...)
  async function loadManageView(itemId, token) {
    manageContent.replaceChildren(el('p', '', 'Loading item details...'));

    if (!itemId || !token) {
      manageContent.replaceChildren(
        el(
          'div',
          'form-status',
          'Missing manage token or item ID. Open the exact one-time link you saved when posting.'
        )
      );
      return;
    }

    try {
      const res = await fetch(`${API_URL}/items/${encodeURIComponent(itemId)}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.item) {
        manageContent.replaceChildren(
          el('div', 'form-status', data.error || 'This post no longer exists.')
        );
        return;
      }

      const item = data.item;
      const summary = el('div', 'detail-meta');
      const statusBadge = el(
        'span',
        item.status === 'resolved' ? 'badge badge-resolved' : `badge badge-${item.type}`,
        item.status === 'resolved' ? `${item.type} · returned` : `${item.type} · open`
      );
      const titleEl = el('h2', 'detail-title', item.title);
      const locEl = el('p', '', `Location: ${item.location}`);
      const dateEl = el('p', '', `Date: ${formatReadableDate(item.date)}`);
      const statusMsg = el('p', 'field-hint', '');
      statusMsg.hidden = true;

      const actions = el('div', 'manage-actions');
      const resolveBtn = el(
        'button',
        'btn btn-primary',
        item.status === 'resolved' ? 'Already marked returned' : 'Mark as Returned / Resolved'
      );
      resolveBtn.type = 'button';
      resolveBtn.disabled = item.status === 'resolved';

      const deleteBtn = el('button', 'btn btn-danger', 'Delete Post');
      deleteBtn.type = 'button';

      resolveBtn.addEventListener('click', async () => {
        resolveBtn.disabled = true;
        resolveBtn.textContent = 'Updating...';
        try {
          const r = await fetch(
            `${API_URL}/items/${encodeURIComponent(item.id)}/resolve`,
            {
              method: 'PATCH',
              headers: { 'X-Manage-Token': token },
            }
          );
          const payload = await r.json().catch(() => ({}));
          if (!r.ok) {
            statusMsg.textContent = payload.error || 'Could not update post.';
            statusMsg.hidden = false;
            resolveBtn.disabled = false;
            resolveBtn.textContent = 'Mark as Returned / Resolved';
            return;
          }
          queryCache.clear();
          fetchStats();
          loadManageView(item.id, token);
        } catch {
          statusMsg.textContent = 'Network error. Please try again.';
          statusMsg.hidden = false;
          resolveBtn.disabled = false;
          resolveBtn.textContent = 'Mark as Returned / Resolved';
        }
      });

      let confirmDeletePending = false;
      deleteBtn.addEventListener('click', async () => {
        if (!confirmDeletePending) {
          confirmDeletePending = true;
          deleteBtn.textContent = 'Click again to confirm delete';
          return;
        }
        deleteBtn.disabled = true;
        deleteBtn.textContent = 'Deleting...';
        try {
          const r = await fetch(`${API_URL}/items/${encodeURIComponent(item.id)}`, {
            method: 'DELETE',
            headers: { 'X-Manage-Token': token },
          });
          const payload = await r.json().catch(() => ({}));
          if (!r.ok) {
            statusMsg.textContent = payload.error || 'Could not delete post.';
            statusMsg.hidden = false;
            deleteBtn.disabled = false;
            deleteBtn.textContent = 'Delete Post';
            confirmDeletePending = false;
            return;
          }
          queryCache.clear();
          fetchStats();
          manageContent.replaceChildren(
            el('div', 'success-banner', 'Your post has been permanently deleted.')
          );
        } catch {
          statusMsg.textContent = 'Network error while deleting post.';
          statusMsg.hidden = false;
          deleteBtn.disabled = false;
          deleteBtn.textContent = 'Delete Post';
          confirmDeletePending = false;
        }
      });

      actions.append(resolveBtn, deleteBtn);
      summary.append(statusBadge, titleEl, locEl, dateEl);
      manageContent.replaceChildren(summary, statusMsg, actions);
    } catch {
      manageContent.replaceChildren(
        el('div', 'form-status', 'Network error loading post details.')
      );
    }
  }

  // Hidden Admin Console
  async function loadAdminItems() {
    adminAuthError.hidden = true;
    adminStatus.textContent = 'Loading moderation queue...';

    try {
      const res = await fetch(`${API_URL}/admin/items`, {
        headers: { 'X-Admin-Key': adminKeyInMemory },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        adminKeyInMemory = '';
        adminPanel.hidden = true;
        adminAuthForm.hidden = false;
        adminLogoutBtn.hidden = true;
        adminAuthError.textContent =
          res.status === 404
            ? 'Admin moderation is disabled (ADMIN_KEY is not configured).'
            : data.error || 'Invalid admin key.';
        adminAuthError.hidden = false;
        return;
      }

      adminAuthForm.hidden = true;
      adminPanel.hidden = false;
      adminLogoutBtn.hidden = false;

      const rows = data.items || [];
      adminStatus.textContent = `${rows.length} total item(s) in database`;

      if (rows.length === 0) {
        adminItemsList.replaceChildren(el('p', '', 'No items in database.'));
        return;
      }

      adminItemsList.replaceChildren(
        ...rows.map((item) => {
          const row = el('article', 'admin-item-row');
          const meta = el('div', 'admin-item-meta');
          meta.appendChild(
            el(
              'strong',
              '',
              `[${item.type.toUpperCase()} · ${item.status}${
                item.archived_at ? ' · archived' : ''
              }] ${item.title}`
            )
          );
          meta.appendChild(
            el(
              'span',
              'results-status',
              `${item.category} · ${item.location} · ${item.date} · Contact: ${item.contact}`
            )
          );

          const actions = el('div', 'manage-actions');
          if (item.status !== 'resolved') {
            const resolveBtn = el('button', 'btn btn-secondary btn-small', 'Resolve');
            resolveBtn.type = 'button';
            resolveBtn.addEventListener('click', async () => {
              const r = await fetch(
                `${API_URL}/admin/items/${encodeURIComponent(item.id)}/resolve`,
                {
                  method: 'PATCH',
                  headers: { 'X-Admin-Key': adminKeyInMemory },
                }
              );
              if (r.ok) {
                queryCache.clear();
                fetchStats();
                loadAdminItems();
              }
            });
            actions.appendChild(resolveBtn);
          }

          const delBtn = el('button', 'btn btn-danger btn-small', 'Delete Spam');
          delBtn.type = 'button';
          delBtn.addEventListener('click', async () => {
            const r = await fetch(`${API_URL}/admin/items/${encodeURIComponent(item.id)}`, {
              method: 'DELETE',
              headers: { 'X-Admin-Key': adminKeyInMemory },
            });
            if (r.ok) {
              queryCache.clear();
              fetchStats();
              loadAdminItems();
            }
          });
          actions.appendChild(delBtn);

          row.append(meta, actions);
          return row;
        })
      );
    } catch {
      adminAuthError.textContent = 'Network error reaching admin API.';
      adminAuthError.hidden = false;
    }
  }

  adminAuthForm.addEventListener('submit', (e) => {
    e.preventDefault();
    adminKeyInMemory = adminKeyInput.value.trim();
    if (!adminKeyInMemory) return;
    loadAdminItems();
  });

  adminLogoutBtn.addEventListener('click', () => {
    adminKeyInMemory = '';
    adminKeyInput.value = '';
    adminPanel.hidden = true;
    adminAuthForm.hidden = false;
    adminLogoutBtn.hidden = true;
    adminItemsList.replaceChildren();
  });

  // Router
  function setActiveNav(key) {
    navLinks.forEach((link) => {
      link.classList.toggle('active', link.dataset.nav === key);
    });
  }

  function handleRoute({ fromHashChange = false } = {}) {
    const rawHash = window.location.hash || '#/';
    const pathname = window.location.pathname;

    if (pathname === '/admin' || rawHash.startsWith('#/admin')) {
      portalView.hidden = true;
      manageView.hidden = true;
      adminView.hidden = false;
      setActiveNav('');
      return;
    }

    if (rawHash.startsWith('#/manage/')) {
      const withoutPrefix = rawHash.slice('#/manage/'.length);
      const [idPart, queryPart = ''] = withoutPrefix.split('?');
      const params = new URLSearchParams(queryPart);
      const token = params.get('token') || '';
      portalView.hidden = true;
      adminView.hidden = true;
      manageView.hidden = false;
      setActiveNav('');
      loadManageView(decodeURIComponent(idPart), token);
      return;
    }

    portalView.hidden = false;
    manageView.hidden = true;
    adminView.hidden = true;

    if (rawHash.startsWith('#/browse')) {
      const [, queryPart = ''] = rawHash.split('?');
      const params = new URLSearchParams(queryPart);
      browseState.search = params.get('search') || '';
      browseState.type = params.get('type') || '';
      browseState.category = params.get('category') || '';
      browseState.sort = params.get('sort') || 'newest';
      browseState.page = Math.max(1, Number(params.get('page')) || 1);
      syncBrowseControlsFromState();
      setActiveNav('browse');
      fetchItems();
      browseSection.scrollIntoView({ behavior: fromHashChange ? 'smooth' : 'auto' });
      return;
    }

    if (rawHash === '#/how-it-works') {
      setActiveNav('how-it-works');
      if (!fromHashChange) fetchItems();
      howSection.scrollIntoView({ behavior: 'smooth' });
      return;
    }

    if (rawHash === '#/contact') {
      setActiveNav('contact');
      if (!fromHashChange) fetchItems();
      contactSection.scrollIntoView({ behavior: 'smooth' });
      return;
    }

    if (rawHash === '#privacy-terms') {
      setActiveNav('');
      if (!fromHashChange) fetchItems();
      document.getElementById('privacy-terms')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }

    setActiveNav('home');
    if (fromHashChange) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      fetchItems();
    }
  }

  window.addEventListener('hashchange', () => handleRoute({ fromHashChange: true }));

  // Initial Load
  syncBrowseControlsFromState();
  fetchStats();
  handleRoute({ fromHashChange: false });
});
