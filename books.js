let allBooksData = [];
let activeBookCategory = "All";

export function loadBooks() {
  const sheetId = '1KsW_umfHcm31DtoFuTcy5Z5t8Plq-0WhrlqY65cmcyo';
  const url = `https://opensheet.elk.sh/${sheetId}/Books`;

  fetch(url)
    .then(response => {
      if (!response.ok) throw new Error(`HTTP error! Status: ${response.status}`);
      return response.json();
    })
    .then(data => {
      allBooksData = data.filter(book => book.title);
      const container = document.getElementById('books-container');
      if (!container) return;

      createBookFilterBar(container);
      renderBooks("All");
    })
    .catch(error => console.error('Error fetching books:', error));
}

// कैटेगरी फ़िल्टर बटन (Netflix स्टाइल Pills) अपने आप बनाना
function createBookFilterBar(container) {
  const existingBar = document.getElementById("bookFilterBar");
  if (existingBar) existingBar.remove();

  const sheetCats = allBooksData
    .map(b => (b.category || "").trim())
    .filter(c => c !== "");

  const categories = ["All", ...new Set(sheetCats)];

  const filterBar = document.createElement("div");
  filterBar.id = "bookFilterBar";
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
    btn.style.cssText = getBookFilterBtnStyle(cat === activeBookCategory);

    btn.addEventListener("click", () => {
      activeBookCategory = cat;
      filterBar.querySelectorAll("button").forEach(b => {
        b.style.cssText = getBookFilterBtnStyle(b.dataset.cat === cat);
      });
      renderBooks(cat);
    });

    filterBar.appendChild(btn);
  });

  // Books कैरोसेल के ठीक ऊपर लगा दें
  container.parentNode.insertBefore(filterBar, container);
}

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
    transition: all 0.2s ease;
  `;
}

// चुनी हुई कैटेगरी के हिसाब से किताबें दिखाना
function renderBooks(selectedCategory) {
  const container = document.getElementById('books-container');
  const grid = document.getElementById('all-books-grid');
  if (!container) return;

  container.innerHTML = '';
  if (grid) grid.innerHTML = '';

  const filteredBooks = selectedCategory === "All"
    ? allBooksData
    : allBooksData.filter(b => (b.category || "").trim().toLowerCase() === selectedCategory.toLowerCase());

  if (filteredBooks.length === 0) {
    container.innerHTML = `<p style="color:#94a3b8; padding:20px;">इस कैटेगरी में अभी कोई किताब नहीं है।</p>`;
    return;
  }

  filteredBooks.forEach((book, index) => {
    const bookCard = `
      <div class="book-card" style="min-width: 150px; margin: 10px; text-align: center; color: white;">
        <!-- कवर और बैज का Wrapper -->
        <div style="position: relative; display: inline-block;">
          <span style="position: absolute; top: 6px; right: 6px; background: #e50914; color: #fff; font-size: 10px; font-weight: bold; padding: 2px 6px; border-radius: 4px; z-index: 10;">4K UHD</span>
          <img src="${book.cover}" alt="${book.title}" style="width: 100px; height: 150px; object-fit: cover; border-radius: 6px; display: block;">
        </div>

        <h4 class="book-title" style="margin: 8px 0; font-size: 14px;">${book.title}</h4>
        
        <!-- 1. ऑनलाइन पढ़ने के लिए बटन -->
        <a href="https://docs.google.com/viewer?url=${encodeURIComponent(book.read_url)}" target="_blank" class="watch-now-btn" style="margin-right: 5px; text-decoration: none; display: inline-block;">
          📖 Read Online
        </a>

        <!-- 2. डायरेक्ट डाउनलोड बटन -->
        <a href="${book.read_url}" download class="watch-now-btn" style="text-decoration: none;">
          📥 Download
        </a>
      </div>
    `;

    // 4 किताबों तक होमपेज पर जाएगा
    if (index < 4) {
      container.innerHTML += bookCard;
    }

    // 4 किताबें पूरी होते ही View All बटन जुड़ जाएगा
    if (index === 4) {
      container.innerHTML += `
        <div id="openBooksBtn" style="min-width: 120px; height: 200px; margin: 10px; border: 2px dashed #e50914; border-radius: 8px; display: flex; flex-direction: column; align-items: center; justify-content: center; cursor: pointer; background: #121620; color: white; flex-shrink: 0;">
          <div style="background: #e50914; width: 40px; height: 40px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 20px; margin-bottom: 8px;">➔</div>
          <span style="font-weight: bold; font-size: 14px;">View All</span>
        </div>
      `;
    }

    // ग्रिड वाले मोडल में उस कैटेगरी की सारी किताबें जुड़ती जाएँगी
    if (grid) grid.innerHTML += bookCard;
  });
}
