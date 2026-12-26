const SHEET_ID = "1KsW_umfHcm31DtoFuTcy5Z5t8Plq-0WhrlqY65cmcyo";
const BOOKS_API_URL = `https://opensheet.elk.sh/${SHEET_ID}/Books`;

const CACHE_KEY = "vajra_books_cache_v1";
const CACHE_TTL_MS = 30 * 60 * 1000; // 30 मिनट का स्मार्ट कैश
const FETCH_TIMEOUT_MS = 6000; // 6 सेकंड टाइमआउट

let allBooksData = [];
let activeBookCategory = "All";

// ==========================================
// Safe Helpers
// ==========================================
const safeStorage = {
  getJSON(key, fallback = null) {
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  },
  setJSON(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Private mode या storage full होने पर गैर-घातक
    }
  }
};

function isSafeHttpUrl(rawUrl) {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) return false;
  try {
    const parsed = new URL(rawUrl.trim(), window.location.origin);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

async function fetchWithTimeout(url, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function normalizeBooks(rawList) {
  if (!Array.isArray(rawList)) return [];
  return rawList
    .filter((item) => item && typeof item === "object")
    .map((b) => ({
      title: String(b.title || "").trim(),
      cover: isSafeHttpUrl(b.cover) ? b.cover.trim() : "",
      read_url: isSafeHttpUrl(b.read_url) ? b.read_url.trim() : "",
      category: String(b.category || "").trim(),
      badge: String(b.badge || "PDF").trim().slice(0, 14)
    }))
    .filter((b) => b.title.length > 0);
}

// ==========================================
// Main Export: Load Books (Cached + Timeout + Retry)
// ==========================================
export async function loadBooks({ forceRefresh = false } = {}) {
  const container = document.getElementById("books-container");
  if (!container) return [];

  const cached = safeStorage.getJSON(CACHE_KEY, null);
  const hasCachedData = cached && Array.isArray(cached.data) && cached.data.length > 0;

  // 1. पहले कैश से तुरंत दिखा दें ताकि स्क्रीन खाली न रहे
  if (hasCachedData) {
    allBooksData = normalizeBooks(cached.data);
    createBookFilterBar(container);
    renderBooks(activeBookCategory);

    if (
      !forceRefresh &&
      typeof cached.fetchedAt === "number" &&
      Date.now() - cached.fetchedAt < CACHE_TTL_MS
    ) {
      return allBooksData;
    }
  } else {
    renderContainerMessage(container, "किताबें लोड हो रही हैं...");
  }

  // 2. नेटवर्क से ताज़ा डेटा लाएँ
  try {
    const response = await fetchWithTimeout(BOOKS_API_URL, FETCH_TIMEOUT_MS);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const raw = await response.json();
    const normalized = normalizeBooks(raw);

    if (normalized.length === 0) {
      throw new Error("Empty or invalid books payload");
    }

    allBooksData = normalized;
    safeStorage.setJSON(CACHE_KEY, {
      data: normalized,
      fetchedAt: Date.now()
    });

    createBookFilterBar(container);
    renderBooks(activeBookCategory);
    return allBooksData;
  } catch (error) {
    console.error("[Books] Fetch failed:", error);
    if (!hasCachedData) {
      renderErrorWithRetry(container);
    }
    return allBooksData;
  }
}

function renderContainerMessage(container, text) {
  const p = document.createElement("p");
  p.textContent = text;
  p.style.cssText = "color: #94a3b8; padding: 20px; font-size: 14px;";
  container.replaceChildren(p);
}

function renderErrorWithRetry(container) {
  const wrap = document.createElement("div");
  wrap.style.cssText = "padding: 20px; text-align: center; color: #94a3b8; width: 100%;";

  const msg = document.createElement("p");
  msg.textContent = "किताबें लोड नहीं हो सकीं। कृपया नेटवर्क जाँचें।";
  msg.style.cssText = "margin: 0 0 10px 0; font-size: 14px;";

  const retryBtn = document.createElement("button");
  retryBtn.type = "button";
  retryBtn.textContent = "↻ दोबारा कोशिश करें";
  retryBtn.style.cssText = `
    background: #e50914; color: #fff; border: none; padding: 8px 16px;
    border-radius: 6px; font-size: 13px; font-weight: 600; cursor: pointer;
  `;
  retryBtn.addEventListener("click", () => loadBooks({ forceRefresh: true }));

  wrap.append(msg, retryBtn);
  container.replaceChildren(wrap);
}

// ==========================================
// Category Filter Bar (Netflix Style Pills)
// ==========================================
function getBookFilterBtnStyle(isActive) {
  return `
    flex-shrink: 0;
    padding: 6px 14px;
    border-radius: 20px;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    border: 1px solid ${isActive ? "#e50914" : "#334155"};
    background: ${isActive ? "#e50914" : "#1e293b"};
    color: #ffffff;
    transition: background-color 0.2s ease, border-color 0.2s ease;
  `;
}

function createBookFilterBar(container) {
  const existingBar = document.getElementById("bookFilterBar");
  if (existingBar) existingBar.remove();

  const sheetCats = allBooksData.map((b) => b.category).filter(Boolean);
  const categories = ["All", ...new Set(sheetCats)];

  if (!categories.includes(activeBookCategory)) {
    activeBookCategory = "All";
  }

  const filterBar = document.createElement("div");
  filterBar.id = "bookFilterBar";
  filterBar.setAttribute("role", "tablist");
  filterBar.setAttribute("aria-label", "Book categories");
  filterBar.style.cssText = `
    display: flex;
    gap: 8px;
    overflow-x: auto;
    padding: 8px 15px 12px 15px;
    scrollbar-width: none;
    -webkit-overflow-scrolling: touch;
  `;

  categories.forEach((cat) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = cat;
    btn.dataset.cat = cat;
    btn.setAttribute("aria-pressed", String(cat === activeBookCategory));
    btn.style.cssText = getBookFilterBtnStyle(cat === activeBookCategory);

    btn.addEventListener("click", () => {
      activeBookCategory = cat;
      filterBar.querySelectorAll("button").forEach((b) => {
        const active = b.dataset.cat === cat;
        b.style.cssText = getBookFilterBtnStyle(active);
        b.setAttribute("aria-pressed", String(active));
      });
      renderBooks(cat);
    });

    filterBar.appendChild(btn);
  });

  if (container.parentNode) {
    container.parentNode.insertBefore(filterBar, container);
  }
}

// ==========================================
// Safe Book Card Builder (Zero innerHTML)
// ==========================================
function createBookCard(book) {
  const card = document.createElement("div");
  card.className = "book-card";
  card.style.cssText = "min-width: 150px; margin: 10px; text-align: center; color: #fff;";

  const coverWrap = document.createElement("div");
  coverWrap.style.cssText = `
    position: relative; display: inline-block; width: 100px; height: 150px;
    border-radius: 6px; overflow: hidden; background: #1a1c23;
  `;

  const badge = document.createElement("span");
  badge.textContent = book.badge || "PDF";
  badge.style.cssText = `
    position: absolute; top: 6px; right: 6px; background: #e50914; color: #fff;
    font-size: 10px; font-weight: bold; padding: 2px 6px; border-radius: 4px; z-index: 2;
  `;

  const img = document.createElement("img");
  img.alt = book.title;
  img.loading = "lazy";
  img.decoding = "async";
  img.style.cssText = "width: 100%; height: 100%; object-fit: cover; display: block;";
  if (book.cover) {
    img.src = book.cover;
    img.addEventListener("error", () => {
      img.style.display = "none";
    });
  } else {
    img.style.display = "none";
  }

  coverWrap.append(badge, img);

  const titleEl = document.createElement("h4");
  titleEl.className = "book-title";
  titleEl.textContent = book.title;
  titleEl.title = book.title;
  titleEl.style.cssText = `
    margin: 8px auto; font-size: 14px; max-width: 140px;
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  `;

  card.append(coverWrap, titleEl);

  if (book.read_url) {
    const actions = document.createElement("div");
    actions.style.cssText = "display: flex; justify-content: center; gap: 6px; flex-wrap: wrap;";

    const readLink = document.createElement("a");
    readLink.href = `https://docs.google.com/viewer?url=${encodeURIComponent(book.read_url)}`;
    readLink.target = "_blank";
    readLink.rel = "noopener noreferrer";
    readLink.className = "watch-now-btn";
    readLink.textContent = "📖 Read Online";
    readLink.style.cssText = "text-decoration: none; display: inline-block;";

    const downloadLink = document.createElement("a");
    downloadLink.href = book.read_url;
    downloadLink.setAttribute("download", "");
    downloadLink.rel = "noopener noreferrer";
    downloadLink.className = "watch-now-btn";
    downloadLink.textContent = "📥 Download";
    downloadLink.style.cssText = "text-decoration: none; display: inline-block;";

    actions.append(readLink, downloadLink);
    card.appendChild(actions);
  } else {
    const unavailable = document.createElement("span");
    unavailable.textContent = "लिंक उपलब्ध नहीं";
    unavailable.style.cssText = "color: #64748b; font-size: 11px;";
    card.appendChild(unavailable);
  }

  return card;
}

function createViewAllBooksButton() {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.id = "openBooksBtn";
  btn.setAttribute("aria-label", "View all books");
  btn.style.cssText = `
    min-width: 120px; height: 200px; margin: 10px; border: 2px dashed #e50914;
    border-radius: 8px; display: flex; flex-direction: column; align-items: center;
    justify-content: center; cursor: pointer; background: #121620; color: #fff;
    flex-shrink: 0;
  `;

  const circle = document.createElement("div");
  circle.textContent = "➔";
  circle.setAttribute("aria-hidden", "true");
  circle.style.cssText = `
    background: #e50914; width: 40px; height: 40px; border-radius: 50%;
    display: flex; align-items: center; justify-content: center; font-size: 20px;
    margin-bottom: 8px;
  `;

  const label = document.createElement("span");
  label.textContent = "View All";
  label.style.cssText = "font-weight: bold; font-size: 14px;";

  btn.append(circle, label);
  return btn;
}

// ==========================================
// Render Carousel & Full Books Grid (Single Reflow)
// ==========================================
function renderBooks(selectedCategory) {
  const container = document.getElementById("books-container");
  const grid = document.getElementById("all-books-grid");
  if (!container) return;

  const filteredBooks =
    selectedCategory === "All"
      ? allBooksData
      : allBooksData.filter(
          (b) => b.category.toLowerCase() === selectedCategory.toLowerCase()
        );

  if (filteredBooks.length === 0) {
    renderContainerMessage(container, "इस कैटेगरी में अभी कोई किताब नहीं है।");
    if (grid) grid.replaceChildren();
    return;
  }

  const carouselFrag = document.createDocumentFragment();
  filteredBooks.slice(0, 4).forEach((book) => {
    carouselFrag.appendChild(createBookCard(book));
  });

  if (filteredBooks.length > 4) {
    carouselFrag.appendChild(createViewAllBooksButton());
  }

  container.replaceChildren(carouselFrag);

  if (grid) {
    const gridFrag = document.createDocumentFragment();
    filteredBooks.forEach((book) => {
      gridFrag.appendChild(createBookCard(book));
    });
    grid.replaceChildren(gridFrag);
  }
}
