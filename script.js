/* =========================================================
   NOEL & CO. — STAMP TRAIL (script.js)
   Vanilla JS • HTML5 Canvas • Web Audio API • Zero Dependencies
   ========================================================= */

(() => {
  'use strict';

  // ---------------------------------------------------------
  // 1. CONSTANTS & GAME STATE
  // ---------------------------------------------------------
  const STAMP_LETTERS = ['M', 'E', 'R', 'R', 'Y'];
  const LEVEL_META = {
    1: { title: 'LEVEL 1: FESTIVE BAKERY', hint: 'CATCH 10 TREATS TO EARN STAMP "M"!' },
    2: { title: 'LEVEL 2: TOY WORKSHOP', hint: 'MATCH ALL 6 TOY PAIRS TO EARN STAMP "E"!' },
    3: { title: 'LEVEL 3: SNOWY POST OFFICE', hint: 'SORT 12 LETTERS TO EARN STAMP "R"!' },
    4: { title: 'LEVEL 4: CAROL BELL TOWER', hint: 'REPEAT 4 CHIME ROUNDS TO EARN STAMP "R"!' },
    5: { title: 'LEVEL 5: WINTER LODGE', hint: 'TIE 3 GIFTS IN THE GOLD ZONE TO EARN STAMP "Y"!' }
  };

  const state = {
    screen: 'title',       // 'title' | 'map' | 'game' | 'finale'
    currentLevel: null,    // 1..5
    unlockedLevel: 1,      // 1..6 (6 = Grand Tree unlocked)
    completed: new Set(),  // Set of completed level numbers (1..5)
    paused: false,
    soundOn: true,
    journeyStartTime: null,
    finaleStage: 0         // 0..3
  };

  let activeRAF = null;
  let activeCleanup = null;
  let finaleTimers = [];

  // ---------------------------------------------------------
  // 2. DOM REFERENCES
  // ---------------------------------------------------------
  const $ = (id) => document.getElementById(id);

  const els = {
    btnAudio: $('btn-audio'),
    topHud: $('top-hud'),
    hudSubtitle: $('hud-subtitle'),
    stampSlots: Array.from(document.querySelectorAll('#stamp-holder .stamp-slot')),
    stampCount: $('stamp-count'),

    screenTitle: $('screen-title'),
    screenMap: $('screen-map'),
    screenGame: $('screen-game'),
    screenFinale: $('screen-finale'),

    titleCanvas: $('title-canvas'),
    mapCanvas: $('map-canvas'),
    bakeryCanvas: $('bakery-canvas'),
    workshopCanvas: $('workshop-canvas'),
    postCanvas: $('post-canvas'),
    towerCanvas: $('tower-canvas'),
    lodgeCanvas: $('lodge-canvas'),
    finaleCanvas: $('finale-canvas'),

    btnStart: $('btn-start'),
    btnHowto: $('btn-howto'),
    btnLeaderboard: $('btn-leaderboard'),
    btnBackTitle: $('btn-back-title'),
    btnBackMap: $('btn-back-map'),
    btnPause: $('btn-pause'),
    mapFooterMsg: $('map-footer-msg'),

    statPrimary: $('game-stat-primary'),
    statSecondary: $('game-stat-secondary'),
    gameHint: $('game-hint'),

    minigameViews: {
      1: $('game-1'),
      2: $('game-2'),
      3: $('game-3'),
      4: $('game-4'),
      5: $('game-5')
    },

    mapNodes: {
      1: $('node-1'),
      2: $('node-2'),
      3: $('node-3'),
      4: $('node-4'),
      5: $('node-5'),
      finale: $('node-finale')
    },

    // Modals & Toast
    modalHowto: $('modal-howto'),
    btnCloseHowto: $('btn-close-howto'),
    modalLb: $('modal-leaderboard'),
    lbList: $('leaderboard-list'),
    btnCloseLb: $('btn-close-lb'),
    modalPause: $('modal-pause'),
    btnResume: $('btn-resume'),
    btnRestartLevel: $('btn-restart-level'),
    btnPauseMap: $('btn-pause-map'),
    modalResult: $('modal-result'),
    resultTitle: $('result-title'),
    resultBadge: $('result-stamp-badge'),
    resultMsg: $('result-message'),
    btnResultAction: $('btn-result-action'),
    toast: $('toast'),

    // Finale elements
    flyingStamps: Array.from(document.querySelectorAll('.flying-stamp')),
    finaleWish: $('finale-wish'),
    finalePrizeCard: $('finale-prize-card'),
    promoCodeText: $('promo-code-text'),
    btnCopyCode: $('btn-copy-code'),
    btnPlayAgain: $('btn-play-again')
  };

  // ---------------------------------------------------------
  // 3. WEB AUDIO API (RETRO 8-BIT SOUND ENGINE)
  // ---------------------------------------------------------
  let audioCtx = null;

  function ensureAudio() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
  }

  function playTone(freq, duration = 0.12, type = 'square', volume = 0.08, delay = 0) {
    if (!state.soundOn) return;
    ensureAudio();
    if (!audioCtx) return;

    const now = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  const sfx = {
    click: () => playTone(520, 0.06, 'square', 0.05),
    good: () => {
      playTone(587.33, 0.08, 'triangle', 0.09, 0);
      playTone(880, 0.14, 'triangle', 0.09, 0.07);
    },
    bad: () => {
      playTone(220, 0.12, 'sawtooth', 0.07, 0);
      playTone(165, 0.18, 'sawtooth', 0.07, 0.09);
    },
    bell: (idx) => {
      const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
      playTone(notes[idx % 4], 0.32, 'triangle', 0.12, 0);
      playTone(notes[idx % 4] * 2, 0.18, 'sine', 0.04, 0);
    },
    stampPop: (idx) => {
      const notes = [523.25, 587.33, 659.25, 783.99, 1046.5];
      playTone(notes[idx % 5], 0.18, 'square', 0.07, 0);
    },
    win: () => {
      const seq = [523.25, 659.25, 783.99, 1046.5];
      seq.forEach((n, i) => playTone(n, 0.16, 'triangle', 0.1, i * 0.09));
    },
    fanfare: () => {
      // Classic festive arpeggio
      const notes = [392, 523.25, 659.25, 783.99, 659.25, 783.99, 1046.5];
      const times = [0, 0.12, 0.24, 0.36, 0.52, 0.64, 0.78];
      notes.forEach((n, i) => playTone(n, 0.22, 'triangle', 0.11, times[i]));
    }
  };

  // ---------------------------------------------------------
  // 4. UTILITIES (TOAST, LEADERBOARD, SNOW)
  // ---------------------------------------------------------
  let toastTimer = null;
  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.add('hidden'), 2200);
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.ceil(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${r < 10 ? '0' : ''}${r}`;
  }

  function getLeaderboard() {
    try {
      const raw = localStorage.getItem('noel_stamp_trail_lb');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function saveLeaderboardScore(seconds) {
    const lb = getLeaderboard();
    lb.push({
      time: Math.max(1, Math.round(seconds)),
      date: new Date().toLocaleDateString()
    });
    lb.sort((a, b) => a.time - b.time);
    try {
      localStorage.setItem('noel_stamp_trail_lb', JSON.stringify(lb.slice(0, 5)));
    } catch {}
  }

  function renderLeaderboard() {
    const lb = getLeaderboard();
    els.lbList.innerHTML = '';
    if (!lb.length) {
      els.lbList.innerHTML = '<li>No completed journeys yet. Collect all 5 stamps!</li>';
      return;
    }
    lb.forEach((entry, i) => {
      const li = document.createElement('li');
      li.textContent = `#${i + 1} — ${formatTime(entry.time)} (${entry.date})`;
      els.lbList.appendChild(li);
    });
  }

  function makeSnowflakes(count, w = 960, h = 540) {
    const flakes = [];
    for (let i = 0; i < count; i++) {
      flakes.push({
        x: Math.random() * w,
        y: Math.random() * h,
        size: Math.random() < 0.6 ? 2 : 4,
        vy: 0.4 + Math.random() * 1.1,
        vx: (Math.random() - 0.5) * 0.4
      });
    }
    return flakes;
  }

  function updateAndDrawSnow(ctx, flakes, w = 960, h = 540) {
    ctx.fillStyle = '#F7F1E8';
    for (const f of flakes) {
      f.y += f.vy;
      f.x += f.vx;
      if (f.y > h) { f.y = -4; f.x = Math.random() * w; }
      if (f.x < 0) f.x = w;
      if (f.x > w) f.x = 0;
      ctx.fillRect(Math.round(f.x), Math.round(f.y), f.size, f.size);
    }
  }

  // Shared pixel-art drawing helpers
  function drawPixelTree(ctx, x, y, scale = 1, lit = false, t = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Trunk
    ctx.fillStyle = '#5C3A21';
    ctx.fillRect(-6, 0, 12, 16);

    // Tiers
    const tiers = [
      { y: -18, w: 48, h: 22 },
      { y: -36, w: 38, h: 22 },
      { y: -52, w: 26, h: 20 }
    ];
    tiers.forEach((tier) => {
      ctx.fillStyle = '#184A36';
      ctx.beginPath();
      ctx.moveTo(0, tier.y - tier.h);
      ctx.lineTo(-tier.w / 2, tier.y);
      ctx.lineTo(tier.w / 2, tier.y);
      ctx.closePath();
      ctx.fill();

      // Snow cap highlight
      ctx.fillStyle = '#D9E8F5';
      ctx.fillRect(-tier.w * 0.22, tier.y - tier.h + 4, tier.w * 0.44, 3);
    });

    if (lit) {
      // Star
      const glow = 0.75 + 0.25 * Math.sin(t * 0.006);
      ctx.fillStyle = `rgba(255, 209, 102, ${glow})`;
      ctx.fillRect(-4, -78, 8, 8);
      ctx.fillStyle = '#FFF5CC';
      ctx.fillRect(-2, -76, 4, 4);

      // Ornaments
      const bulbs = [
        [-10, -24, '#FFD166'], [10, -22, '#D9383A'], [0, -32, '#FFD166'],
        [-8, -42, '#D9383A'], [7, -44, '#FFD166'], [0, -56, '#FFD166']
      ];
      bulbs.forEach(([bx, by, col]) => {
        ctx.fillStyle = col;
        ctx.fillRect(bx, by, 4, 4);
      });
    }
    ctx.restore();
  }

  function drawPixelCottage(ctx, x, y, roofCol, lit = true, scale = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Shadow
    ctx.fillStyle = 'rgba(14, 22, 40, 0.35)';
    ctx.fillRect(-38, 22, 76, 8);

    // Walls
    ctx.fillStyle = '#6E4730';
    ctx.fillRect(-34, -12, 68, 36);
    ctx.fillStyle = '#4A2E1E';
    ctx.fillRect(-34, -12, 68, 4);

    // Roof
    ctx.fillStyle = roofCol;
    ctx.beginPath();
    ctx.moveTo(0, -40);
    ctx.lineTo(-42, -10);
    ctx.lineTo(42, -10);
    ctx.closePath();
    ctx.fill();

    // Snow on roof
    ctx.fillStyle = '#EBF3FA';
    ctx.beginPath();
    ctx.moveTo(0, -40);
    ctx.lineTo(-40, -12);
    ctx.lineTo(-28, -12);
    ctx.lineTo(0, -32);
    ctx.lineTo(28, -12);
    ctx.lineTo(40, -12);
    ctx.closePath();
    ctx.fill();

    // Chimney
    ctx.fillStyle = '#5B342E';
    ctx.fillRect(16, -38, 10, 16);

    // Door
    ctx.fillStyle = '#3B2214';
    ctx.fillRect(-7, 6, 14, 18);

    // Windows
    const winCol = lit ? '#FFD166' : '#263859';
    ctx.fillStyle = winCol;
    ctx.fillRect(-26, -2, 12, 12);
    ctx.fillRect(14, -2, 12, 12);

    if (lit) {
      ctx.fillStyle = 'rgba(255, 209, 102, 0.22)';
      ctx.fillRect(-30, -6, 20, 20);
      ctx.fillRect(10, -6, 20, 20);
    }

    ctx.restore();
  }

  // ---------------------------------------------------------
  // 5. HUD & SCREEN NAVIGATION
  // ---------------------------------------------------------
  function updateStampHUD() {
    els.stampSlots.forEach((slot, i) => {
      const levelNum = i + 1;
      const isEarned = state.completed.has(levelNum);
      slot.classList.toggle('earned', isEarned);
      slot.classList.remove('popped');
    });
    els.stampCount.textContent = `— ${state.completed.size}/5`;
  }

  function updateMapNodesUI() {
    for (let i = 1; i <= 5; i++) {
      const node = els.mapNodes[i];
      const badge = node.querySelector('.node-badge');
      node.classList.remove('locked', 'unlocked', 'current', 'completed');

      if (state.completed.has(i)) {
        node.classList.add('unlocked', 'completed');
        badge.textContent = `✓ ${STAMP_LETTERS[i - 1]}`;
      } else if (i <= state.unlockedLevel) {
        node.classList.add('unlocked', 'current');
        badge.textContent = 'PLAY';
      } else {
        node.classList.add('locked');
        badge.textContent = '🔒';
      }
    }

    const finaleNode = els.mapNodes.finale;
    const prizeTag = finaleNode.querySelector('.node-prize-tag');
    finaleNode.classList.remove('locked', 'unlocked', 'current');
    if (state.completed.size >= 5) {
      finaleNode.classList.add('unlocked', 'current');
      prizeTag.textContent = '✦ TAP TO OPEN FINAL PRIZE! ✦';
      els.mapFooterMsg.textContent = '★ ALL 5 STAMPS COLLECTED! TAP THE GRAND CHRISTMAS TREE! ★';
    } else {
      finaleNode.classList.add('locked');
      prizeTag.textContent = `FINAL PRIZE (${state.completed.size}/5 STAMPS)`;
      els.mapFooterMsg.textContent = '★ COMPLETE EACH MINI-LEVEL TO COLLECT ALL 5 STAMPS ★';
    }
  }

  function stopCurrentLoop() {
    if (activeRAF) {
      cancelAnimationFrame(activeRAF);
      activeRAF = null;
    }
    if (activeCleanup) {
      activeCleanup();
      activeCleanup = null;
    }
    finaleTimers.forEach(clearTimeout);
    finaleTimers = [];
  }

  function switchScreen(name) {
    stopCurrentLoop();
    state.screen = name;
    state.paused = false;

    els.screenTitle.classList.toggle('hidden', name !== 'title');
    els.screenMap.classList.toggle('hidden', name !== 'map');
    els.screenGame.classList.toggle('hidden', name !== 'game');
    els.screenFinale.classList.toggle('hidden', name !== 'finale');

    els.topHud.classList.toggle('hidden', name === 'title');
    els.modalPause.classList.add('hidden');
    els.modalResult.classList.add('hidden');

    updateStampHUD();

    if (name === 'title') {
      startTitleScene();
    } else if (name === 'map') {
      els.hudSubtitle.textContent = 'THE VILLAGE MAP';
      updateMapNodesUI();
      startMapScene();
    } else if (name === 'finale') {
      els.hudSubtitle.textContent = 'GRAND CHRISTMAS TREE';
      startFinaleSequence();
    }
  }

  // ---------------------------------------------------------
  // 6. SCENE 1: TITLE SCREEN CANVAS
  // ---------------------------------------------------------
  function startTitleScene() {
    const ctx = els.titleCanvas.getContext('2d');
    const flakes = makeSnowflakes(75);

    function render(t) {
      // Midnight indigo sky
      const grad = ctx.createLinearGradient(0, 0, 0, 540);
      grad.addColorStop(0, '#0B1226');
      grad.addColorStop(0.65, '#1B2A4E');
      grad.addColorStop(1, '#2D3E63');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 960, 540);

      // Stars
      ctx.fillStyle = '#E8D9B9';
      for (let i = 0; i < 40; i++) {
        const sx = (i * 97) % 960;
        const sy = (i * 53) % 240;
        if (Math.sin(t * 0.003 + i) > -0.3) ctx.fillRect(sx, sy, 2, 2);
      }

      // Moon
      ctx.fillStyle = '#F7E7C4';
      ctx.beginPath();
      ctx.arc(815, 84, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#E2CEA4';
      ctx.fillRect(805, 74, 8, 8);
      ctx.fillRect(822, 90, 10, 6);

      // Snowy ground
      ctx.fillStyle = '#C9DCF0';
      ctx.fillRect(0, 395, 960, 145);
      ctx.fillStyle = '#EBF3FA';
      ctx.fillRect(0, 395, 960, 18);

      // Cobblestone entrance path
      ctx.fillStyle = '#535D75';
      ctx.beginPath();
      ctx.moveTo(410, 395);
      ctx.lineTo(550, 395);
      ctx.lineTo(650, 540);
      ctx.lineTo(310, 540);
      ctx.closePath();
      ctx.fill();

      // Background cottages & clock tower
      drawPixelCottage(ctx, 210, 375, '#4A242B', true, 1.1);
      drawPixelCottage(ctx, 730, 380, '#4A242B', true, 1.15);

      // Clock Tower silhouette on right
      ctx.fillStyle = '#33415C';
      ctx.fillRect(835, 200, 54, 195);
      ctx.fillStyle = '#253147';
      ctx.beginPath();
      ctx.moveTo(862, 130);
      ctx.lineTo(828, 200);
      ctx.lineTo(896, 200);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.arc(862, 255, 14, 0, Math.PI * 2);
      ctx.fill();

      // Big Christmas tree on left
      drawPixelTree(ctx, 110, 420, 2.8, true, t);

      // Snowman on bottom-left
      ctx.fillStyle = '#F7F1E8';
      ctx.beginPath();
      ctx.arc(110, 470, 22, 0, Math.PI * 2);
      ctx.arc(110, 440, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#202020';
      ctx.fillRect(98, 416, 24, 10);
      ctx.fillRect(94, 424, 32, 4);
      ctx.fillStyle = '#D9383A';
      ctx.fillRect(98, 450, 24, 6);

      // Streetlamp on right
      ctx.fillStyle = '#1E2433';
      ctx.fillRect(906, 310, 8, 175);
      ctx.fillStyle = '#FFD166';
      ctx.fillRect(898, 290, 24, 24);
      ctx.fillStyle = 'rgba(255, 209, 102, 0.25)';
      ctx.beginPath();
      ctx.arc(910, 302, 42, 0, Math.PI * 2);
      ctx.fill();

      updateAndDrawSnow(ctx, flakes);
      activeRAF = requestAnimationFrame(render);
    }

    activeRAF = requestAnimationFrame(render);
  }

  // ---------------------------------------------------------
  // 7. SCENE 2: VILLAGE MAP (WITH PROGRESSIVE GLOWING PATHS)
  // ---------------------------------------------------------
  function startMapScene() {
    const ctx = els.mapCanvas.getContext('2d');
    const flakes = makeSnowflakes(50);

    // Coordinates match CSS #node-1..5 & #node-finale positions
    const pts = {
      start:  { x: 130, y: 445 },
      1:      { x: 355, y: 390 },
      2:      { x: 160, y: 245 },
      3:      { x: 365, y: 175 },
      4:      { x: 595, y: 185 },
      5:      { x: 795, y: 355 },
      finale: { x: 785, y: 155 }
    };

    // 6 progressive path segments:
    // seg 0 (start->1) always lit once game starts
    // seg 1 (1->2) lights when level 1 completed, etc.
    const segments = [
      { from: pts.start, to: pts[1],      litWhen: () => true },
      { from: pts[1],    to: pts[2],      litWhen: () => state.completed.has(1) },
      { from: pts[2],    to: pts[3],      litWhen: () => state.completed.has(2) },
      { from: pts[3],    to: pts[4],      litWhen: () => state.completed.has(3) },
      { from: pts[4],    to: pts[5],      litWhen: () => state.completed.has(4) },
      { from: pts[5],    to: pts.finale,  litWhen: () => state.completed.has(5) }
    ];

    function drawPathSegment(seg, isLit, t) {
      const steps = 16;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const x = seg.from.x + (seg.to.x - seg.from.x) * u;
        const y = seg.from.y + (seg.to.y - seg.from.y) * u + Math.sin(u * Math.PI) * 14;

        // Cobblestone base
        ctx.fillStyle = isLit ? '#8B7355' : '#647694';
        ctx.fillRect(x - 10, y - 6, 20, 12);

        // Glowing trail dots ONLY when unlocked/lit
        if (isLit) {
          const pulse = 0.55 + 0.45 * Math.sin(t * 0.006 - i * 0.45);
          ctx.fillStyle = `rgba(255, 209, 102, ${pulse})`;
          ctx.beginPath();
          ctx.arc(x, y, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    function render(t) {
      // Cold winter snowy landscape
      const bg = ctx.createLinearGradient(0, 0, 0, 540);
      bg.addColorStop(0, '#101B33');
      bg.addColorStop(0.22, '#233559');
      bg.addColorStop(0.26, '#AFC8E2');
      bg.addColorStop(1, '#D5E5F5');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 960, 540);

      // Frozen pond
      ctx.fillStyle = '#4B799E';
      ctx.beginPath();
      ctx.ellipse(585, 465, 85, 34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#EBF3FA';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Decorative pine trees around border
      const treeCoords = [
        [48, 165], [90, 145], [240, 140], [490, 140], [690, 140], [910, 165],
        [45, 340], [265, 340], [505, 345], [915, 420]
      ];
      treeCoords.forEach(([tx, ty]) => drawPixelTree(ctx, tx, ty, 0.78, false, t));

      // Draw progressive cobblestone paths
      segments.forEach((seg) => drawPathSegment(seg, seg.litWhen(), t));

      // Village Entrance arch
      ctx.fillStyle = '#5C3A21';
      ctx.fillRect(102, 405, 8, 42);
      ctx.fillRect(154, 405, 8, 42);
      ctx.fillRect(98, 400, 68, 10);

      // 5 Village Buildings
      drawPixelCottage(ctx, pts[1].x, pts[1].y - 12, '#6E2630', state.unlockedLevel >= 1, 1.05);
      drawPixelCottage(ctx, pts[2].x, pts[2].y - 12, '#5C3A21', state.unlockedLevel >= 2, 1.05);
      drawPixelCottage(ctx, pts[3].x, pts[3].y - 12, '#7A252E', state.unlockedLevel >= 3, 1.0);
      drawPixelCottage(ctx, pts[4].x, pts[4].y - 12, '#4A2C3B', state.unlockedLevel >= 4, 1.05);
      drawPixelCottage(ctx, pts[5].x, pts[5].y - 12, '#543228', state.unlockedLevel >= 5, 1.05);

      // Grand Christmas Tree
      drawPixelTree(ctx, pts.finale.x, pts.finale.y + 12, 1.45, state.completed.size >= 5, t);

      updateAndDrawSnow(ctx, flakes);
      activeRAF = requestAnimationFrame(render);
    }

    activeRAF = requestAnimationFrame(render);
  }

  // ---------------------------------------------------------
  // 8. MINI-GAME LAUNCHER & COMPLETION
  // ---------------------------------------------------------
  function launchLevel(levelNum) {
    if (levelNum > state.unlockedLevel) {
      sfx.bad();
      showToast('Complete the previous workshop first!');
      return;
    }

    stopCurrentLoop();
    state.currentLevel = levelNum;
    state.screen = 'game';
    state.paused = false;

    els.screenTitle.classList.add('hidden');
    els.screenMap.classList.add('hidden');
    els.screenFinale.classList.add('hidden');
    els.screenGame.classList.remove('hidden');
    els.topHud.classList.remove('hidden');

    Object.entries(els.minigameViews).forEach(([k, view]) => {
      view.classList.toggle('hidden', Number(k) !== levelNum);
    });

    els.hudSubtitle.textContent = LEVEL_META[levelNum].title;
    els.gameHint.textContent = LEVEL_META[levelNum].hint;

    if (levelNum === 1) startBakeryGame();
    if (levelNum === 2) startWorkshopGame();
    if (levelNum === 3) startPostOfficeGame();
    if (levelNum === 4) startBellTowerGame();
    if (levelNum === 5) startWinterLodgeGame();
  }

  function finishLevel(won, customMsg) {
    stopCurrentLoop();
    const lvl = state.currentLevel;

    if (won) {
      sfx.win();
      state.completed.add(lvl);
      if (state.unlockedLevel <= lvl) {
        state.unlockedLevel = lvl + 1;
      }
      updateStampHUD();

      els.resultTitle.textContent = `✦ STAMP "${STAMP_LETTERS[lvl - 1]}" EARNED! ✦`;
      els.resultBadge.textContent = STAMP_LETTERS[lvl - 1];
      els.resultBadge.classList.remove('hidden');
      els.resultMsg.textContent = customMsg || (
        lvl < 5
          ? 'The golden trail to the next workshop is now lit!'
          : 'All 5 M-E-R-R-Y stamps collected! Head to the Grand Christmas Tree!'
      );
      els.btnResultAction.textContent = 'CONTINUE TO MAP';
      els.btnResultAction.onclick = () => {
        sfx.click();
        switchScreen('map');
      };
    } else {
      sfx.bad();
      els.resultTitle.textContent = 'TIME UP — TRY AGAIN!';
      els.resultBadge.classList.add('hidden');
      els.resultMsg.textContent = customMsg || 'Give it another go to earn your golden stamp.';
      els.btnResultAction.textContent = '↻ RETRY LEVEL';
      els.btnResultAction.onclick = () => {
        sfx.click();
        els.modalResult.classList.add('hidden');
        launchLevel(lvl);
      };
    }

    els.modalResult.classList.remove('hidden');
  }

  // ---------------------------------------------------------
  // 9. LEVEL 1: FESTIVE BAKERY (Treat Catch -> Stamp M)
  // ---------------------------------------------------------
  function startBakeryGame() {
    const ctx = els.bakeryCanvas.getContext('2d');
    const goal = 10;
    let score = 0;
    let timeLeft = 30;
    let playerX = 480;
    const playerW = 110;
    const speed = 7;

    let moveLeft = false;
    let moveRight = false;
    const items = [];
    let spawnTimer = 0;
    let lastTs = performance.now();

    const btnL = $('btn-bakery-left');
    const btnR = $('btn-bakery-right');

    const onKeyDown = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') moveLeft = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') moveRight = true;
    };
    const onKeyUp = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') moveLeft = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') moveRight = false;
    };

    const startL = () => { moveLeft = true; };
    const stopL = () => { moveLeft = false; };
    const startR = () => { moveRight = true; };
    const stopR = () => { moveRight = false; };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    btnL.addEventListener('pointerdown', startL);
    btnL.addEventListener('pointerup', stopL);
    btnL.addEventListener('pointerleave', stopL);
    btnR.addEventListener('pointerdown', startR);
    btnR.addEventListener('pointerup', stopR);
    btnR.addEventListener('pointerleave', stopR);

    activeCleanup = () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      btnL.removeEventListener('pointerdown', startL);
      btnL.removeEventListener('pointerup', stopL);
      btnL.removeEventListener('pointerleave', stopL);
      btnR.removeEventListener('pointerdown', startR);
      btnR.removeEventListener('pointerup', stopR);
      btnR.removeEventListener('pointerleave', stopR);
    };

    function loop(ts) {
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;

      if (!state.paused) {
        timeLeft -= dt;
        if (timeLeft <= 0) {
          finishLevel(false, `You caught ${score}/${goal} treats. Try again!`);
          return;
        }

        if (moveLeft) playerX -= speed;
        if (moveRight) playerX += speed;
        playerX = Math.max(85, Math.min(875, playerX));

        spawnTimer += dt;
        if (spawnTimer >= 0.72) {
          spawnTimer = 0;
          const isCoal = Math.random() < 0.24;
          items.push({
            x: 110 + Math.random() * 740,
            y: 115,
            vy: 165 + Math.random() * 95,
            type: isCoal ? 'coal' : ['cookie', 'mallow', 'candy'][Math.floor(Math.random() * 3)]
          });
        }

        for (let i = items.length - 1; i >= 0; i--) {
          const it = items[i];
          it.y += it.vy * dt;

          // Tray collision
          if (it.y >= 395 && it.y <= 435 && Math.abs(it.x - playerX) < playerW * 0.58) {
            items.splice(i, 1);
            if (it.type === 'coal') {
              score = Math.max(0, score - 1);
              sfx.bad();
              showToast('Oops! Burnt coal (-1)');
            } else {
              score++;
              sfx.good();
              if (score >= goal) {
                els.statPrimary.textContent = `SCORE: ${score} / ${goal} TREATS`;
                finishLevel(true);
                return;
              }
            }
            continue;
          }
          if (it.y > 500) items.splice(i, 1);
        }
      }

      els.statPrimary.textContent = `SCORE: ${score} / ${goal} TREATS`;
      els.statSecondary.textContent = `TIME: ${formatTime(timeLeft)}`;

      // Draw Bakery Interior
      ctx.fillStyle = '#3B2318';
      ctx.fillRect(0, 0, 960, 540);
      ctx.fillStyle = '#5C3A28';
      ctx.fillRect(0, 380, 960, 160);

      // Brick oven glow on left
      ctx.fillStyle = '#6E3228';
      ctx.fillRect(60, 175, 130, 205);
      ctx.fillStyle = '#FF9F1C';
      ctx.beginPath();
      ctx.arc(125, 305, 36, Math.PI, 0);
      ctx.fill();

      // Snowy window on right
      ctx.fillStyle = '#1D3354';
      ctx.fillRect(760, 175, 140, 140);
      ctx.strokeStyle = '#6E4730';
      ctx.lineWidth = 6;
      ctx.strokeRect(760, 175, 140, 140);

      // Falling items
      for (const it of items) {
        if (it.type === 'coal') {
          ctx.fillStyle = '#202020';
          ctx.fillRect(it.x - 14, it.y - 12, 28, 24);
          ctx.fillStyle = '#D9383A';
          ctx.fillRect(it.x + 12, it.y - 18, 4, 10);
        } else if (it.type === 'cookie') {
          ctx.fillStyle = '#B86B35';
          ctx.beginPath();
          ctx.arc(it.x, it.y, 15, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#F7F1E8';
          ctx.fillRect(it.x - 5, it.y - 4, 3, 3);
          ctx.fillRect(it.x + 2, it.y - 4, 3, 3);
        } else if (it.type === 'mallow') {
          ctx.fillStyle = '#F7F1E8';
          ctx.fillRect(it.x - 12, it.y - 12, 24, 24);
          ctx.strokeStyle = '#C9DCF0';
          ctx.strokeRect(it.x - 12, it.y - 12, 24, 24);
        } else {
          ctx.fillStyle = '#D9383A';
          ctx.beginPath();
          ctx.arc(it.x, it.y, 13, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#F7F1E8';
          ctx.fillRect(it.x - 10, it.y - 2, 20, 4);
        }
      }

      // Baker & Tray
      ctx.fillStyle = '#F7F1E8';
      ctx.fillRect(playerX - 20, 360, 40, 22); // Chef hat
      ctx.fillStyle = '#F2C6A0';
      ctx.fillRect(playerX - 16, 382, 32, 24); // Face
      ctx.fillStyle = '#202020';
      ctx.fillRect(playerX - 8, 390, 4, 4);
      ctx.fillRect(playerX + 4, 390, 4, 4);

      // Wooden tray
      ctx.fillStyle = '#B68A48';
      ctx.fillRect(playerX - playerW / 2, 408, playerW, 20);
      ctx.strokeStyle = '#3D2428';
      ctx.lineWidth = 3;
      ctx.strokeRect(playerX - playerW / 2, 408, playerW, 20);

      activeRAF = requestAnimationFrame(loop);
    }

    activeRAF = requestAnimationFrame(loop);
  }

  // ---------------------------------------------------------
  // 10. LEVEL 2: TOY WORKSHOP (Memory Match -> Stamp E)
  // ---------------------------------------------------------
  function startWorkshopGame() {
    const ctx = els.workshopCanvas.getContext('2d');
    const grid = $('memory-grid');
    grid.innerHTML = '';

    const toys = [
      { id: 'bear', icon: '🧸', name: 'Teddy Bear' },
      { id: 'train', icon: '🚂', name: 'Wood Train' },
      { id: 'nut', icon: '💂', name: 'Nutcracker' },
      { id: 'horse', icon: '🐴', name: 'Rock Horse' },
      { id: 'gear', icon: '⚙️', name: 'Gold Gears' },
      { id: 'bot', icon: '🤖', name: 'Tin Robot' }
    ];

    const deck = [...toys, ...toys].sort(() => Math.random() - 0.5);
    let flipped = [];
    let matchedCount = 0;
    let lockBoard = false;
    let timeLeft = 45;
    let lastTs = performance.now();

    deck.forEach((toy) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'memory-card';
      btn.dataset.toy = toy.id;
      btn.innerHTML = `
        <span class="card-back">❄</span>
        <span class="card-front">
          <span class="card-icon">${toy.icon}</span>
          <span class="card-name">${toy.name}</span>
        </span>
      `;
      btn.addEventListener('click', () => {
        if (state.paused || lockBoard || btn.classList.contains('flipped') || btn.classList.contains('matched')) return;
        sfx.click();
        btn.classList.add('flipped');
        flipped.push(btn);

        if (flipped.length === 2) {
          lockBoard = true;
          const [a, b] = flipped;
          if (a.dataset.toy === b.dataset.toy) {
            a.classList.add('matched');
            b.classList.add('matched');
            matchedCount++;
            sfx.good();
            flipped = [];
            lockBoard = false;
            if (matchedCount === 6) {
              setTimeout(() => finishLevel(true), 350);
            }
          } else {
            setTimeout(() => {
              a.classList.remove('flipped');
              b.classList.remove('flipped');
              flipped = [];
              lockBoard = false;
            }, 650);
          }
        }
      });
      grid.appendChild(btn);
    });

    function loop(ts) {
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;

      if (!state.paused) {
        timeLeft -= dt;
        if (timeLeft <= 0) {
          finishLevel(false, `Matched ${matchedCount}/6 toy pairs. Try again!`);
          return;
        }
      }

      els.statPrimary.textContent = `PAIRS MATCHED: ${matchedCount} / 6`;
      els.statSecondary.textContent = `TIME LEFT: ${formatTime(timeLeft)}`;

      // Cozy wooden workshop background
      ctx.fillStyle = '#332017';
      ctx.fillRect(0, 0, 960, 540);
      ctx.fillStyle = '#4B2F21';
      ctx.fillRect(0, 410, 960, 130);
      // Window
      ctx.fillStyle = '#182947';
      ctx.fillRect(790, 150, 130, 180);
      ctx.strokeStyle = '#6E4730';
      ctx.lineWidth = 6;
      ctx.strokeRect(790, 150, 130, 180);

      activeRAF = requestAnimationFrame(loop);
    }

    activeRAF = requestAnimationFrame(loop);
  }

  // ---------------------------------------------------------
  // 11. LEVEL 3: SNOWY POST OFFICE (Letter Sorter -> Stamp R)
  // ---------------------------------------------------------
  function startPostOfficeGame() {
    const ctx = els.postCanvas.getContext('2d');
    const goal = 12;
    let sorted = 0;
    let timeLeft = 25;
    let currentSeal = Math.random() < 0.5 ? 'gold' : 'burgundy';
    let animDir = 0; // -1 left, 1 right
    let animProgress = 0;
    let lastTs = performance.now();

    const callout = $('post-callout');
    const btnGold = $('btn-sort-gold');
    const btnBurg = $('btn-sort-burgundy');

    function updateCallout() {
      callout.textContent = currentSeal === 'gold'
        ? '✦ GOLD SEAL DETECTED! (SORT LEFT) ✦'
        : '✦ BURGUNDY SEAL DETECTED! (SORT RIGHT) ✦';
    }
    updateCallout();

    function handleSort(choice) {
      if (state.paused || animDir !== 0) return;
      if (choice === currentSeal) {
        sorted++;
        sfx.good();
        animDir = choice === 'gold' ? -1 : 1;
        animProgress = 0;
        if (sorted >= goal) {
          els.statPrimary.textContent = `SORTED: ${sorted} / ${goal} LETTERS`;
          setTimeout(() => finishLevel(true), 220);
        }
      } else {
        timeLeft = Math.max(1, timeLeft - 1.5);
        sfx.bad();
        showToast('Wrong mailbag! (-1.5s)');
      }
    }

    const onGold = () => handleSort('gold');
    const onBurg = () => handleSort('burgundy');
    const onKey = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') handleSort('gold');
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') handleSort('burgundy');
    };

    btnGold.addEventListener('click', onGold);
    btnBurg.addEventListener('click', onBurg);
    window.addEventListener('keydown', onKey);

    activeCleanup = () => {
      btnGold.removeEventListener('click', onGold);
      btnBurg.removeEventListener('click', onBurg);
      window.removeEventListener('keydown', onKey);
    };

    function loop(ts) {
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;

      if (!state.paused) {
        timeLeft -= dt;
        if (timeLeft <= 0) {
          finishLevel(false, `Sorted ${sorted}/${goal} letters. Try again!`);
          return;
        }
        if (animDir !== 0) {
          animProgress += dt * 5;
          if (animProgress >= 1) {
            animDir = 0;
            animProgress = 0;
            currentSeal = Math.random() < 0.5 ? 'gold' : 'burgundy';
            updateCallout();
          }
        }
      }

      els.statPrimary.textContent = `SORTED: ${sorted} / ${goal} LETTERS`;
      els.statSecondary.textContent = `TIME: ${formatTime(timeLeft)}`;

      // Post office counter backdrop
      ctx.fillStyle = '#2B2226';
      ctx.fillRect(0, 0, 960, 540);
      ctx.fillStyle = '#6E4730';
      ctx.fillRect(190, 290, 580, 200);

      // Left Gold Mailbag
      ctx.fillStyle = '#B68A48';
      ctx.fillRect(45, 290, 130, 165);
      ctx.fillStyle = '#FFD166';
      ctx.fillRect(55, 250, 110, 34);
      ctx.fillStyle = '#202020';
      ctx.font = 'bold 14px monospace';
      ctx.fillText('GOLD SEALS', 68, 272);

      // Right Burgundy Mailbag
      ctx.fillStyle = '#7A1F2B';
      ctx.fillRect(785, 290, 130, 165);
      ctx.fillStyle = '#E8D9B9';
      ctx.fillRect(795, 250, 110, 34);
      ctx.fillStyle = '#3D2428';
      ctx.fillText('BURGUNDY', 810, 272);

      // Active Envelope
      const ex = 480 + animDir * animProgress * 320;
      const ey = 355 - Math.sin(animProgress * Math.PI) * 35;

      ctx.fillStyle = '#F7F1E8';
      ctx.fillRect(ex - 95, ey - 55, 190, 110);
      ctx.strokeStyle = '#B68A48';
      ctx.lineWidth = 4;
      ctx.strokeRect(ex - 95, ey - 55, 190, 110);

      // Envelope flap
      ctx.beginPath();
      ctx.moveTo(ex - 95, ey - 55);
      ctx.lineTo(ex, ey + 6);
      ctx.lineTo(ex + 95, ey - 55);
      ctx.stroke();

      // Wax Seal
      ctx.fillStyle = currentSeal === 'gold' ? '#FFD166' : '#8F1D2C';
      ctx.beginPath();
      ctx.arc(ex, ey + 6, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#202020';
      ctx.lineWidth = 2;
      ctx.stroke();

      activeRAF = requestAnimationFrame(loop);
    }

    activeRAF = requestAnimationFrame(loop);
  }

  // ---------------------------------------------------------
  // 12. LEVEL 4: CAROL BELL TOWER (Simon Says -> Stamp R)
  // ---------------------------------------------------------
  function startBellTowerGame() {
    const ctx = els.towerCanvas.getContext('2d');
    const bellBtns = Array.from(document.querySelectorAll('#bell-row .bell-btn'));
    const statusEl = $('bell-status');

    const totalRounds = 4;
    let round = 1;
    let sequence = [];
    let playerIdx = 0;
    let acceptingInput = false;
    let timeouts = [];

    function schedule(fn, ms) {
      const id = setTimeout(fn, ms);
      timeouts.push(id);
    }

    function flashBell(idx, dur = 360) {
      const btn = bellBtns[idx];
      btn.classList.add('lit');
      sfx.bell(idx);
      schedule(() => btn.classList.remove('lit'), dur);
    }

    function startRound() {
      acceptingInput = false;
      playerIdx = 0;
      sequence = [];
      const len = round + 1; // Rounds 1..4 -> lengths 2, 3, 4, 5
      for (let i = 0; i < len; i++) {
        sequence.push(Math.floor(Math.random() * 4));
      }

      els.statPrimary.textContent = `ROUND: ${round} / ${totalRounds}`;
      els.statSecondary.textContent = `NOTES: ${len}`;
      statusEl.textContent = '★ WATCH & LISTEN TO THE CHIME! ★';

      sequence.forEach((bellIdx, step) => {
        schedule(() => flashBell(bellIdx, 340), 550 + step * 520);
      });

      schedule(() => {
        acceptingInput = true;
        statusEl.textContent = '★ YOUR TURN! REPEAT THE CHIME! ★';
      }, 550 + sequence.length * 520 + 150);
    }

    function handleBellPress(idx) {
      if (state.paused || !acceptingInput) return;
      flashBell(idx, 240);

      if (idx === sequence[playerIdx]) {
        playerIdx++;
        if (playerIdx >= sequence.length) {
          acceptingInput = false;
          if (round >= totalRounds) {
            schedule(() => finishLevel(true), 450);
          } else {
            round++;
            statusEl.textContent = '✦ PERFECT MELODY! NEXT ROUND... ✦';
            schedule(startRound, 800);
          }
        }
      } else {
        acceptingInput = false;
        sfx.bad();
        statusEl.textContent = 'OOPS! WATCH THIS ROUND AGAIN...';
        schedule(startRound, 900);
      }
    }

    const listeners = bellBtns.map((btn, idx) => {
      const fn = () => handleBellPress(idx);
      btn.addEventListener('click', fn);
      return [btn, fn];
    });

    const onKey = (e) => {
      const map = { a: 0, b: 1, c: 2, d: 3, 1: 0, 2: 1, 3: 2, 4: 3 };
      const k = e.key.toLowerCase();
      if (k in map) handleBellPress(map[k]);
    };
    window.addEventListener('keydown', onKey);

    activeCleanup = () => {
      timeouts.forEach(clearTimeout);
      listeners.forEach(([btn, fn]) => btn.removeEventListener('click', fn));
      window.removeEventListener('keydown', onKey);
    };

    // Draw Stone Bell Tower backdrop
    ctx.fillStyle = '#1C2538';
    ctx.fillRect(0, 0, 960, 540);
    ctx.fillStyle = '#0F182B';
    ctx.beginPath();
    ctx.arc(480, 290, 175, Math.PI, 0);
    ctx.lineTo(655, 440);
    ctx.lineTo(305, 440);
    ctx.closePath();
    ctx.fill();
    // Wooden beam
    ctx.fillStyle = '#5C3A21';
    ctx.fillRect(100, 175, 760, 22);

    startRound();
  }

  // ---------------------------------------------------------
  // 13. LEVEL 5: WINTER LODGE (Gift Ribbon Timing -> Stamp Y)
  // ---------------------------------------------------------
  function startWinterLodgeGame() {
    const ctx = els.lodgeCanvas.getContext('2d');
    const pointer = $('timing-pointer');
    const callout = $('lodge-callout');
    const btnTie = $('btn-tie-ribbon');

    const goal = 3;
    let tied = 0;
    let timeLeft = 25;
    let pos = 10;      // 0..100 %
    let dir = 1;
    let speed = 78;    // % per second
    let lastTs = performance.now();

    function attemptTie() {
      if (state.paused) return;
      if (pos >= 36 && pos <= 64) {
        tied++;
        speed += 24;
        sfx.good();
        callout.textContent = '★ PERFECT TIE! ★';
        if (tied >= goal) {
          els.statPrimary.textContent = `GIFTS TIED: ${tied} / ${goal}`;
          setTimeout(() => finishLevel(true), 300);
        }
      } else {
        sfx.bad();
        callout.textContent = 'MISSED! AIM FOR THE GOLD ZONE!';
      }
    }

    const onKey = (e) => {
      if (e.code === 'Space') {
        e.preventDefault();
        attemptTie();
      }
    };

    btnTie.addEventListener('click', attemptTie);
    window.addEventListener('keydown', onKey);

    activeCleanup = () => {
      btnTie.removeEventListener('click', attemptTie);
      window.removeEventListener('keydown', onKey);
    };

    function loop(ts) {
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;

      if (!state.paused) {
        timeLeft -= dt;
        if (timeLeft <= 0) {
          finishLevel(false, `Tied ${tied}/${goal} gifts. Try again!`);
          return;
        }
        pos += dir * speed * dt;
        if (pos >= 96) { pos = 96; dir = -1; }
        if (pos <= 4) { pos = 4; dir = 1; }
        pointer.style.left = `${pos}%`;
      }

      els.statPrimary.textContent = `GIFTS TIED: ${tied} / ${goal}`;
      els.statSecondary.textContent = `TIME: ${formatTime(timeLeft)}`;

      // Cozy Winter Lodge backdrop
      ctx.fillStyle = '#2F1D18';
      ctx.fillRect(0, 0, 960, 540);
      // Table
      ctx.fillStyle = '#6E4730';
      ctx.fillRect(140, 310, 680, 190);

      // Fireplace glow on left
      ctx.fillStyle = '#FF9F1C';
      ctx.beginPath();
      ctx.arc(150, 260, 48, Math.PI, 0);
      ctx.fill();

      // Central Luxury Gift Box
      ctx.fillStyle = '#8F1D2C';
      ctx.fillRect(420, 215, 120, 115);
      ctx.strokeStyle = '#3D2428';
      ctx.lineWidth = 4;
      ctx.strokeRect(420, 215, 120, 115);

      // Golden Ribbon (lights up more with each gift tied)
      ctx.fillStyle = '#FFD166';
      ctx.fillRect(470, 215, 20, 115);
      ctx.fillRect(420, 262, 120, 20);
      // Bow
      ctx.beginPath();
      ctx.ellipse(462, 205, 18, 10, -0.4, 0, Math.PI * 2);
      ctx.ellipse(498, 205, 18, 10, 0.4, 0, Math.PI * 2);
      ctx.fill();

      activeRAF = requestAnimationFrame(loop);
    }

    activeRAF = requestAnimationFrame(loop);
  }

  // ---------------------------------------------------------
  // 14. SCREEN 4: GRAND CHRISTMAS TREE FINALE (3-STAGE SEQUENCE)
  // ---------------------------------------------------------
  function startFinaleSequence() {
    const ctx = els.finaleCanvas.getContext('2d');
    const flakes = makeSnowflakes(65);
    const confetti = [];
    state.finaleStage = 1;

    // Record journey completion time
    if (state.journeyStartTime) {
      const elapsed = (Date.now() - state.journeyStartTime) / 1000;
      saveLeaderboardScore(elapsed);
      state.journeyStartTime = null;
    }

    // Reset finale DOM elements
    els.flyingStamps.forEach((el) => el.classList.remove('pop-in'));
    els.finaleWish.classList.remove('show');
    els.finalePrizeCard.classList.add('hidden');
    els.finalePrizeCard.classList.remove('reveal');

    function spawnConfetti(count) {
      const cols = ['#FFD166', '#E8D9B9', '#D9383A', '#9CC2E5', '#F7F1E8'];
      for (let i = 0; i < count; i++) {
        confetti.push({
          x: 480 + (Math.random() - 0.5) * 420,
          y: 260 + (Math.random() - 0.5) * 120,
          vx: (Math.random() - 0.5) * 5,
          vy: -2 - Math.random() * 5,
          col: cols[i % cols.length],
          size: 4 + Math.random() * 4
        });
      }
    }

    // STAGE 1: Stamps pop 1-by-1 out of the top holder to form "MERRY"
    els.flyingStamps.forEach((stampEl, i) => {
      finaleTimers.push(setTimeout(() => {
        els.stampSlots[i].classList.add('popped');
        stampEl.classList.add('pop-in');
        sfx.stampPop(i);
      }, 450 + i * 380));
    });

    // STAGE 2: Cursive italic "Merry Christmas!" wish appears
    finaleTimers.push(setTimeout(() => {
      state.finaleStage = 2;
      els.finaleWish.classList.add('show');
      sfx.fanfare();
      spawnConfetti(60);
    }, 450 + 5 * 380 + 250));

    // STAGE 3: Gift box at base of tree opens & Prize bursts out
    finaleTimers.push(setTimeout(() => {
      state.finaleStage = 3;
      els.finalePrizeCard.classList.remove('hidden');
      els.finalePrizeCard.classList.add('reveal');
      sfx.win();
      spawnConfetti(80);
    }, 450 + 5 * 380 + 2400));

    function render(t) {
      // Starry night sky
      const grad = ctx.createLinearGradient(0, 0, 0, 540);
      grad.addColorStop(0, '#0B1226');
      grad.addColorStop(0.7, '#1B2D52');
      grad.addColorStop(1, '#2D4066');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 960, 540);

      // Snowy ground
      ctx.fillStyle = '#D5E5F5';
      ctx.fillRect(0, 405, 960, 135);

      // Side cottages
      drawPixelCottage(ctx, 135, 385, '#4A242B', true, 1.0);
      drawPixelCottage(ctx, 825, 385, '#4A242B', true, 1.0);

      // Giant Grand Christmas Tree
      drawPixelTree(ctx, 480, 425, 3.6, true, t);

      // Gift boxes at bottom of tree
      ctx.fillStyle = '#B68A48';
      ctx.fillRect(365, 420, 48, 38);
      ctx.fillRect(548, 420, 48, 38);

      // Center Grand Gift Box (opens in Stage 3 with golden light rays!)
      if (state.finaleStage >= 3) {
        ctx.fillStyle = 'rgba(255, 209, 102, 0.32)';
        ctx.beginPath();
        ctx.moveTo(440, 420);
        ctx.lineTo(310, 140);
        ctx.lineTo(650, 140);
        ctx.lineTo(520, 420);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#8F1D2C';
      ctx.fillRect(442, 415, 76, 56);
      ctx.fillStyle = '#FFD166';
      ctx.fillRect(474, 415, 12, 56);

      // Confetti
      for (const c of confetti) {
        c.x += c.vx;
        c.y += c.vy;
        c.vy += 0.12;
        ctx.fillStyle = c.col;
        ctx.fillRect(c.x, c.y, c.size, c.size);
      }

      updateAndDrawSnow(ctx, flakes);
      activeRAF = requestAnimationFrame(render);
    }

    activeRAF = requestAnimationFrame(render);
  }

  // ---------------------------------------------------------
  // 15. EVENT WIRING & INITIALIZATION
  // ---------------------------------------------------------
  els.btnAudio.addEventListener('click', () => {
    state.soundOn = !state.soundOn;
    els.btnAudio.setAttribute('aria-pressed', String(state.soundOn));
    if (state.soundOn) sfx.click();
  });

  els.btnStart.addEventListener('click', () => {
    sfx.click();
    if (!state.journeyStartTime) state.journeyStartTime = Date.now();
    switchScreen('map');
  });

  els.btnHowto.addEventListener('click', () => {
    sfx.click();
    els.modalHowto.classList.remove('hidden');
  });
  els.btnCloseHowto.addEventListener('click', () => {
    sfx.click();
    els.modalHowto.classList.add('hidden');
  });

  els.btnLeaderboard.addEventListener('click', () => {
    sfx.click();
    renderLeaderboard();
    els.modalLb.classList.remove('hidden');
  });
  els.btnCloseLb.addEventListener('click', () => {
    sfx.click();
    els.modalLb.classList.add('hidden');
  });

  els.btnBackTitle.addEventListener('click', () => {
    sfx.click();
    switchScreen('title');
  });

  els.btnBackMap.addEventListener('click', () => {
    sfx.click();
    switchScreen('map');
  });

  // Map Node Clicks
  for (let i = 1; i <= 5; i++) {
    els.mapNodes[i].addEventListener('click', () => {
      sfx.click();
      launchLevel(i);
    });
  }

  els.mapNodes.finale.addEventListener('click', () => {
    if (state.completed.size >= 5) {
      sfx.click();
      switchScreen('finale');
    } else {
      sfx.bad();
      showToast(`Collect all 5 stamps first! (${state.completed.size}/5)`);
    }
  });

  // Pause Modal Controls
  els.btnPause.addEventListener('click', () => {
    sfx.click();
    state.paused = true;
    els.modalPause.classList.remove('hidden');
  });
  els.btnResume.addEventListener('click', () => {
    sfx.click();
    state.paused = false;
    els.modalPause.classList.add('hidden');
  });
  els.btnRestartLevel.addEventListener('click', () => {
    sfx.click();
    els.modalPause.classList.add('hidden');
    launchLevel(state.currentLevel);
  });
  els.btnPauseMap.addEventListener('click', () => {
    sfx.click();
    switchScreen('map');
  });

  // Finale Actions
  els.btnCopyCode.addEventListener('click', () => {
    sfx.click();
    const code = els.promoCodeText.textContent.trim();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code).then(() => showToast(`Copied "${code}"!`));
    } else {
      showToast(`Promo Code: ${code}`);
    }
  });

  els.btnPlayAgain.addEventListener('click', () => {
    sfx.click();
    state.completed.clear();
    state.unlockedLevel = 1;
    state.journeyStartTime = Date.now();
    switchScreen('map');
  });

  // Boot the game on the Title Screen
  switchScreen('title');
})();
