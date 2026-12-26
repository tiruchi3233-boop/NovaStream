(() => {
  "use strict";

  const GAMES_JSON_URL = "games.json";
  const CACHE_KEY = "vajra_games_cache_v1";
  const CACHE_TTL_MS = 30 * 60 * 1000; // 30 मिनट का कैश
  const FETCH_TIMEOUT_MS = 5000; // 5 सेकंड टाइमआउट

  // ==========================================
  // 1. Offline-Ready Built-in Games (No alert(), Fixed UX)
  // ==========================================
  const builtInGames = Object.freeze({
    snake: `<!DOCTYPE html><html lang="hi"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><style>
      *{box-sizing:border-box}body{margin:0;background:#0f172a;color:#fff;font-family:system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;overflow:hidden;user-select:none}
      #hud{display:flex;gap:16px;font-size:16px;margin-bottom:8px;color:#fbbf24;font-weight:700}
      .stage{position:relative;display:inline-block}
      canvas{background:#020617;border:2px solid #3b82f6;border-radius:8px;display:block;max-width:90vw;max-height:50vh}
      #overlay{position:absolute;inset:0;background:rgba(2,6,23,.88);display:none;flex-direction:column;align-items:center;justify-content:center;border-radius:8px;gap:10px;text-align:center;padding:12px}
      #overlay.show{display:flex}
      .restart{background:#e50914;color:#fff;border:none;padding:8px 18px;border-radius:6px;font-weight:700;cursor:pointer}
      .ctrls{display:grid;grid-template-columns:repeat(3,56px);gap:8px;margin-top:12px}
      .btn{background:#1e293b;color:#fff;border:1px solid #475569;border-radius:8px;height:48px;font-size:20px;display:flex;align-items:center;justify-content:center;cursor:pointer;-webkit-tap-highlight-color:transparent}
      .btn:active{background:#3b82f6}
    </style></head><body>
      <div id="hud"><span id="score">Score: 0</span><span id="best">Best: 0</span></div>
      <div class="stage">
        <canvas id="c" width="280" height="280"></canvas>
        <div id="overlay"><div id="overMsg" style="font-size:18px;font-weight:700;color:#fbbf24">Game Over!</div><button type="button" class="restart" id="restartBtn">↻ Play Again</button></div>
      </div>
      <div class="ctrls">
        <div></div><button type="button" class="btn" data-dir="UP" aria-label="Up">⬆️</button><div></div>
        <button type="button" class="btn" data-dir="LEFT" aria-label="Left">⬅️</button>
        <button type="button" class="btn" data-dir="DOWN" aria-label="Down">⬇️</button>
        <button type="button" class="btn" data-dir="RIGHT" aria-label="Right">➡️</button>
      </div>
      <script>
        const c=document.getElementById("c"),x=c.getContext("2d"),b=14,cols=c.width/b;
        const scoreEl=document.getElementById("score"),bestEl=document.getElementById("best"),overlay=document.getElementById("overlay"),overMsg=document.getElementById("overMsg");
        const opp={UP:"DOWN",DOWN:"UP",LEFT:"RIGHT",RIGHT:"LEFT"};
        let s,f,d,nextD,sc,best=0,running=true;
        function spawnFood(){let pos,tries=0;do{pos={x:Math.floor(Math.random()*cols)*b,y:Math.floor(Math.random()*cols)*b};tries++;}while(tries<100&&s.some(p=>p.x===pos.x&&p.y===pos.y));return pos;}
        function reset(){s=[{x:7*b,y:7*b}];d="RIGHT";nextD="RIGHT";sc=0;f=spawnFood();running=true;scoreEl.textContent="Score: 0";overlay.classList.remove("show");}
        function setDir(nd){if(opp[nd]!==d)nextD=nd;}
        document.querySelectorAll("[data-dir]").forEach(btn=>btn.addEventListener("click",()=>setDir(btn.dataset.dir)));
        document.getElementById("restartBtn").addEventListener("click",reset);
        window.addEventListener("keydown",e=>{const map={ArrowUp:"UP",ArrowDown:"DOWN",ArrowLeft:"LEFT",ArrowRight:"RIGHT"};if(map[e.key]){e.preventDefault();setDir(map[e.key]);}});
        function tick(){
          if(!running)return;
          d=nextD;
          const h={...s[0]};
          if(d==="LEFT")h.x-=b;if(d==="UP")h.y-=b;if(d==="RIGHT")h.x+=b;if(d==="DOWN")h.y+=b;
          if(h.x<0||h.x>=c.width||h.y<0||h.y>=c.height||s.some(p=>p.x===h.x&&p.y===h.y)){
            running=false;if(sc>best){best=sc;bestEl.textContent="Best: "+best;}
            overMsg.textContent="Game Over! Score: "+sc;overlay.classList.add("show");return;
          }
          s.unshift(h);
          if(h.x===f.x&&h.y===f.y){sc++;scoreEl.textContent="Score: "+sc;f=spawnFood();}else s.pop();
          x.fillStyle="#020617";x.fillRect(0,0,c.width,c.height);
          x.fillStyle="#ef4444";x.fillRect(f.x,f.y,b-1,b-1);
          s.forEach((p,i)=>{x.fillStyle=i===0?"#22c55e":"#86efac";x.fillRect(p.x,p.y,b-1,b-1);});
        }
        reset();setInterval(tick,130);
      <\/script></body></html>`,

    tictactoe: `<!DOCTYPE html><html lang="hi"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><style>
      body{margin:0;background:#0f172a;color:#fff;font-family:system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh}
      h2{margin:0 0 15px;color:#fbbf24}#board{display:grid;grid-template-columns:repeat(3,75px);gap:8px}
      .cell{width:75px;height:75px;background:#1e293b;border-radius:10px;border:2px solid #334155;display:flex;align-items:center;justify-content:center;font-size:32px;font-weight:700;cursor:pointer;color:#38bdf8}
      #status{margin-top:15px;font-size:16px;font-weight:600}
      #resetBtn{margin-top:15px;background:#e50914;color:#fff;border:none;padding:8px 18px;border-radius:6px;cursor:pointer;font-weight:700}
    </style></head><body>
      <h2>Tic-Tac-Toe</h2><div id="board"></div><div id="status">Turn: X</div><button type="button" id="resetBtn">↻ Reset Game</button>
      <script>
        let b=Array(9).fill(""),t="X",o=false;
        const board=document.getElementById("board"),st=document.getElementById("status");
        const wins=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
        function chk(){for(const p of wins){if(b[p[0]]&&b[p[0]]===b[p[1]]&&b[p[0]]===b[p[2]])return b[p[0]];}return b.includes("")?null:"T";}
        function ren(){board.replaceChildren();b.forEach((v,i)=>{const cell=document.createElement("button");cell.type="button";cell.className="cell";cell.textContent=v;cell.addEventListener("click",()=>play(i));board.appendChild(cell);});}
        function play(i){if(b[i]||o)return;b[i]=t;const w=chk();if(w){st.textContent=w==="T"?"Draw!":"Winner: "+w;o=true;}else{t=t==="X"?"O":"X";st.textContent="Turn: "+t;}ren();}
        function rst(){b=Array(9).fill("");t="X";o=false;st.textContent="Turn: X";ren();}
        document.getElementById("resetBtn").addEventListener("click",rst);ren();
      <\/script></body></html>`,

    memory: `<!DOCTYPE html><html lang="hi"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><style>
      body{margin:0;background:#0f172a;color:#fff;font-family:system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh}
      h2{margin:0 0 8px;color:#fbbf24}#msg{min-height:22px;font-size:14px;color:#38bdf8;margin-bottom:10px;font-weight:600}
      #grid{display:grid;grid-template-columns:repeat(4,65px);gap:10px}
      .card{width:65px;height:65px;background:#1e293b;border:2px solid #3b82f6;border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:26px;cursor:pointer;user-select:none;color:#fff}
      #resetBtn{margin-top:14px;background:#e50914;color:#fff;border:none;padding:8px 18px;border-radius:6px;cursor:pointer;font-weight:700}
    </style></head><body>
      <h2>Memory Match</h2><div id="msg">Moves: 0</div><div id="grid"></div><button type="button" id="resetBtn">↻ New Game</button>
      <script>
        const em=["🍎","🍌","🍇","🍓","🍒","🍍","🥝","🍉"];
        const g=document.getElementById("grid"),msg=document.getElementById("msg");
        let cards=[],sel=[],mat=[],moves=0,locked=false;
        function shuffle(arr){for(let i=arr.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[arr[i],arr[j]]=[arr[j],arr[i]];}return arr;}
        function render(){g.replaceChildren();cards.forEach((e,i)=>{const btn=document.createElement("button");btn.type="button";btn.className="card";btn.textContent=(sel.includes(i)||mat.includes(i))?e:"❓";btn.addEventListener("click",()=>flip(i));g.appendChild(btn);});}
        function flip(i){
          if(locked||sel.includes(i)||mat.includes(i))return;
          sel.push(i);render();
          if(sel.length===2){
            moves++;const[a,b]=sel;
            if(cards[a]===cards[b]){
              mat.push(a,b);sel=[];render();
              msg.textContent=mat.length===cards.length?"🎉 शानदार! आप "+moves+" चालों में जीत गए!":"Moves: "+moves;
            }else{
              locked=true;msg.textContent="Moves: "+moves;
              setTimeout(()=>{sel=[];locked=false;render();},650);
            }
          }
        }
        function reset(){cards=shuffle([...em,...em]);sel=[];mat=[];moves=0;locked=false;msg.textContent="Moves: 0";render();}
        document.getElementById("resetBtn").addEventListener("click",reset);reset();
      <\/script></body></html>`
  });

  // अगर games.json नेटवर्क पर फेल हो जाए, तो ये 3 ऑफ़लाइन गेम्स अपने आप दिखेंगे
  const FALLBACK_GAMES_LIST = Object.freeze([
    { title: "Snake Classic", url: "internal:snake", emoji: "🐍", accent: "#22c55e" },
    { title: "Tic-Tac-Toe", url: "internal:tictactoe", emoji: "❌", accent: "#38bdf8" },
    { title: "Memory Match", url: "internal:memory", emoji: "🧠", accent: "#fbbf24" }
  ]);

  // ==========================================
  // 2. Safe Helpers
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

  function setVisible(el, visible, displayMode = "flex") {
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

  function isAllowedGameUrl(rawUrl) {
    if (typeof rawUrl !== "string") return false;
    const trimmed = rawUrl.trim();
    if (trimmed.startsWith("internal:")) {
      const key = trimmed.slice("internal:".length);
      return Object.prototype.hasOwnProperty.call(builtInGames, key);
    }
    return isSafeHttpUrl(trimmed);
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

  function normalizeGames(rawList) {
    if (!Array.isArray(rawList)) return [];
    return rawList
      .filter((item) => item && typeof item === "object")
      .map((g) => ({
        title: String(g.title || "Mini Game").trim(),
        image: isSafeHttpUrl(g.image) ? g.image.trim() : "",
        url: isAllowedGameUrl(g.url) ? g.url.trim() : "",
        emoji: g.emoji || "🎮",
        accent: g.accent || "#3b82f6"
      }))
      .filter((g) => g.url.length > 0);
  }

  // ==========================================
  // 3. Safe Card Renderer (Zero innerHTML)
  // ==========================================
  function createGameCard(game) {
    const card = document.createElement("div");
    card.className = "card game-card";
    card.style.cssText = `
      min-width: 150px; max-width: 150px; background: #111827; border-radius: 10px;
      overflow: hidden; border: 1px solid #1f2937; text-align: center;
      padding-bottom: 12px; flex-shrink: 0;
    `;

    const makePlaceholder = () => {
      const ph = document.createElement("div");
      ph.textContent = game.emoji || "🎮";
      ph.setAttribute("aria-hidden", "true");
      ph.style.cssText = `
        width: 100%; height: 150px; display: flex; align-items: center; justify-content: center;
        font-size: 48px; background: linear-gradient(135deg, #0f172a, #1e293b);
        border-bottom: 2px solid ${game.accent || "#3b82f6"};
      `;
      return ph;
    };

    if (game.image) {
      const img = document.createElement("img");
      img.src = game.image;
      img.alt = game.title;
      img.loading = "lazy";
      img.decoding = "async";
      img.style.cssText = "width: 100%; height: 150px; object-fit: cover; display: block;";
      img.addEventListener("error", () => {
        img.replaceWith(makePlaceholder());
      });
      card.appendChild(img);
    } else {
      card.appendChild(makePlaceholder());
    }

    const titleEl = document.createElement("h4");
    titleEl.textContent = game.title;
    titleEl.title = game.title;
    titleEl.style.cssText = `
      color: #fff; margin: 8px 6px 8px; font-size: 13px;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    `;

    const playBtn = document.createElement("button");
    playBtn.type = "button";
    playBtn.textContent = "PLAY NOW";
    playBtn.style.cssText = `
      background: #e50914; color: #fff; border: none; padding: 6px 14px;
      border-radius: 20px; font-size: 11px; font-weight: bold; cursor: pointer;
    `;
    playBtn.addEventListener("click", () => window.openGame(game.url));

    card.append(titleEl, playBtn);
    return card;
  }

  function renderGamesList(container, games) {
    const fragment = document.createDocumentFragment();
    games.forEach((game) => fragment.appendChild(createGameCard(game)));
    container.replaceChildren(fragment);
  }

  // ==========================================
  // 4. Load Games (Cached + Timeout + Offline Fallback)
  // ==========================================
  async function loadGames({ forceRefresh = false } = {}) {
    const container = document.getElementById("games-container");
    if (!container) return;

    const cached = safeStorage.getJSON(CACHE_KEY, null);
    const hasCached = cached && Array.isArray(cached.data) && cached.data.length > 0;

    if (hasCached) {
      renderGamesList(container, normalizeGames(cached.data));
      if (
        !forceRefresh &&
        typeof cached.fetchedAt === "number" &&
        Date.now() - cached.fetchedAt < CACHE_TTL_MS
      ) {
        return;
      }
    }

    try {
      const res = await fetchWithTimeout(GAMES_JSON_URL, FETCH_TIMEOUT_MS);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const raw = await res.json();
      const normalized = normalizeGames(raw);
      if (normalized.length === 0) throw new Error("No valid games in games.json");

      safeStorage.setJSON(CACHE_KEY, { data: normalized, fetchedAt: Date.now() });
      renderGamesList(container, normalized);
    } catch (error) {
      console.warn("[Games] Could not load games.json, using offline fallback:", error);
      if (!hasCached) {
        renderGamesList(container, FALLBACK_GAMES_LIST);
      }
    }
  }

  // ==========================================
  // 5. Sandboxed Game Player Modal (Leak-Free)
  // ==========================================
  window.openGame = function (url) {
    if (!isAllowedGameUrl(url)) {
      console.warn("[Games] Blocked invalid game URL:", url);
      return;
    }

    const modal = document.getElementById("gameModal");
    const iframe = document.getElementById("gameIframe");
    if (!modal || !iframe) return;

    const trimmed = url.trim();
    if (trimmed.startsWith("internal:")) {
      const key = trimmed.slice("internal:".length);
      iframe.setAttribute("sandbox", "allow-scripts");
      iframe.removeAttribute("src");
      iframe.srcdoc = builtInGames[key];
    } else {
      // थर्ड-पार्टी गेम को टॉप-पेज हाईजैक करने से रोकें
      iframe.setAttribute(
        "sandbox",
        "allow-scripts allow-same-origin allow-pointer-lock allow-forms"
      );
      iframe.removeAttribute("srcdoc");
      iframe.src = trimmed;
    }

    modal.style.zIndex = "1150";
    setVisible(modal, true, "flex");
    document.body.style.overflow = "hidden";
  };

  window.closeGame = function () {
    const modal = document.getElementById("gameModal");
    const iframe = document.getElementById("gameIframe");
    if (!modal || !iframe) return;

    iframe.removeAttribute("srcdoc");
    iframe.src = "about:blank";
    setVisible(modal, false);
    document.body.style.overflow = "";
  };

  window.loadGames = loadGames;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => loadGames());
  } else {
    loadGames();
  }
})();
