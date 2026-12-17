// OpenSheet API URL for Movies
const MOVIES_API_URL = "https://opensheet.elk.sh/1ygQNR0MZ5mpqvBYeNjXNFu4NPMIbZS330GLDTXgm3D4/movies";

let allMoviesData = [];
let activeMovieCategory = "All";

async function fetchMovies() {
  const container = document.getElementById("movies-container");

  try {
    const response = await fetch(MOVIES_API_URL, { cache: "no-store" });
    if (!response.ok) {
      throw new Error("Network response was not ok");
    }

    allMoviesData = await response.json();

    if (container) {
      createCategoryFilterBar(container);
      renderMovies("All");
    }
  } catch (error) {
    console.error("Error loading movies:", error);
    if (container) {
      container.innerHTML = "<p>Movies could not be loaded.</p>";
    }
  }
}

// कैटेगरी फ़िल्टर बटन (Netflix स्टाइल Pills) अपने आप बनाना
function createCategoryFilterBar(container) {
  const existingBar = document.getElementById("movieFilterBar");
  if (existingBar) existingBar.remove();

  // शीट से अपने आप सभी कैटेगरी निकालें + डिफ़ॉल्ट नाम
  const sheetCats = allMoviesData
    .map(m => (m.category || "").trim())
    .filter(c => c !== "");

  const categories = ["All", ...new Set(sheetCats)];

  // अगर अभी शीट में category कॉलम नहीं भरा है, तो बटन छुपाएँ नहीं बल्कि उदाहरण दिखाएँ
  const filterBar = document.createElement("div");
  filterBar.id = "movieFilterBar";
  filterBar.style.cssText = `
    display: flex;
    gap: 8px;
    overflow-x: auto;
    padding: 8px 15px 12px 15px;
    scrollbar-width: none;
    -webkit-overflow-scrolling: touch;
  `;

  categories.forEach(cat => {
    const btn = document.createElement("button");
    btn.innerText = cat;
    btn.dataset.cat = cat;
    btn.style.cssText = getFilterBtnStyle(cat === activeMovieCategory);

    btn.addEventListener("click", () => {
      activeMovieCategory = cat;
      filterBar.querySelectorAll("button").forEach(b => {
        b.style.cssText = getFilterBtnStyle(b.dataset.cat === cat);
      });
      renderMovies(cat);
    });

    filterBar.appendChild(btn);
  });

  // Movies के कैरोसेल के ठीक ऊपर लगा दें
  container.parentNode.insertBefore(filterBar, container);
}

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
    transition: all 0.2s ease;
  `;
}

// चुनी हुई कैटेगरी के हिसाब से मूवीज़ दिखाना
function renderMovies(selectedCategory) {
  const container = document.getElementById("movies-container");
  if (!container) return;

  const filteredMovies = selectedCategory === "All"
    ? allMoviesData
    : allMoviesData.filter(m => (m.category || "").trim().toLowerCase() === selectedCategory.toLowerCase());

  if (filteredMovies.length === 0) {
    container.innerHTML = `<p style="color:#94a3b8; padding:20px;">इस कैटेगरी में अभी कोई मूवी नहीं है।</p>`;
    return;
  }

  // 1. मुख्य पेज पर दिखाने के लिए पहली 4 मूवीज
  const initialMovies = filteredMovies.slice(0, 4);

  let html = initialMovies.map(movie => `
    <div class="movie-card" style="min-width: 150px; margin: 10px; text-align: center; color: white; display: inline-block; vertical-align: top;">
      <div style="position: relative; display: inline-block;">
        <span style="position: absolute; top: 6px; right: 6px; background: #e50914; color: #fff; font-size: 10px; font-weight: bold; padding: 2px 5px; border-radius: 3px;">
          ${movie.badge || "4K UHD"}
        </span>
        <img src="${movie.poster}" alt="${movie.title}" style="width: 100px; height: 150px; object-fit: cover; border-radius: 8px;">
      </div>
      <h3 class="movie-title" style="margin: 8px 0; font-size: 14px; max-width: 130px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${movie.title}</h3>
      <button onclick="openPlayer('${movie.video_url}')" class="watch-now-btn" style="cursor: pointer;">Watch Now</button>
    </div>
  `).join('');

  // 2. 4 मूवीज के बाद "VIEW ALL" का लाल कार्ड
  if (filteredMovies.length > 4) {
    html += `
      <div id="openMoviesModalBtn" style="min-width: 140px; height: 210px; margin: 10px; display: inline-flex; flex-direction: column; align-items: center; justify-content: center; cursor: pointer; border: 1.5px dashed #e50914; border-radius: 10px; background: rgba(229,9,20,0.03); vertical-align: top;">
        <div style="width: 48px; height: 48px; background: #e50914; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: white; font-size: 22px; margin-bottom: 12px; box-shadow: 0 4px 10px rgba(229,9,20,0.4);">➔</div>
        <span style="background: #e50914; color: white; font-size: 11px; font-weight: bold; padding: 4px 10px; border-radius: 4px; letter-spacing: 0.5px;">VIEW ALL</span>
      </div>
    `;
  }

  container.innerHTML = html;

  // 3. फुलस्क्रीन 2-कॉलम मॉडल (फिल्टर की गई मूवीज़ के साथ)
  const existingModal = document.getElementById("allMoviesModal");
  if (existingModal) existingModal.remove();

  const modalHtml = `
    <div id="allMoviesModal" style="display: none; position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; background-color: #0b0c0f; z-index: 10000; overflow-y: auto; padding: 20px 14px; box-sizing: border-box;">
      <div style="display: flex; justify-content: space-between; align-items: center; padding-bottom: 16px; margin-bottom: 16px; border-bottom: 1px solid #1f222a;">
        <h2 style="color: white; font-size: 20px; margin: 0; font-weight: 700; display: flex; align-items: center; gap: 8px;">🎬 ${selectedCategory === "All" ? "All Movies & Shows" : selectedCategory}</h2>
        <span id="closeMoviesModalBtn" style="color: #ffffff; font-size: 28px; font-weight: 300; cursor: pointer; line-height: 1; padding: 4px 8px;">✕</span>
      </div>

      <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px 12px;">
        ${filteredMovies.map(movie => `
          <div class="movie-card" style="display: flex; flex-direction: column; align-items: center; text-align: center;">
            <div style="position: relative; width: 100%; aspect-ratio: 2/3; border-radius: 8px; overflow: hidden; background: #1a1c23;">
              <span style="position: absolute; top: 6px; right: 6px; background: #e50914; color: #fff; font-size: 10px; font-weight: bold; padding: 2px 5px; border-radius: 3px; z-index: 2;">
                ${movie.badge || "4K UHD"}
              </span>
              <img src="${movie.poster}" alt="${movie.title}" loading="lazy" style="width: 100%; height: 100%; object-fit: cover;">
            </div>
            <h3 class="movie-title" style="color: white; font-size: 13px; font-weight: 600; margin: 8px 0 6px 0; width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${movie.title}</h3>
            <button onclick="openPlayer('${movie.video_url}')" class="watch-now-btn" style="cursor: pointer; width: 100%; max-width: 130px; font-size: 11px; padding: 6px 10px;">Watch Now</button>
          </div>
        `).join('')}
      </div>
    </div>
  `;

  document.body.insertAdjacentHTML('beforeend', modalHtml);

  const openBtn = document.getElementById("openMoviesModalBtn");
  const moviesModal = document.getElementById("allMoviesModal");
  const closeBtn = document.getElementById("closeMoviesModalBtn");

  if (openBtn) {
    openBtn.addEventListener("click", () => {
      moviesModal.style.display = "block";
      document.body.style.overflow = "hidden";
    });
  }

  if (closeBtn) {
    closeBtn.addEventListener("click", () => {
      moviesModal.style.display = "none";
      document.body.style.overflow = "auto";
    });
  }
}

document.addEventListener("DOMContentLoaded", fetchMovies);

function openPlayer(url) {
  let embedUrl = url;
  if (url.includes('youtu.be/')) {
    const id = url.split('youtu.be/')[1].split('?')[0];
    embedUrl = 'https://www.youtube.com/embed/' + id + '?autoplay=1';
  } else if (url.includes('watch?v=')) {
    const id = url.split('watch?v=')[1].split('&')[0];
    embedUrl = 'https://www.youtube.com/embed/' + id + '?autoplay=1';
  }

  const modal = document.getElementById('videoModal');
  const iframe = document.getElementById('modalIframe');
  iframe.src = embedUrl;
  modal.style.zIndex = "999999";
  modal.style.display = 'flex';
}

function closePlayer() {
  const modal = document.getElementById('videoModal');
  const iframe = document.getElementById('modalIframe');
  iframe.src = '';
  modal.style.display = 'none';
}

// Cinema Lights Off Mode
let isCinemaMode = false;

function toggleCinemaMode() {
  const modal = document.getElementById("videoModal");
  const btn = document.getElementById("cinemaModeBtn");
  if (!modal || !btn) return;

  isCinemaMode = !isCinemaMode;

  if (isCinemaMode) {
    modal.style.background = "#000000";
    btn.innerHTML = "💡 Lights On";
    btn.style.color = "#94a3b8";
    btn.style.borderColor = "#94a3b8";
  } else {
    modal.style.background = "rgba(0, 0, 0, 0.9)";
    btn.innerHTML = "💡 Lights Off";
    btn.style.color = "#fbbf24";
    btn.style.borderColor = "#fbbf24";
  }
}

const prevClosePlayer = window.closePlayer;
window.closePlayer = function() {
  if (isCinemaMode) {
    toggleCinemaMode();
  }
  if (typeof prevClosePlayer === "function") {
    prevClosePlayer();
  }
};
