import { loadBooks } from './books.js';

// ==========================================
// 0. Core Helpers (Safe DOM, Toast, Lazy Firestore)
// ==========================================
let cachedDb = null;
let unsubscribeComments = null;
let lastCommentPostedAt = 0;
let toastTimer = null;

const COMMENT_COOLDOWN_MS = 10_000; // 10 सेकंड का स्पैम प्रोटेक्शन

function getDb() {
  if (cachedDb) return cachedDb;
  if (window.firebase && typeof window.firebase.firestore === 'function') {
    try {
      cachedDb = window.firebase.firestore();
      return cachedDb;
    } catch (err) {
      console.error('[Firestore] Init failed:', err);
    }
  }
  return null;
}

function showFeedback(message, durationMs = 3500) {
  let el = document.getElementById('appToast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'appToast';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.style.cssText = `
      position: fixed; bottom: 72px; left: 50%; transform: translateX(-50%);
      background: #1e293b; color: #f8fafc; border: 1px solid #38bdf8;
      padding: 10px 16px; border-radius: 8px; font-size: 13px;
      max-width: 90vw; text-align: center; z-index: 2000;
      box-shadow: 0 8px 24px rgba(0,0,0,0.5);
    `;
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.classList.remove('is-hidden');
  el.style.display = 'block';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.add('is-hidden');
    el.style.display = 'none';
  }, durationMs);
}

// पुरानी (style.display) और नई (.is-hidden) दोनों HTML के साथ 100% कम्पैटिबल
function setVisible(el, visible, displayMode = 'block') {
  if (!el) return;
  if (visible) {
    el.classList.remove('is-hidden');
    el.style.display = displayMode;
  } else {
    el.classList.add('is-hidden');
    el.style.display = 'none';
  }
}

function debounce(fn, delayMs) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delayMs);
  };
}

function isSafeHttpUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl, window.location.origin);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

// पेज लोड होते ही बुक्स सुरक्षित तरीके से लोड करें
document.addEventListener('DOMContentLoaded', () => {
  try {
    Promise.resolve(loadBooks()).catch((err) => {
      console.error('[Books] Failed to load:', err);
      showFeedback('किताबें लोड करने में समस्या आई। कृपया पेज रीफ्रेश करें।');
    });
  } catch (err) {
    console.error('[Books] Sync load error:', err);
  }
});

// ==========================================
// 1. PDF Modal Functions (CSP-safe & Memory-safe)
// ==========================================
window.openPdfModal = function (url) {
  if (!isSafeHttpUrl(url)) {
    showFeedback('अमान्य PDF लिंक।');
    return;
  }

  let modal = document.getElementById('pdf-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'pdf-modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-label', 'PDF Reader');
    modal.style.cssText = `
      position: fixed; inset: 0; width: 100%; height: 100%;
      background: rgba(0,0,0,0.9); display: flex; justify-content: center;
      align-items: center; z-index: 1200; padding: 10px; box-sizing: border-box;
    `;

    const card = document.createElement('div');
    card.style.cssText = `
      position: relative; width: 100%; max-width: 800px; height: 90vh;
      background: #1a1a1a; border-radius: 12px; overflow: hidden;
      display: flex; flex-direction: column;
    `;

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.textContent = '✕ Close';
    closeBtn.style.cssText = `
      position: absolute; top: 10px; right: 15px; background: #ff4757;
      color: #fff; border: none; padding: 6px 12px; border-radius: 20px;
      cursor: pointer; font-weight: bold; z-index: 10;
    `;
    closeBtn.addEventListener('click', () => window.closePdfModal());

    const iframe = document.createElement('iframe');
    iframe.id = 'pdf-frame';
    iframe.title = 'PDF Viewer';
    iframe.referrerPolicy = 'no-referrer';
    iframe.style.cssText = 'border: none; width: 100%; height: 100%; margin-top: 44px;';

    card.append(closeBtn, iframe);
    modal.appendChild(card);
    document.body.appendChild(modal);
  }

  const embedUrl = `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(url)}`;
  const frame = document.getElementById('pdf-frame');
  if (frame) frame.src = embedUrl;
  setVisible(modal, true, 'flex');
  document.body.style.overflow = 'hidden';
};

window.closePdfModal = function () {
  const modal = document.getElementById('pdf-modal');
  const frame = document.getElementById('pdf-frame');
  if (frame) frame.src = 'about:blank';
  if (modal) setVisible(modal, false);
  document.body.style.overflow = '';
};

// ==========================================
// 2. Legal Notices & Policies
// ==========================================
const legalData = Object.freeze({
  privacy: {
    title: 'Privacy Policy',
    sections: [
      { text: 'Welcome to our platform. Your privacy is important to us.' },
      { heading: '1. Information Collection', text: 'We do not collect personal identity information from users browsing our public content.' },
      { heading: '2. Content & Embedded Files', text: 'Our platform hosts and embeds downloadable and viewable digital resources (PDFs, media) strictly for educational and streaming purposes.' },
      { heading: '3. Cookies & Analytics', text: 'We may use basic browser storage/cookies to enhance user interface controls and stream delivery performance.' },
      { heading: '4. Contact Us', text: 'If you have any queries regarding this Privacy Policy, please email us directly through the Contact Us link.' }
    ]
  },
  terms: {
    title: 'Terms of Use',
    sections: [
      { text: 'By accessing and using this website, you agree to comply with the following terms:' },
      { heading: '1. Content Usage', text: 'All content made available on this website is intended solely for personal, non-commercial media viewing and reading.' },
      { heading: '2. Copyright & Intellectual Property', text: 'We respect intellectual property rights. Books and media served are intended to comply with fair-use guidelines or public domain availability.' },
      { heading: '3. Disclaimer of Liability', text: 'We provide services on an "AS IS" basis. We are not liable for any third-party link redirections or network connectivity issues during downloads/streaming.' },
      { heading: '4. Platform Updates', text: 'We reserve the right to modify services, terms, and features at any time without prior individual notice.' }
    ]
  }
});

window.openLegalModal = function (type) {
  const modal = document.getElementById('legal-modal');
  const title = document.getElementById('legal-title');
  const content = document.getElementById('legal-content');
  const data = legalData[type];
  if (!modal || !title || !content || !data) return;

  title.textContent = data.title;
  content.replaceChildren();

  data.sections.forEach((sec) => {
    if (sec.heading) {
      const h3 = document.createElement('h3');
      h3.textContent = sec.heading;
      content.appendChild(h3);
    }
    const p = document.createElement('p');
    p.textContent = sec.text;
    content.appendChild(p);
  });

  setVisible(modal, true, 'flex');
};

window.closeLegalModal = function () {
  setVisible(document.getElementById('legal-modal'), false);
};

// ==========================================
// 3. Consolidated Expandable & Live Search (Debounced + XSS-Safe)
// ==========================================
function initSearch() {
  const triggerBtn = document.getElementById('searchTriggerBtn');
  const container = document.getElementById('searchContainer');
  const input = document.getElementById('searchInput');
  const clearBtn = document.getElementById('clearSearchBtn');
  const dropdown = document.getElementById('searchDropdown');

  if (!input || !dropdown) return;

  const hideDropdown = () => {
    setVisible(dropdown, false);
    dropdown.replaceChildren();
  };

  const runSearch = debounce(() => {
    const rawValue = input.value;
    const query = rawValue.toLowerCase().trim();

    if (!query) {
      hideDropdown();
      return;
    }

    const fragment = document.createDocumentFragment();
    const seenTitles = new Set();
    let matchesFound = 0;

    const allCards = document.querySelectorAll(
      '.book-card, .movie-card, #movies-container > div, #books-container > div, #all-books-grid > div, #all-movies-grid > div, #allMoviesModal .movie-card'
    );

    allCards.forEach((card) => {
      const titleEl = card.querySelector('.movie-title, .book-title, h3, h4');
      const titleText = titleEl ? titleEl.textContent.trim() : '';
      const normalized = titleText.toLowerCase();

      if (!titleText || !normalized.includes(query) || seenTitles.has(normalized)) return;

      seenTitles.add(normalized);
      matchesFound++;

      const img = card.querySelector('img');
      const imgSrc = img && isSafeHttpUrl(img.src) ? img.src : '';
      const btn = card.querySelector('button');
      const link = card.querySelector('a');

      const item = document.createElement('div');
      item.setAttribute('role', 'option');
      item.style.cssText = `
        display: flex; align-items: center; gap: 10px;
        padding: 8px; border-bottom: 1px solid #1e293b; cursor: pointer;
      `;
      item.addEventListener('mouseenter', () => { item.style.backgroundColor = '#1e293b'; });
      item.addEventListener('mouseleave', () => { item.style.backgroundColor = 'transparent'; });

      if (imgSrc) {
        const thumb = document.createElement('img');
        thumb.src = imgSrc;
        thumb.alt = titleText;
        thumb.loading = 'lazy';
        thumb.style.cssText = 'width: 35px; height: 50px; object-fit: cover; border-radius: 4px;';
        item.appendChild(thumb);
      }

      const info = document.createElement('div');
      info.style.cssText = 'flex: 1; text-align: left;';

      const titleDiv = document.createElement('div');
      titleDiv.textContent = titleText;
      titleDiv.style.cssText = 'color: #fff; font-size: 13px; font-weight: 500;';

      const subtitle = document.createElement('span');
      subtitle.textContent = 'Watch / Read Now';
      subtitle.style.cssText = 'color: #38bdf8; font-size: 11px;';

      info.append(titleDiv, subtitle);
      item.appendChild(info);

      item.addEventListener('click', () => {
        if (btn) {
          btn.click();
        } else if (link && isSafeHttpUrl(link.href)) {
          window.open(link.href, '_blank', 'noopener,noreferrer');
        }
        hideDropdown();
      });

      fragment.appendChild(item);
    });

    if (matchesFound === 0) {
      const empty = document.createElement('div');
      empty.style.cssText = 'padding: 12px; text-align: center; color: #94a3b8; font-size: 13px;';
      empty.append('❌ No results found for "');
      const bold = document.createElement('b');
      bold.textContent = rawValue.trim();
      empty.append(bold, '"');
      fragment.appendChild(empty);
    }

    dropdown.replaceChildren(fragment);
    setVisible(dropdown, true, 'block');
  }, 150);

  input.addEventListener('input', () => {
    if (clearBtn) {
      clearBtn.style.display = input.value.length > 0 ? 'block' : 'none';
    }
    runSearch();
  });

  if (triggerBtn && container) {
    triggerBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      container.classList.add('active');
      triggerBtn.style.display = 'none';
      input.focus();
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      input.value = '';
      clearBtn.style.display = 'none';
      hideDropdown();
      input.focus();
    });
  }

  document.addEventListener('click', (e) => {
    const insideSearch = container?.contains(e.target) || input.contains(e.target);
    const insideDropdown = dropdown.contains(e.target);

    if (!insideSearch && !insideDropdown) {
      hideDropdown();
      if (container && triggerBtn) {
        container.classList.remove('active');
        triggerBtn.style.display = 'block';
      }
    }
  });
}

initSearch();

// ==========================================
// 4. Books Modal Open / Close (Defined Once)
// ==========================================
window.openBooksModal = function () {
  const modal = document.getElementById('booksModal');
  if (!modal) return;
  setVisible(modal, true, 'block');
  document.body.style.overflow = 'hidden';
};

window.closeBooksModal = function () {
  const modal = document.getElementById('booksModal');
  if (!modal) return;
  setVisible(modal, false);
  document.body.style.overflow = '';
};

document.addEventListener('click', (e) => {
  if (e.target.closest('#openBooksBtn')) {
    window.openBooksModal();
  }
});

// ==========================================
// 5. Bottom Navigation (6 Tabs) & History
// ==========================================
function detachCommentsListener() {
  if (typeof unsubscribeComments === 'function') {
    unsubscribeComments();
    unsubscribeComments = null;
  }
}

window.switchTab = function (tabName, pushToHistory = true) {
  const tabs = ['home', 'movies', 'books', 'games', 'shopping', 'community'];
  const buttons = document.querySelectorAll('#bottomNav .nav-tab-btn');

  buttons.forEach((btn, index) => {
    const btnTab = btn.dataset.arg || tabs[index];
    btn.classList.toggle('active', btnTab === tabName);
  });

  const heroSection = document.querySelector('.hero-section');
  const moviesSection = document.getElementById('movies-container')?.closest('.section');
  const booksSection = document.getElementById('books-container')?.closest('.section');
  const gamesSection = document.getElementById('games-section');
  const shoppingSection = document.getElementById('shopping-section');
  const communitySection = document.getElementById('community-section');
  const topBackBtn = document.getElementById('topBackBtn');

  if (tabName !== 'community') {
    detachCommentsListener();
  }

  if (tabName === 'home') {
    setVisible(heroSection, true, 'flex');
    setVisible(moviesSection, true, 'block');
    setVisible(booksSection, true, 'block');
    setVisible(gamesSection, true, 'block');
    setVisible(shoppingSection, false);
    setVisible(communitySection, false);
    setVisible(topBackBtn, false);
  } else {
    setVisible(heroSection, false);
    setVisible(moviesSection, tabName === 'movies', 'block');
    setVisible(booksSection, tabName === 'books', 'block');
    setVisible(gamesSection, tabName === 'games', 'block');
    setVisible(shoppingSection, tabName === 'shopping', 'block');
    setVisible(communitySection, tabName === 'community', 'block');
    setVisible(topBackBtn, true, 'inline-block');

    if (tabName === 'community') {
      window.loadLiveComments();
    }
  }

  if (pushToHistory) {
    history.pushState({ activeTab: tabName }, '', `#${tabName}`);
  }

  window.scrollTo({ top: 0, behavior: 'instant' });
};

window.addEventListener('popstate', (e) => {
  const targetTab = e.state?.activeTab || 'home';
  window.switchTab(targetTab, false);
});

// ==========================================
// 6. Community Comments (XSS-Safe + Leak-Free Firestore)
// ==========================================
function renderCommentCard(data) {
  const card = document.createElement('div');
  card.style.cssText = `
    background: #0f172a; border: 1px solid #1e293b; border-radius: 8px;
    padding: 12px; box-shadow: 0 2px 8px rgba(0,0,0,0.2);
  `;

  const header = document.createElement('div');
  header.style.cssText = 'display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; gap: 8px;';

  const nameSpan = document.createElement('span');
  nameSpan.textContent = String(data.name || 'Anonymous').slice(0, 60);
  nameSpan.style.cssText = 'font-weight: 600; color: #38bdf8; font-size: 14px;';

  const timeSpan = document.createElement('span');
  timeSpan.textContent = String(data.time || '').slice(0, 40);
  timeSpan.style.cssText = 'color: #64748b; font-size: 11px;';

  const bodyP = document.createElement('p');
  bodyP.textContent = String(data.text || '').slice(0, 1000);
  bodyP.style.cssText = 'color: #e2e8f0; font-size: 13px; line-height: 1.4; margin: 0; word-break: break-word; white-space: pre-wrap;';

  header.append(nameSpan, timeSpan);
  card.append(header, bodyP);
  return card;
}

function renderStatusMessage(container, text, color = '#64748b') {
  const p = document.createElement('p');
  p.textContent = text;
  p.style.cssText = `color: ${color}; font-size: 13px; text-align: center;`;
  container.replaceChildren(p);
}

window.loadLiveComments = function () {
  const container = document.getElementById('commentsList');
  if (!container) return;

  const db = getDb();
  if (!db) {
    renderStatusMessage(container, 'डेटाबेस से कनेक्शन नहीं हो पाया। कृपया नेटवर्क जाँचें।', '#ef4444');
    return;
  }

  // पुराना लिसनर पहले बंद करें ताकि डुप्लीकेट रीड न हों
  detachCommentsListener();
  renderStatusMessage(container, 'कमेंट्स लोड हो रहे हैं...');

  unsubscribeComments = db
    .collection('community_comments')
    .orderBy('timestamp', 'desc')
    .limit(50)
    .onSnapshot(
      (snapshot) => {
        if (snapshot.empty) {
          renderStatusMessage(container, 'अभी कोई कमेंट नहीं है। पहले व्यक्ति बनें जो अपनी राय लिखे!');
          return;
        }

        const fragment = document.createDocumentFragment();
        snapshot.forEach((doc) => {
          fragment.appendChild(renderCommentCard(doc.data() || {}));
        });
        container.replaceChildren(fragment);
      },
      (error) => {
        console.error('[Firestore] Comments error:', error);
        renderStatusMessage(container, 'कमेंट्स लोड करने में समस्या आई।', '#ef4444');
      }
    );
};

window.postNewComment = async function () {
  const nameInput = document.getElementById('commenterName');
  const textInput = document.getElementById('commentText');
  const postBtn = document.getElementById('postCommentBtn');

  const name = nameInput?.value.trim() || '';
  const text = textInput?.value.trim() || '';

  if (!name || !text) {
    showFeedback('कृपया अपना नाम और संदेश दोनों लिखें!');
    return;
  }

  if (name.length > 60 || text.length > 1000) {
    showFeedback('नाम 60 अक्षरों और संदेश 1000 अक्षरों से छोटा होना चाहिए।');
    return;
  }

  const nowMs = Date.now();
  if (nowMs - lastCommentPostedAt < COMMENT_COOLDOWN_MS) {
    const waitSec = Math.ceil((COMMENT_COOLDOWN_MS - (nowMs - lastCommentPostedAt)) / 1000);
    showFeedback(`कृपया अगला कमेंट करने से पहले ${waitSec} सेकंड प्रतीक्षा करें।`);
    return;
  }

  const db = getDb();
  if (!db) {
    showFeedback('नेटवर्क या डेटाबेस उपलब्ध नहीं है। कृपया दोबारा प्रयास करें।');
    return;
  }

  if (postBtn) {
    postBtn.disabled = true;
    postBtn.textContent = 'पोस्ट हो रहा है...';
  }

  const now = new Date();
  const timeString =
    now.toLocaleDateString('hi-IN', { day: 'numeric', month: 'short' }) +
    ', ' +
    now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  try {
    await db.collection('community_comments').add({
      name,
      text,
      time: timeString,
      timestamp: window.firebase.firestore.FieldValue.serverTimestamp()
    });
    lastCommentPostedAt = Date.now();
    if (textInput) textInput.value = '';
    showFeedback('आपका कमेंट पोस्ट हो गया!');
  } catch (error) {
    console.error('[Firestore] Save failed:', error);
    showFeedback('कमेंट पोस्ट नहीं हो सका, कृपया दोबारा प्रयास करें।');
  } finally {
    if (postBtn) {
      postBtn.disabled = false;
      postBtn.textContent = '✍️ Post Comment';
    }
  }
};
