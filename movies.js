(() => {
  "use strict";

  const MOVIES_API_URL =
    "https://opensheet.elk.sh/1ygQNR0MZ5mpqvBYeNjXNFu4NPMIbZS330GLDTXgm3D4/movies";

  const CACHE_KEY = "vajra_movies_cache_v1";
  const CACHE_TTL_MS = 30 * 60 * 1000; // 30 मिनट तक फ्रेश कैश
  const FETCH_TIMEOUT_MS = 6000; // 6 सेकंड टाइमआउट

  let allMoviesData = [];
  let activeMovieCategory = "All";
  let isCinemaMode = false;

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

  function setVisible(el, visible, displayMode = "block") {
    if (!el) return;
    if (visible) {
      el.classList.remove("is-hidden");
      el.style.display = displayMode;
    } else {
      el.classList.add("is-hidden");
      el.style.display = "none";
    }
  }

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

  function normalizeMovies(rawList) {
    if (!Array.isArray(rawList)) return [];
    return rawList
      .filter((item) => item && typeof item === "object")
      .map((m) => ({
        title: String(m.title || "Untitled").trim(),
        poster: isSafeHttpUrl(m.poster) ? m.poster.trim() : "",
        video_url: isSafeHttpUrl(m.video_url) ? m.video_url.trim() : "",
        category: String(m.category || "").trim(),
        badge: String(m.badge || "4K UHD").trim().slice(0, 16)
      }))
      .filter((m) => m.title.length > 0);
  }

  // सभी YouTube URL फॉर्मेट (watch, youtu.be, shorts, live, embed) को सुरक्षित रूप से बदलें
  function toEmbedUrl(rawUrl) {
    if (!isSafeHttpUrl(rawUrl)) return "";
    try {
      const parsed = new URL(rawUrl.trim());
      const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
      let videoId = "";

      if (host === "youtu.be") {
        videoId = parsed.pathname.slice(1).split("/")[0];
      } else if (
        host === "youtube.com" ||
        host === "m.youtube.com" ||
        host === "youtube-nocookie.com"
      ) {
        if (parsed.pathname === "/watch") {
          videoId = parsed.searchParams.get("v") || "";
        } else if (
          parsed.pathname.startsWith("/shorts/") ||
          parsed.pathname.startsWith("/live/") ||
          parsed.pathname.startsWith("/embed/")
        ) {
          videoId = parsed.pathname.split("/")[2] || "";
        }
      }

      if (videoId && /^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
        return `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0`;
      }

      return parsed.href;
    } catch {
      return "";
    }
  }

  // ==========================================
  // Data Fetching (Stale-While-Revalidate + Offline Fallback)
  // ==========================================
  async function fetchMovies({ forceRefresh = false } = {}) {
    const container = document.getElementById("movies-container");
    if (!container) return;

    const cached = safeStorage.getJSON(CACHE_KEY, null);
    const hasCachedData = cached && Array.isArray(cached.data) && cached.data.length > 0;

    // 1. पहले कैश से तुरंत दिखा दें ताकि स्क्रीन खाली न रहे
    if (hasCachedData) {
      allMoviesData = normalizeMovies(cached.data);
      createCategoryFilterBar(container);
      renderMovies(activeMovieCategory);

      // अगर कैश अभी 30 मिनट से नया है तो नेटवर्क कॉल बचाएँ
      if (
        !forceRefresh &&
        typeof cached.fetchedAt === "number" &&
        Date.now() - cached.fetchedAt < CACHE_TTL_MS
      ) {
        return;
      }
    } else {
      renderContainerMessage(container, "मूवीज़ लोड हो रही हैं...");
    }

    // 2. बैकग्राउंड में ताज़ा डेटा लाएँ
    try {
      const response = await fetchWithTimeout(MOVIES_API_URL, FETCH_TIMEOUT_MS);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const raw = await response.json();
      const normalized = normalizeMovies(raw);

      if (normalized.length === 0) {
        throw new Error("Empty or invalid movies payload");
      }

      allMoviesData = normalized;
      safeStorage.setJSON(CACHE_KEY, {
        data: normalized,
        fetchedAt: Date.now()
      });

      createCategoryFilterBar(container);
      renderMovies(activeMovieCategory);
    } catch (error) {
      console.error("[Movies] Fetch failed:", error);
      if (!hasCachedData) {
        renderErrorWithRetry(container);
      }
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
    msg.textContent = "मूवीज़ लोड नहीं हो सकीं। कृपया नेटवर्क जाँचें।";
    msg.style.cssText = "margin: 0 0 10px 0; font-size: 14px;";

    const retryBtn = document.createElement("button");
    retryBtn.type = "button";
    retryBtn.textContent = "↻ दोबारा कोशिश करें";
    retryBtn.style.cssText = `
      background: #e50914; color: #fff; border: none; padding: 8px 16px;
      border-radius: 6px; font-size: 13px; font-weight: 600; cursor: pointer;
    `;
    retryBtn.addEventListener("click", () => fetchMovies({ forceRefresh: true }));

    wrap.append(msg, retryBtn);
    container.replaceChildren(wrap);
  }

  // ==========================================
  // Category Filter Bar
  // ==========================================
  function getFilterBtnStyle(isActive) {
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

  function createCategoryFilterBar(container) {
    const existingBar = document.getElementById("movieFilterBar");
    if (existingBar) existingBar.remove();

    const sheetCats = allMoviesData.map((m) => m.category).filter(Boolean);
    const categories = ["All", ...new Set(sheetCats)];

    if (!categories.includes(activeMovieCategory)) {
      activeMovieCategory = "All";
    }

    const filterBar = document.createElement("div");
    filterBar.id = "movieFilterBar";
    filterBar.setAttribute("role", "tablist");
    filterBar.setAttribute("aria-label", "Movie categories");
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
      btn.setAttribute("aria-pressed", String(cat === activeMovieCategory));
      btn.style.cssText = getFilterBtnStyle(cat === activeMovieCategory);

      btn.addEventListener("click", () => {
        activeMovieCategory = cat;
        filterBar.querySelectorAll("button").forEach((b) => {
          const active = b.dataset.cat === cat;
          b.style.cssText = getFilterBtnStyle(active);
          b.setAttribute("aria-pressed", String(active));
        });
        renderMovies(cat);
      });

      filterBar.appendChild(btn);
    });

    if (container.parentNode) {
      container.parentNode.insertBefore(filterBar, container);
    }
  }

  // ==========================================
  // Safe Card Builder (Zero innerHTML / Zero inline onclick)
  // ==========================================
  function createMovieCard(movie, isGridMode = false) {
    const card = document.createElement("div");
    card.className = "movie-card";
    card.style.cssText = isGridMode
      ? "display: flex; flex-direction: column; align-items: center; text-align: center;"
      : "min-width: 150px; margin: 10px; text-align: center; color: #fff; display: inline-block; vertical-align: top;";

    const posterWrap = document.createElement("div");
    posterWrap.style.cssText = isGridMode
      ? "position: relative; width: 100%; aspect-ratio: 2 / 3; border-radius: 8px; overflow: hidden; background: #1a1c23;"
      : "position: relative; display: inline-block; width: 100px; height: 150px; border-radius: 8px; overflow: hidden; background: #1a1c23;";

    const badge = document.createElement("span");
    badge.textContent = movie.badge || "4K UHD";
    badge.style.cssText = `
      position: absolute; top: 6px; right: 6px; background: #e50914; color: #fff;
      font-size: 10px; font-weight: bold; padding: 2px 5px; border-radius: 3px; z-index: 2;
    `;

    const img = document.createElement("img");
    img.alt = movie.title;
    img.loading = "lazy";
    img.decoding = "async";
    img.style.cssText = "width: 100%; height: 100%; object-fit: cover; display: block;";
    if (movie.poster) {
      img.src = movie.poster;
      img.addEventListener("error", () => {
        img.style.display = "none";
      });
    } else {
      img.style.display = "none";
    }

    posterWrap.append(badge, img);

    const titleEl = document.createElement("h3");
    titleEl.className = "movie-title";
    titleEl.textContent = movie.title;
    titleEl.title = movie.title;
    titleEl.style.cssText = isGridMode
      ? "color: #fff; font-size: 13px; font-weight: 600; margin: 8px 0 6px 0; width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;"
      : "margin: 8px auto; font-size: 14px; max-width: 130px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;";

    const watchBtn = document.createElement("button");
    watchBtn.type = "button";
    watchBtn.className = "watch-now-btn";
    watchBtn.textContent = "Watch Now";
    watchBtn.style.cssText = isGridMode
      ? "cursor: pointer; width: 100%; max-width: 130px; font-size: 11px; padding: 6px 10px;"
      : "cursor: pointer;";
    watchBtn.addEventListener("click", () => window.openPlayer(movie.video_url));

    card.append(posterWrap, titleEl, watchBtn);
    return card;
  }

  function createViewAllCard(onOpen) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.id = "openMoviesModalBtn";
    btn.setAttribute("aria-label", "View all movies");
    btn.style.cssText = `
      min-width: 140px; height: 210px; margin: 10px; display: inline-flex;
      flex-direction: column; align-items: center; justify-content: center;
      cursor: pointer; border: 1.5px dashed #e50914; border-radius: 10px;
      background: rgba(229, 9, 20, 0.03); vertical-align: top; color: #fff;
    `;

    const circle = document.createElement("div");
    circle.textContent = "➔";
    circle.setAttribute("aria-hidden", "true");
    circle.style.cssText = `
      width: 48px; height: 48px; background: #e50914; border-radius: 50%;
      display: flex; align-items: center; justify-content: center; color: #fff;
      font-size: 22px; margin-bottom: 12px; box-shadow: 0 4px 10px rgba(229, 9, 20, 0.4);
    `;

    const label = document.createElement("span");
    label.textContent = "VIEW ALL";
    label.style.cssText = `
      background: #e50914; color: #fff; font-size: 11px; font-weight: bold;
      padding: 4px 10px; border-radius: 4px; letter-spacing: 0.5px;
    `;

    btn.append(circle, label);
    btn.addEventListener("click", onOpen);
    return btn;
  }

  // ==========================================
  // Render Carousel & All Movies Modal
  // ==========================================
  function renderMovies(selectedCategory) {
    const container = document.getElementById("movies-container");
    if (!container) return;

    const filteredMovies =
      selectedCategory === "All"
        ? allMoviesData
        : allMoviesData.filter(
            (m) => m.category.toLowerCase() === selectedCategory.toLowerCase()
          );

    if (filteredMovies.length === 0) {
      renderContainerMessage(container, "इस कैटेगरी में अभी कोई मूवी नहीं है।");
      removeAllMoviesModal();
      return;
    }

    const fragment = document.createDocumentFragment();
    filteredMovies.slice(0, 4).forEach((movie) => {
      fragment.appendChild(createMovieCard(movie, false));
    });

    if (filteredMovies.length > 4) {
      fragment.appendChild(createViewAllCard(() => openAllMoviesModal()));
    }

    container.replaceChildren(fragment);
    buildAllMoviesModal(selectedCategory, filteredMovies);
  }

  function removeAllMoviesModal() {
    const existing = document.getElementById("allMoviesModal");
    if (existing) existing.remove();
  }
  function buildAllMoviesModal(selectedCategory, filteredMovies) {
    removeAllMoviesModal();

    const modal = document.createElement("div");
    modal.id = "allMoviesModal";
    modal.className = "is-hidden";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-label", "All Movies and Shows");
    modal.style.cssText = `
      display: none; position: fixed; inset: 0; width: 100%; height: 100%;
      background-color: #0b0c0f; z-index: 1050; overflow-y: auto;
      padding: 0; box-sizing: border-box;
    `;

    const header = document.createElement("div");
    header.style.cssText = `
      position: sticky; top: 0; z-index: 10;
      display: flex; justify-content: space-between; align-items: center;
      background-color: #0b0c0f; padding: 16px 14px;
      border-bottom: 1px solid #1f222a;
    `;

    const heading = document.createElement("h2");
    heading.textContent = `🎬 ${selectedCategory === "All" ? "All Movies & Shows" : selectedCategory}`;
    heading.style.cssText = "color: #fff; font-size: 20px; margin: 0; font-weight: 700;";

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.id = "closeMoviesModalBtn";
    closeBtn.textContent = "✕";
    closeBtn.setAttribute("aria-label", "Close all movies modal");
    closeBtn.style.cssText = `
      background: transparent; border: none; color: #fff; font-size: 28px;
      font-weight: 300; cursor: pointer; line-height: 1; padding: 4px 8px;
    `;
    closeBtn.addEventListener("click", () => window.closeMoviesModal());

    header.append(heading, closeBtn);

    const grid = document.createElement("div");
    grid.id = "all-movies-grid";
    grid.style.cssText =
      "display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px 12px; padding: 16px 14px 40px;";

    const gridFrag = document.createDocumentFragment();
    filteredMovies.forEach((movie) => {
      gridFrag.appendChild(createMovieCard(movie, true));
    });
    grid.appendChild(gridFrag);

    modal.append(header, grid);
    document.body.appendChild(modal);
  }

  function openAllMoviesModal() {
    const modal = document.getElementById("allMoviesModal");
    if (!modal) return;
    setVisible(modal, true, "block");
    document.body.style.overflow = "hidden";
  }

  window.closeMoviesModal = function () {
    const modal = document.getElementById("allMoviesModal");
    if (!modal) return;
    setVisible(modal, false);
    document.body.style.overflow = "";
  };

  // ==========================================
  // Video Player & Cinema Mode (Clean, Leak-Free)
  // ==========================================
  window.openPlayer = function (url) {
    const embedUrl = toEmbedUrl(url);
    const modal = document.getElementById("videoModal");
    const iframe = document.getElementById("modalIframe");

    if (!modal || !iframe) return;
    if (!embedUrl) {
      console.warn("[Player] Invalid video URL:", url);
      return;
    }

    iframe.src = embedUrl;
    modal.style.zIndex = "1150";
    setVisible(modal, true, "flex");
    document.body.style.overflow = "hidden";
  };

  window.toggleCinemaMode = function () {
    const modal = document.getElementById("videoModal");
    const btn = document.getElementById("cinemaModeBtn");
    if (!modal || !btn) return;

    isCinemaMode = !isCinemaMode;

    if (isCinemaMode) {
      modal.style.background = "#000000";
      btn.textContent = "💡 Lights On";
      btn.style.color = "#94a3b8";
      btn.style.borderColor = "#94a3b8";
    } else {
      modal.style.background = "rgba(0, 0, 0, 0.92)";
      btn.textContent = "💡 Lights Off";
      btn.style.color = "#fbbf24";
      btn.style.borderColor = "#fbbf24";
    }
  };

  window.closePlayer = function () {
    if (isCinemaMode) {
      window.toggleCinemaMode();
    }

    const modal = document.getElementById("videoModal");
    const iframe = document.getElementById("modalIframe");

    if (iframe) iframe.src = "about:blank";
    if (modal) setVisible(modal, false);

    // अगर पीछे All Movies मोडल खुला है तो स्क्रॉल लॉक बनाए रखें
    const allMoviesModal = document.getElementById("allMoviesModal");
    const moviesModalOpen =
      allMoviesModal &&
      !allMoviesModal.classList.contains("is-hidden") &&
      allMoviesModal.style.display !== "none";

    if (!moviesModalOpen) {
      document.body.style.overflow = "";
    }
  };

  window.fetchMovies = fetchMovies;

  // Escape बटन से खुला हुआ मोडल बंद हो
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    const videoModal = document.getElementById("videoModal");
    const isVideoOpen =
      videoModal && !videoModal.classList.contains("is-hidden") && videoModal.style.display !== "none";
    if (isVideoOpen) {
      window.closePlayer();
      return;
    }
    const moviesModal = document.getElementById("allMoviesModal");
    const isMoviesOpen =
      moviesModal && !moviesModal.classList.contains("is-hidden") && moviesModal.style.display !== "none";
    if (isMoviesOpen) {
      window.closeMoviesModal();
    }
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => fetchMovies());
  } else {
    fetchMovies();
  }
})();
