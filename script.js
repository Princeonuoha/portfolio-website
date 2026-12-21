// ---------- Theme toggle ----------
const root = document.documentElement;
document.getElementById('themeBtn').addEventListener('click', () => {
  const next = root.dataset.theme === 'light' ? 'dark' : 'light';
  root.dataset.theme = next;
  try { localStorage.setItem('theme', next); } catch (e) {}
  draw();
});

// ---------- Network background: drifting nodes linked like a cluster ----------
const canvas = document.getElementById('net');
const ctx = canvas.getContext('2d');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let nodes = [];
const LINK = 150;

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = innerWidth * dpr;
  canvas.height = innerHeight * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const count = Math.min(90, Math.round((innerWidth * innerHeight) / 16000));
  nodes = Array.from({ length: count }, (_, i) => ({
    x: Math.random() * innerWidth,
    y: Math.random() * innerHeight,
    vx: (Math.random() - 0.5) * 0.25,
    vy: (Math.random() - 0.5) * 0.25,
    r: Math.random() * 1.4 + 0.8,
    hot: i % 9 === 0,
    t: Math.random() * Math.PI * 2,
  }));
  draw();
}

function draw() {
  const cs = getComputedStyle(root);
  const rgb = cs.getPropertyValue('--node').trim();
  const acc = cs.getPropertyValue('--node-accent').trim();
  ctx.clearRect(0, 0, innerWidth, innerHeight);
  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[i];
    for (let k = i + 1; k < nodes.length; k++) {
      const b = nodes[k];
      const dx = a.x - b.x, dy = a.y - b.y;
      const d = Math.hypot(dx, dy);
      if (d < LINK) {
        const alpha = (1 - d / LINK) * 0.18;
        ctx.strokeStyle = (a.hot || b.hot) ? `rgba(${acc},${alpha * 1.6})` : `rgba(${rgb},${alpha})`;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
    }
  }
  for (const n of nodes) {
    const pulse = n.hot ? 0.55 + 0.45 * Math.sin(n.t) : 1;
    ctx.fillStyle = n.hot ? `rgba(${acc},${0.9 * pulse})` : `rgba(${rgb},0.35)`;
    ctx.beginPath(); ctx.arc(n.x, n.y, n.hot ? n.r + 1 : n.r, 0, Math.PI * 2); ctx.fill();
  }
}

function tick() {
  for (const n of nodes) {
    n.x += n.vx; n.y += n.vy; n.t += 0.03;
    if (n.x < -20) n.x = innerWidth + 20; else if (n.x > innerWidth + 20) n.x = -20;
    if (n.y < -20) n.y = innerHeight + 20; else if (n.y > innerHeight + 20) n.y = -20;
  }
  draw();
  requestAnimationFrame(tick);
}

addEventListener('resize', resize);
resize();
if (!reduceMotion) requestAnimationFrame(tick);

// ---------- Reveal on scroll ----------
const io = new IntersectionObserver((entries) => {
  entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
}, { threshold: 0.12 });
document.querySelectorAll('.reveal').forEach((el) => io.observe(el));

// ---------- Active nav state ----------
const navLinks = [...document.querySelectorAll('.nav-btn')].filter((a) => (a.getAttribute('href') || '').startsWith('#'));
const sections = navLinks.map((a) => document.querySelector(a.getAttribute('href')));
const navIO = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (!e.isIntersecting) return;
    navLinks.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === '#' + e.target.id));
  });
}, { rootMargin: '-45% 0px -50% 0px' });
sections.forEach((s) => s && navIO.observe(s));

// ---------- Architecture diagrams: trace path on hover ----------
document.querySelectorAll('[data-flow]').forEach((diagram) => {
  const rows = [...diagram.querySelectorAll('.d-row')];
  diagram.querySelectorAll('.node').forEach((node) => {
    node.addEventListener('mouseenter', () => {
      const idx = rows.indexOf(node.closest('.d-row'));
      rows.forEach((row, i) => {
        row.querySelectorAll('.node').forEach((n) => n.classList.toggle('lit', i < idx ? !n.classList.contains('alt') : n === node));
      });
    });
  });
  diagram.addEventListener('mouseleave', () => diagram.querySelectorAll('.lit').forEach((n) => n.classList.remove('lit')));
});

// ---------- Quick contact panel (only if present) ----------
const chatBtn = document.getElementById('chatBtn');
const chatPanel = document.getElementById('chatPanel');
if (chatBtn && chatPanel) {
  chatBtn.addEventListener('click', () => {
    const open = chatPanel.hidden;
    chatPanel.hidden = !open;
    chatBtn.setAttribute('aria-expanded', String(open));
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { chatPanel.hidden = true; chatBtn.setAttribute('aria-expanded', 'false'); } });
}

const yearEl = document.getElementById('year');
if (yearEl) yearEl.textContent = new Date().getFullYear();

// Language switch (homepage): elements carry German text in data-de
(() => {
  const btns = document.querySelectorAll('.lang-toggle [data-lang]');
  if (!btns.length) return;
  const els = document.querySelectorAll('[data-de]');
  els.forEach(el => { el.dataset.en = el.innerHTML; });
  const apply = (lang) => {
    els.forEach(el => { el.innerHTML = lang === 'de' ? el.dataset.de : el.dataset.en; });
    document.documentElement.lang = lang;
    btns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
  };
  let lang = null;
  try { lang = localStorage.getItem('lang'); } catch (e) {}
  if (!lang) lang = (navigator.language || '').toLowerCase().startsWith('de') ? 'de' : 'en';
  if (lang === 'de') apply('de');
  btns.forEach(b => b.addEventListener('click', () => {
    apply(b.dataset.lang);
    try { localStorage.setItem('lang', b.dataset.lang); } catch (e) {}
  }));
})();

// Header: hide on scroll down, show on scroll up or near the top
(() => {
  const bar = document.querySelector('.topbar');
  if (!bar) return;
  let last = window.scrollY, ticking = false;
  const update = () => {
    const y = window.scrollY, d = y - last;
    if (y < 80 || bar.contains(document.activeElement) && document.activeElement !== document.body) bar.classList.remove('is-hidden');
    else if (d > 6) bar.classList.add('is-hidden');
    else if (d < -6) bar.classList.remove('is-hidden');
    if (Math.abs(d) > 6 || y < 80) last = y;
    ticking = false;
  };
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  bar.addEventListener('focusin', () => bar.classList.remove('is-hidden'));
})();
