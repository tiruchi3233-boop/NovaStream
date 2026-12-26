const STORAGE_KEYS = Object.freeze({
  SEEN_QUOTES: "vajra_seen_quote_keys_v2",
  QUOTE_CACHE: "vajra_quote_cache_v1",
  API_COOLDOWN_UNTIL: "vajra_quote_api_cooldown_until"
});

const QUOTE_CONFIG = Object.freeze({
  REMOTE_URL: "https://dummyjson.com/quotes/random",
  LOCAL_URL: "hindi_quotes.json",
  TIMEOUT_MS: 3000,
  CACHE_TTL_MS: 30 * 60 * 1000, // 30 मिनट का कैश
  DEFAULT_COOLDOWN_MS: 15 * 60 * 1000 // 429/5xx पर 15 मिनट कूलडाउन
});

const MASTER_QUOTE_POOL = Object.freeze([
  { text: "डर केवल वहीं तक रहता है जब तक आप सच्चाई का सामना नहीं करते।", author: "Franz Kafka" },
  { text: "उठो, जागो और तब तक मत रुको जब तक लक्ष्य की प्राप्ति न हो जाए।", author: "स्वामी विवेकानंद" },
  { text: "ज्ञान में किया गया निवेश सबसे अधिक ब्याज देता है।", author: "Benjamin Franklin" },
  { text: "सफलता पहले से की गई तैयारी पर निर्भर करती है।", author: "कन्फ्यूशियस" },
  { text: "जीवन साइकिल चलाने जैसा है, संतुलन बनाए रखने के लिए आगे बढ़ते रहना पड़ता है।", author: "Albert Einstein" },
  { text: "कठिन समय में समझदार व्यक्ति रास्ता खोजता है और कायर बहाना।", author: "चाणक्य" },
  { text: "महान कार्य करने का एकमात्र तरीका अपने काम से प्यार करना है।", author: "Steve Jobs" },
  { text: "अगर आप सूर्य की तरह चमकना चाहते हैं, तो पहले सूर्य की तरह तपना सीखें।", author: "डॉ. एपीजे अब्दुल कलाम" },
  { text: "मन के हारे हार है, मन के जीते जीत।", author: "कबीरदास" },
  { text: "समय और लहरें किसी का इंतज़ार नहीं करतीं।", author: "अज्ञात" }
]);

// Safe Storage Adapter (Private Mode / Storage Full में क्रैश न हो)
const safeStorage = {
  getJSON(key, fallback) {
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
      // स्टोरेज उपलब्ध न होने पर गैर-घातक
    }
  }
};

// Non-blocking Toast Message
let toastTimer = null;
function showToast(message, durationMs = 4000) {
  const el = document.getElementById("appToast");
  if (!el) return;
  el.textContent = message;
  el.classList.remove("is-hidden");
  el.style.display = "block";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.add("is-hidden");
    el.style.display = "none";
  }, durationMs);
}

// Global Error Boundary
function installErrorBoundary() {
  window.addEventListener("error", (event) => {
    console.error("[GlobalError]", event.message, event.filename, event.lineno);
  });
  window.addEventListener("unhandledrejection", (event) => {
    console.error("[UnhandledRejection]", event.reason);
  });
}

// सुरक्षित Firebase Analytics इनिशियलाइज़ेशन
function initAnalyticsSafely() {
  try {
    if (window.firebase && typeof window.firebase.analytics === "function") {
      window.firebase.analytics();
    }
  } catch (err) {
    console.warn("[Analytics] Skipped:", err);
  }
}

// Service Worker Registration
function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  window.addEventListener("load", async () => {
    try {
      await navigator.serviceWorker.register("sw.js");
    } catch (err) {
      console.warn("[SW] Registration failed:", err);
    }
  });
}

// Safe Action Router (inline onclick की जगह data-action)
function installActionDelegation() {
  document.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-action]");
    if (!trigger) return;

    const actionName = trigger.dataset.action;
    const arg = trigger.dataset.arg;
    const handler = window[actionName];

    if (typeof handler !== "function") {
      console.error(`[ActionRouter] Missing handler: window.${actionName}`);
      showToast("यह फ़ीचर अभी लोड नहीं हुआ है। कृपया नेटवर्क जाँचें और दोबारा प्रयास करें।");
      return;
    }

    try {
      if (arg !== undefined) {
        handler(arg);
      } else {
        handler();
      }
    } catch (err) {
      console.error(`[ActionRouter] Handler "${actionName}" threw:`, err);
      showToast("कार्रवाई पूरी नहीं हो सकी। कृपया दोबारा प्रयास करें।");
    }
  });

  // Escape बटन दबाने पर खुला मोडल बंद हो
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    const closers = [
      { id: "pdf-modal", fn: "closePdfModal" },
      { id: "gameModal", fn: "closeGame" },
      { id: "videoModal", fn: "closePlayer" },
      { id: "booksModal", fn: "closeBooksModal" },
      { id: "legal-modal", fn: "closeLegalModal" }
    ];
    for (const { id, fn } of closers) {
      const modal = document.getElementById(id);
      const isVisible =
        modal &&
        !modal.classList.contains("is-hidden") &&
        modal.style.display !== "none";
      if (isVisible && typeof window[fn] === "function") {
        window[fn]();
        break;
      }
    }
  });
}

// Fixed PWA Install Manager (No !important bug, No alert())
function initPwaInstall() {
  const installBtn = document.getElementById("pwaInstallBtn");
  if (!installBtn) return;

  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true;

  if (isStandalone) {
    installBtn.classList.add("is-hidden");
    return;
  }

  let deferredPrompt = null;

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event;
    installBtn.classList.remove("is-hidden");
  });

  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    installBtn.classList.add("is-hidden");
    showToast("VajranovA सफलतापूर्वक इंस्टॉल हो गया है!");
  });

  installBtn.addEventListener("click", async () => {
    if (deferredPrompt) {
      try {
        deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        if (outcome === "accepted") {
          installBtn.classList.add("is-hidden");
        }
      } catch (err) {
        console.warn("[PWA] Install prompt failed:", err);
      } finally {
        deferredPrompt = null;
      }
      return;
    }

    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    const hint = isIOS
      ? "इंस्टॉल करने के लिए Share आइकन पर टैप करें और 'Add to Home Screen' चुनें।"
      : "इंस्टॉल करने के लिए ब्राउज़र मेन्यू (⋮) में 'Install app' या 'Add to Home screen' चुनें।";
    showToast(hint, 6000);
  });
}

// Fetch with AbortController Timeout
async function fetchWithTimeout(url, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function renderQuote(textEl, authorEl, quoteObj) {
  textEl.textContent = `“${quoteObj.text}”`;
  authorEl.textContent = `— ${quoteObj.author || "अज्ञात"}`;
}

function pickNonRepeatingQuote(pool) {
  const normalized = pool
    .map((item) => ({
      text: String(item?.text || item?.quote || "").trim(),
      author: String(item?.author || "अज्ञात").trim()
    }))
    .filter((item) => item.text.length > 0);

  if (normalized.length === 0) return MASTER_QUOTE_POOL[0];

  const keyOf = (item) => `${item.author}::${item.text.slice(0, 40)}`;
  const rawSeen = safeStorage.getJSON(STORAGE_KEYS.SEEN_QUOTES, []);
  let seenSet = new Set(Array.isArray(rawSeen) ? rawSeen : []);

  let unseen = normalized.filter((item) => !seenSet.has(keyOf(item)));
  if (unseen.length === 0) {
    seenSet = new Set();
    unseen = normalized;
  }

  const chosen = unseen[Math.floor(Math.random() * unseen.length)];
  seenSet.add(keyOf(chosen));
  safeStorage.setJSON(STORAGE_KEYS.SEEN_QUOTES, Array.from(seenSet).slice(-200));
  return chosen;
}

async function loadQuote() {
  const qText = document.getElementById("quoteText");
  const qAuthor = document.getElementById("quoteAuthor");
  if (!qText || !qAuthor) return;

  // 0. 30 मिनट का लोकल कैश
  const cached = safeStorage.getJSON(STORAGE_KEYS.QUOTE_CACHE, null);
  if (cached && cached.text && typeof cached.expiresAt === "number" && Date.now() < cached.expiresAt) {
    renderQuote(qText, qAuthor, cached);
    return;
  }

  // 1. ऑनलाइन API (429/5xx सर्किट ब्रेकर के साथ)
  const cooldownUntil = safeStorage.getJSON(STORAGE_KEYS.API_COOLDOWN_UNTIL, 0);
  if (Date.now() >= cooldownUntil) {
    try {
      const res = await fetchWithTimeout(QUOTE_CONFIG.REMOTE_URL, QUOTE_CONFIG.TIMEOUT_MS);
      if (res.status === 429 || res.status >= 500) {
        const retryAfterSec = Number(res.headers.get("Retry-After"));
        const backoffMs =
          Number.isFinite(retryAfterSec) && retryAfterSec > 0
            ? retryAfterSec * 1000
            : QUOTE_CONFIG.DEFAULT_COOLDOWN_MS;
        safeStorage.setJSON(STORAGE_KEYS.API_COOLDOWN_UNTIL, Date.now() + backoffMs);
      } else if (res.ok) {
        const data = await res.json();
        if (data && typeof data.quote === "string" && data.quote.trim()) {
          const quoteObj = { text: data.quote.trim(), author: data.author || "Unknown" };
          safeStorage.setJSON(STORAGE_KEYS.QUOTE_CACHE, {
            ...quoteObj,
            expiresAt: Date.now() + QUOTE_CONFIG.CACHE_TTL_MS
          });
          renderQuote(qText, qAuthor, quoteObj);
          return;
        }
      }
    } catch (err) {
      console.warn("[Quotes] Remote API unavailable or timed out:", err.name);
    }
  }

  // 2. लोकल hindi_quotes.json
  try {
    const res = await fetchWithTimeout(QUOTE_CONFIG.LOCAL_URL, QUOTE_CONFIG.TIMEOUT_MS);
    if (res.ok) {
      const list = await res.json();
      if (Array.isArray(list) && list.length > 0) {
        renderQuote(qText, qAuthor, pickNonRepeatingQuote(list));
        return;
      }
    }
  } catch (err) {
    console.warn("[Quotes] Local pool failed, using master pool:", err.name);
  }

  // 3. ऑफ़लाइन मास्टर पूल
  renderQuote(qText, qAuthor, pickNonRepeatingQuote(MASTER_QUOTE_POOL));
}

// Bootstrap
installErrorBoundary();
registerServiceWorker();
installActionDelegation();
initPwaInstall();

if (document.readyState === "loading") {
  window.addEventListener("DOMContentLoaded", () => {
    initAnalyticsSafely();
    loadQuote();
  });
} else {
  initAnalyticsSafely();
  loadQuote();
}
