(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Mobile menu
  const menuBtn = document.getElementById('menuBtn');
  const mnav = document.getElementById('mnav');
  if (menuBtn && mnav) {
    const setMenu = open => {
      document.body.classList.toggle('menu-open', open);
      menuBtn.setAttribute('aria-expanded', open);
      menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    };
    menuBtn.addEventListener('click', () => setMenu(!document.body.classList.contains('menu-open')));
    mnav.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setMenu(false)));
    addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });
    addEventListener('resize', () => { if (innerWidth > 860) setMenu(false); });
  }

  // Reveal on scroll: starts as the top of an element passes 92% of the screen, so tall blocks never wait
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { threshold: 0, rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll('.rv').forEach(el => io.observe(el));

  // Count-up numbers
  const co = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    co.unobserve(e.target);
    const el = e.target, end = +el.dataset.count;
    if (reduce) { el.textContent = end; return; }
    const t0 = performance.now();
    const step = t => {
      const p = Math.min((t - t0) / 1500, 1);
      el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }), { threshold: .6 });
  document.querySelectorAll('[data-count]').forEach(el => co.observe(el));

  // Homepage: word-by-word manifesto
  const m = document.getElementById('manifesto');
  let spans = [];
  if (m) {
    const words = [];
    m.childNodes.forEach(n => {
      if (n.nodeType === 3) {
        n.textContent.split(/(\s+)/).forEach(t => {
          if (!t) return;
          if (/^\s+$/.test(t)) words.push(document.createTextNode(t));
          else { const s = document.createElement('span'); s.textContent = t; words.push(s); }
        });
      } else {
        const s = document.createElement('span'); s.textContent = n.textContent; s.classList.add('g'); words.push(s);
      }
    });
    m.textContent = ''; words.forEach(w => m.appendChild(w));
    spans = [...m.querySelectorAll('span')];
  }

  // Homepage: scroll-scaling showcase
  const frame = document.getElementById('frame');
  const over = document.getElementById('over');
  const show = document.querySelector('.showcase');

  // Screen height, updated only when the width changes. On phones the address bar showing and hiding
  // changes innerHeight mid-scroll, which would make the scroll effects jump.
  let vh = innerHeight, vw = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== vw) { vw = innerWidth; vh = innerHeight; } schedule(); });

  let lastScale = -1, lastLit = -1;
  function onScroll() {
    ticking = false;
    if (show && frame && !reduce) {
      const r = show.getBoundingClientRect();
      if (r.bottom > 0 && r.top < vh) {
        const total = show.offsetHeight - vh;
        const p = Math.min(Math.max(-r.top / (total * .7), 0), 1);
        const e = 1 - Math.pow(1 - p, 2);
        const base = vw < 860 ? .86 : .62;
        const scale = Math.round((base + (1 - base) * e) * 1000) / 1000;
        if (scale !== lastScale) {
          lastScale = scale;
          frame.style.transform = `scale(${scale})`;
          // Corner radius in whole pixels: repaints only when it visibly changes
          frame.style.borderRadius = `${Math.round(36 * (1 - e))}px`;
        }
        if (over) over.classList.toggle('on', p > .55);
        frame.classList.toggle('txt', p > .55);
      }
    }
    if (m && spans.length) {
      const mr = m.getBoundingClientRect();
      const mp = reduce ? 1 : Math.min(Math.max((vh * .85 - mr.top) / (mr.height + vh * .35), 0), 1);
      const lit = Math.round(spans.length * mp);
      if (lit !== lastLit) {
        lastLit = lit;
        spans.forEach((s, i) => s.classList.toggle('lit', i < lit));
      }
    }
  }
  // At most one update per frame, however many scroll events the browser fires
  let ticking = false;
  function schedule() { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }
  if (show || m) {
    addEventListener('scroll', schedule, { passive: true });
    onScroll();
  }

  // Division pages: local nav shadow + active link
  const lnav = document.querySelector('.lnav');
  if (lnav) {
    const links = [...lnav.querySelectorAll('.lnav-links a[href^="#"]')];
    const secs = links.map(a => document.querySelector(a.getAttribute('href'))).filter(Boolean);
    let busy = false, last;
    const upd = () => {
      busy = false;
      lnav.classList.toggle('stuck', scrollY > 60);
      let cur = null;
      secs.forEach(s => { if (s.getBoundingClientRect().top < 160) cur = s.id; });
      if (cur === last) return;
      last = cur;
      links.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + cur));
    };
    addEventListener('scroll', () => { if (!busy) { busy = true; requestAnimationFrame(upd); } }, { passive: true });
    upd();
  }

  // Division pages: demo enquiry form (concept only — nothing is sent)
  const form = document.getElementById('enquiryForm');
  if (form) {
    form.addEventListener('submit', e => {
      e.preventDefault();
      let ok = true;
      form.querySelectorAll('[required]').forEach(f => {
        const bad = f.type === 'checkbox' ? !f.checked : !f.value.trim() || (f.type === 'email' && !/^\S+@\S+\.\S+$/.test(f.value));
        f.closest('.field').classList.toggle('err', bad);
        if (bad) ok = false;
      });
      if (!ok) { form.querySelector('.err input, .err select, .err textarea')?.focus(); return; }
      form.classList.add('sent');
      document.getElementById('formThanks').focus();
    });
    form.querySelectorAll('input,select,textarea').forEach(f =>
      f.addEventListener('input', () => f.closest('.field')?.classList.remove('err')));
  }
})();
