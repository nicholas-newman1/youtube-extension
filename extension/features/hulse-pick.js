// Feature: pin one unwatched 2010-2016 Elliott Hulse video as the first card on
// the subscriptions page. It stays until it is watched (or skipped from the ⋮ menu).
(() => {
  const CHANNEL = {
    name: 'Elliott Hulse | STRENGTH',
    url: '/channel/UC0ASolYU_Yh3yShLFQC0stg',
    avatar: 'https://yt3.googleusercontent.com/L9iH4LpqH3SDYYh7W0l7kWpo-wtefIlHBqMrnQfb6te6OPe0n9EgykhLPdl5_ml-x_UjLl5JbA=s88-c-k-c0x00ffffff-no-rj',
  };
  // A video counts as watched once playback reaches half its length,
  // or 10 minutes in for long videos.
  const WATCHED_FRACTION = 0.5;
  const WATCHED_MAX_SECONDS = 600;
  const STORAGE_KEY = 'hulsePick';

  const videos = new Map(HULSE_VIDEOS.map(([id, title, duration, views, date]) => [id, { id, title, duration, views, date }]));
  let state = emptyState();

  function emptyState() {
    return { current: null, watched: {}, skipped: {}, unavailable: {} };
  }

  async function loadState() {
    const stored = (await chrome.storage.local.get(STORAGE_KEY))[STORAGE_KEY];
    state = { ...emptyState(), ...stored };
  }

  function saveState() {
    return chrome.storage.local.set({ [STORAGE_KEY]: state });
  }

  // ---- Picking -------------------------------------------------------------

  function isDone(id) {
    return state.watched[id] || state.skipped[id] || state.unavailable[id];
  }

  function currentVideo() {
    if (state.current && videos.has(state.current) && !isDone(state.current)) {
      return videos.get(state.current);
    }
    let pool = HULSE_VIDEOS.filter(([id]) => !isDone(id));
    if (!pool.length) {
      // Everything watched or skipped: bring the skipped ones back around.
      pool = HULSE_VIDEOS.filter(([id]) => state.skipped[id] && !state.watched[id] && !state.unavailable[id]);
      if (pool.length) state.skipped = {};
    }
    if (!pool.length) return null;
    state.current = pool[Math.floor(Math.random() * pool.length)][0];
    saveState();
    return videos.get(state.current);
  }

  function markAndAdvance(bucket, id) {
    state[bucket][id] = Date.now();
    if (state.current === id) state.current = null;
    saveState();
    // storage.onChanged re-renders this tab and any other open YouTube tabs.
  }

  // ---- Formatting ----------------------------------------------------------

  const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  function formatDuration(total) {
    const h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), s = total % 60;
    const pad = (n) => String(n).padStart(2, '0');
    return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
  }

  function formatCount(n) {
    const fmt = (v, unit) => `${v >= 10 ? Math.floor(v) : Math.floor(v * 10) / 10}${unit}`;
    if (n >= 1e9) return fmt(n / 1e9, 'B');
    if (n >= 1e6) return fmt(n / 1e6, 'M');
    if (n >= 1e3) return fmt(n / 1e3, 'K');
    return String(n);
  }

  function yearsAgo(isoDate) {
    return Math.max(1, Math.floor((Date.now() - new Date(isoDate).getTime()) / (365.25 * 864e5)));
  }

  // Copy the metadata style the real cards are using right now ("91K • 9y ago"
  // with a play icon vs. "91K views • 9 years ago"), since YouTube A/B tests these.
  function detectMetaStyle(sampleItem) {
    const rows = sampleItem?.querySelectorAll('.ytContentMetadataViewModelMetadataRow') ?? [];
    const lastRow = rows[rows.length - 1];
    const text = lastRow?.textContent ?? '';
    return {
      playIcon: !!lastRow?.querySelector('.ytContentMetadataViewModelLeadingIcon'),
      viewsWord: /\bviews?\b/i.test(text),
      longAgo: /\b(years?|months?|weeks?|days?|hours?) ago\b/i.test(text),
      delimiter: lastRow?.querySelector('.ytContentMetadataViewModelDelimiter')?.textContent ?? ' • ',
    };
  }

  // ---- Card ----------------------------------------------------------------

  const ICONS = {
    play: '<svg viewBox="0 0 24 24"><path d="M5 4.623v14.755a1.5 1.5 0 002.261 1.294l12.766-7.51L22 12.002l-1.973-1.162L7.26 3.33A1.5 1.5 0 005 4.623Zm2 13.88V5.497L18.056 12 7 18.503Z"></path></svg>',
    more: '<svg viewBox="0 0 24 24"><path d="M12 4a2 2 0 100 4 2 2 0 000-4Zm0 6a2 2 0 100 4 2 2 0 000-4Zm0 6a2 2 0 100 4 2 2 0 000-4Z"></path></svg>',
    skip: '<svg viewBox="0 0 24 24"><path d="M5 18l10-6L5 6v12Zm11-12v12h2V6h-2Z"></path></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17Z"></path></svg>',
  };

  function buildCard(video, sampleItem) {
    const style = detectMetaStyle(sampleItem);
    const href = `/watch?v=${video.id}`;
    const years = yearsAgo(video.date);
    const views = formatCount(video.views) + (style.viewsWord ? ' views' : '');
    const ago = style.longAgo ? `${years} year${years === 1 ? '' : 's'} ago` : `${years}y ago`;
    const title = escapeHtml(video.title);

    const card = document.createElement('div');
    card.className = 'hh-item';
    card.dataset.videoId = video.id;
    const marginBottom = sampleItem && getComputedStyle(sampleItem).marginBottom;
    if (marginBottom) card.style.marginBottom = marginBottom;

    card.innerHTML = `
      <div class="ytLockupViewModelWrapper">
        <div class="ytLockupViewModelHost ytLockupViewModelVertical ytLockupViewModelRichGridLegacyMargin">
          <a href="${href}" class="ytLockupViewModelContentImage" tabindex="-1" aria-hidden="true">
            <div class="hh-thumb ytThumbnailViewModelHost ytThumbnailViewModelAspectRatio16By9 ytThumbnailViewModelLarge">
              <img class="hh-thumb-img" alt="" src="https://i.ytimg.com/vi/${video.id}/hqdefault.jpg">
              <div class="hh-badge-container ytThumbnailBottomOverlayViewModelBadgeContainer ytThumbnailBottomOverlayViewModelBadgeContainerLarge">
                <div class="ytBadgeShapeHost ytBadgeShapeThumbnailDefault ytBadgeShapeThumbnailBadge ytBadgeShapeModern ytBadgeShapeTypography">
                  <div class="ytBadgeShapeText">${formatDuration(video.duration)}</div>
                </div>
              </div>
            </div>
          </a>
          <div class="ytLockupViewModelMetadata">
            <div class="ytLockupMetadataViewModelHost ytLockupMetadataViewModelVertical ytLockupMetadataViewModelStandard ytLockupMetadataViewModelRichGridLegacyTypography ytLockupMetadataViewModelHasMenuButton">
              <div class="ytLockupMetadataViewModelAvatar">
                <a class="hh-avatar" href="${CHANNEL.url}" aria-label="Go to channel ${escapeHtml(CHANNEL.name)}"><img alt="" src="${CHANNEL.avatar}"></a>
              </div>
              <div class="ytLockupMetadataViewModelTextContainer">
                <h3 class="ytLockupMetadataViewModelHeadingReset" title="${title}">
                  <a href="${href}" class="ytLockupMetadataViewModelTitle"><span class="ytAttributedStringHost ytAttributedStringWhiteSpacePreWrap" dir="auto">${title}</span></a>
                </h3>
                <div class="ytLockupMetadataViewModelMetadata">
                  <div class="ytContentMetadataViewModelHost ytContentMetadataViewModelMediumText">
                    <div class="ytContentMetadataViewModelMetadataRow">
                      <a href="${CHANNEL.url}" class="hh-channel-link ytAttributedStringHost ytContentMetadataViewModelMetadataText ytAttributedStringLinkInheritColor">${escapeHtml(CHANNEL.name)}</a>
                    </div>
                    <div class="ytContentMetadataViewModelMetadataRow">
                      ${style.playIcon ? `<span class="hh-icon ytIconWrapperHost ytContentMetadataViewModelLeadingIcon">${ICONS.play}</span>` : ''}
                      <span class="ytAttributedStringHost ytContentMetadataViewModelMetadataText">${views}</span><span aria-hidden="true" class="ytContentMetadataViewModelDelimiter">${escapeHtml(style.delimiter)}</span><span class="ytAttributedStringHost ytContentMetadataViewModelMetadataText ytContentMetadataViewModelMetadataTextLastPart">${ago}</span>
                    </div>
                  </div>
                </div>
              </div>
              <div class="ytLockupMetadataViewModelMenuButton">
                <button class="hh-menu-btn ytSpecButtonShapeNextHost ytSpecButtonShapeNextText ytSpecButtonShapeNextMono ytSpecButtonShapeNextSizeM ytSpecButtonShapeNextIconButton ytSpecButtonShapeNextMainstageIconSize ytSpecButtonShapeNextMainstagePadding" aria-label="More actions">
                  <div class="ytSpecButtonShapeNextIcon">${ICONS.more}</div>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>`;

    // Deleted/private videos serve a 120x90 placeholder thumbnail; drop those.
    const img = card.querySelector('.hh-thumb-img');
    const unavailable = () => markAndAdvance('unavailable', video.id);
    img.addEventListener('error', unavailable);
    img.addEventListener('load', () => { if (img.naturalWidth === 120 && img.naturalHeight === 90) unavailable(); });

    card.querySelector('.hh-menu-btn').addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      openMenu(e.currentTarget, video.id);
    });
    return card;
  }

  // ---- ⋮ menu --------------------------------------------------------------

  let openMenuEl = null;

  function closeMenu() {
    openMenuEl?.remove();
    openMenuEl = null;
  }

  function openMenu(anchor, id) {
    closeMenu();
    const menu = document.createElement('div');
    menu.className = 'hh-menu';
    menu.setAttribute('role', 'menu');
    menu.innerHTML = `
      <button role="menuitem" data-action="skip">${ICONS.skip}<span>Skip, show me another</span></button>
      <button role="menuitem" data-action="watched">${ICONS.check}<span>Mark as watched</span></button>`;
    menu.addEventListener('click', (e) => {
      const action = e.target.closest('button')?.dataset.action;
      if (!action) return;
      closeMenu();
      markAndAdvance(action === 'skip' ? 'skipped' : 'watched', id);
    });
    document.body.appendChild(menu);
    const r = anchor.getBoundingClientRect();
    const left = Math.min(r.right - menu.offsetWidth, window.innerWidth - menu.offsetWidth - 8);
    const below = r.bottom + 4 + menu.offsetHeight < window.innerHeight;
    menu.style.left = `${Math.max(8, left)}px`;
    menu.style.top = `${below ? r.bottom + 4 : r.top - menu.offsetHeight - 4}px`;
    openMenuEl = menu;
    menu.querySelector('button').focus();
  }

  document.addEventListener('click', (e) => { if (openMenuEl && !openMenuEl.contains(e.target)) closeMenu(); }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });
  window.addEventListener('scroll', closeMenu, { passive: true });
  window.addEventListener('resize', closeMenu);

  // ---- Placing the card ----------------------------------------------------

  function subscriptionsGrid() {
    if (location.pathname !== '/feed/subscriptions') return null;
    return document.querySelector('ytd-browse[page-subtype="subscriptions"] ytd-rich-grid-renderer #contents');
  }

  function removeCard() {
    document.querySelectorAll('.hh-item').forEach((el) => {
      el.parentElement?.classList.remove('hh-grid');
      el.remove();
    });
  }

  function ensureCard() {
    const grid = subscriptionsGrid();
    if (!grid) return;
    const firstItem = grid.querySelector(':scope > ytd-rich-item-renderer');
    if (!firstItem) return; // feed still loading
    const video = currentVideo();
    const existing = grid.querySelector(':scope > .hh-item');
    if (!video) { removeCard(); return; }
    if (existing && existing.dataset.videoId === video.id && existing.nextElementSibling === firstItem) {
      grid.classList.add('hh-grid'); // in case YouTube rewrote the class list
      return;
    }
    removeCard();
    grid.insertBefore(buildCard(video, firstItem), firstItem);
    grid.classList.add('hh-grid');
  }

  let scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => { scheduled = false; ensureCard(); });
  }

  // ---- Watch tracking ------------------------------------------------------

  // timeupdate doesn't bubble, so listen in the capture phase on the document.
  document.addEventListener('timeupdate', (e) => {
    const v = e.target;
    if (!(v instanceof HTMLVideoElement) || location.pathname !== '/watch') return;
    const id = new URLSearchParams(location.search).get('v');
    if (!videos.has(id) || state.watched[id]) return;
    if (v.closest('.ad-showing') || !isFinite(v.duration) || v.duration <= 0) return;
    const threshold = Math.min(v.duration * WATCHED_FRACTION, WATCHED_MAX_SECONDS);
    if (v.currentTime >= threshold) markAndAdvance('watched', id);
  }, true);

  // ---- Wiring --------------------------------------------------------------

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !changes[STORAGE_KEY]) return;
    state = { ...emptyState(), ...changes[STORAGE_KEY].newValue };
    schedule();
  });

  loadState().then(() => {
    document.addEventListener('yt-navigate-finish', schedule);
    new MutationObserver(() => { if (location.pathname === '/feed/subscriptions') schedule(); })
      .observe(document.documentElement, { childList: true, subtree: true });
    schedule();
  });
})();
