// Menu mobilne – otwieranie / zamykanie
// 26.11: na Stronie Głównej menu mobilne na cały ekran (Figma 3445:8281) – własny przycisk zamknięcia [data-nav-close],
// blokada przewijania strony, Esc zamyka, fokus wraca na przycisk menu.
const IS_EN = document.documentElement.lang === 'en'; // 30.11 – wersja angielska w /en/
const toggle = document.querySelector('.nav__toggle');
const menu = document.getElementById('nav-menu');

if (toggle && menu) {
  const closeBtn = menu.querySelector('[data-nav-close]');
  const setOpen = (open) => {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? (IS_EN ? 'Close menu' : 'Zamknij menu') : (IS_EN ? 'Open menu' : 'Otwórz menu'));
    menu.classList.toggle('is-open', open);
    if (closeBtn) {
      document.documentElement.classList.toggle('has-nav-open', open);
      if (open) closeBtn.focus({ preventScroll: true });
    }
  };
  toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
  if (closeBtn) {
    closeBtn.addEventListener('click', () => { setOpen(false); toggle.focus({ preventScroll: true }); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && menu.classList.contains('is-open')) { setOpen(false); toggle.focus({ preventScroll: true }); }
    });
    // po powiększeniu okna do wersji web menu nie może zostać otwarte
    window.matchMedia('(min-width: 721px)').addEventListener('change', (e) => { if (e.matches) setOpen(false); });
  }

  menu.querySelectorAll('a').forEach((link) =>
    link.addEventListener('click', () => setOpen(false))
  );
}

// Case study – slider „przed / po” (Decyzja II): strzałki przełączają zdjęcia i opis (w pętli)
document.querySelectorAll('[data-ba-slider]').forEach((slider) => {
  const slides = [...slider.querySelectorAll('[data-slide]')];
  let current = slides.findIndex((s) => !s.hidden);

  const show = (requested, focusSelector) => {
    // pętla: po ostatnim slajdzie wraca do pierwszego i odwrotnie
    const index = (requested + slides.length) % slides.length;
    slides[current].hidden = true;
    slides[index].hidden = false;
    current = index;
    // na mobile nowy slajd zaczyna się od zdjęcia „Przed”; fokus zostaje na tej samej strzałce
    const images = slides[index].querySelector('.ba__images');
    if (images) images.scrollLeft = 0;
    const target = slides[index].querySelector(focusSelector);
    if (target) target.focus({ preventScroll: true });
  };

  slider.addEventListener('click', (event) => {
    if (event.target.closest('[data-prev]')) show(current - 1, '[data-prev]');
    else if (event.target.closest('[data-next]')) show(current + 1, '[data-next]');
  });
});

// Case study – nawigacja sekcji (sticky)
// • po przyklejeniu: przewijanie w dół – pasek widoczny, w górę – zwinięty do linii z akcentem (.is-collapsed)
// • aktywny link = sekcja, w której jesteśmy („Decyzje” obejmuje Decyzje I–III – atrybut data-sections)
// • mobile: pasek przesuwa się w bok, żeby aktywny link był widoczny
const caseNav = document.querySelector('.case-nav');
if (caseNav) {
  const bar = caseNav.querySelector('.case-nav__bar');
  const links = [...caseNav.querySelectorAll('.case-nav__link')];
  const targets = []; // [sekcja, link] w kolejności na stronie
  links.forEach((link) => {
    const ids = (link.dataset.sections || link.getAttribute('href').slice(1)).split(' ');
    ids.forEach((id) => {
      const section = document.getElementById(id);
      if (section) targets.push([section, link]);
    });
  });
  targets.sort((a, b) => (a[0].compareDocumentPosition(b[0]) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));

  let lastY = window.scrollY;
  let ticking = false;
  let clicked = null; // link kliknięty – ważny, dopóki użytkownik nie przewinie dalej (np. sekcja przy końcu strony)
  let clickY = null;
  let current = null;

  const setActive = (link) => {
    if (link === current) return;
    current = link;
    links.forEach((l) => {
      const on = l === link;
      l.classList.toggle('is-active', on);
      if (on) l.setAttribute('aria-current', 'true'); else l.removeAttribute('aria-current');
    });
    if (link && bar.scrollWidth > bar.clientWidth) {
      bar.scrollLeft = link.offsetLeft - parseFloat(getComputedStyle(bar).paddingLeft);
    }
  };

  const update = () => {
    ticking = false;
    const y = window.scrollY;
    const anchor = caseNav.previousElementSibling;
    const stuck = anchor ? anchor.getBoundingClientRect().bottom <= 0 : true;

    if (!stuck) caseNav.classList.remove('is-collapsed');
    else if (y < lastY - 4) caseNav.classList.add('is-collapsed');
    else if (y > lastY + 4) caseNav.classList.remove('is-collapsed');
    lastY = y;

    if (clicked) {
      if (clickY === null) clickY = y;                 // pozycja po skoku do sekcji
      else if (Math.abs(y - clickY) > 2) clicked = null; // użytkownik przewija dalej
    }
    if (clicked) { setActive(clicked); return; }
    // sekcja staje się aktywna, gdy jej górna krawędź dojdzie do dolnej krawędzi paska
    const line = caseNav.offsetHeight + 1;
    let active = null;
    targets.forEach(([section, link]) => {
      if (section.getBoundingClientRect().top <= line) active = link;
    });
    const atBottom = window.innerHeight + y >= document.documentElement.scrollHeight - 2;
    if (atBottom && targets.length) active = targets[targets.length - 1][1];
    setActive(active);
  };

  links.forEach((link) => link.addEventListener('click', () => { clicked = link; clickY = null; setActive(link); }));
  ['wheel', 'touchstart', 'keydown'].forEach((type) =>
    window.addEventListener(type, () => { clicked = null; }, { passive: true }));
  window.addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }, { passive: true });
  window.addEventListener('resize', update);
  update();
}

// Płynne przewijanie (ease-in-out, czas zależny od odległości: 600–1600 ms); przerywane kółkiem / dotykiem / klawiszem
const smoothScrollTo = (targetY) => {
  const startY = window.scrollY;
  const distance = targetY - startY;
  if (Math.abs(distance) < 1) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    window.scrollTo(0, targetY);
    return;
  }
  const duration = Math.min(1600, Math.max(600, Math.abs(distance) / 6)); // ok. 1,6 s z dołu strony 4F
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  let start = null;
  let cancelled = false;
  const cancel = () => { cancelled = true; };
  ['wheel', 'touchstart', 'keydown'].forEach((type) => window.addEventListener(type, cancel, { once: true, passive: true }));
  const step = (now) => {
    if (cancelled) return;
    if (start === null) start = now;
    const t = Math.min(1, (now - start) / duration);
    window.scrollTo(0, Math.round(startY + distance * easeInOut(t)));
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
};

// Przycisk „do góry” – płynny powrót na górę strony
document.querySelectorAll('[data-scroll-top]').forEach((btn) => {
  btn.addEventListener('click', (event) => {
    event.preventDefault();
    smoothScrollTo(0);
  });
});

// 30.11 (prośba Oli): na Stronie Głównej „Wybrane projekty” w nawigacji płynnie przewija do sekcji projektów
// (ta sama krzywa co przycisk „do góry”); adres dostaje #projekty bez skoku. Na innych stronach link działa jak dotąd.
document.querySelectorAll('a[href="#projekty"]').forEach((link) => {
  const target = document.getElementById('projekty');
  if (!target) return;
  link.addEventListener('click', (event) => {
    event.preventDefault();
    if (history.pushState) history.pushState(null, '', '#projekty');
    // menu mobilne zamyka się w swoim obsłudze kliknięcia – pozycję liczymy po zdjęciu blokady przewijania
    requestAnimationFrame(() => smoothScrollTo(Math.round(target.getBoundingClientRect().top + window.scrollY)));
  });
});

// Research (CTRL+) – kafle delikatnie podążają za kursorem z różną głębią (tylko web z myszą, wg nagrania Oli 01.11)
document.querySelectorAll('[data-parallax]').forEach((board) => {
  const web = window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 1201px)');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const items = [...board.querySelectorAll('[data-depth]')].map((el) => ({ el, depth: parseFloat(el.dataset.depth) || 0 }));
  const area = board.closest('section') || board;
  let tx = 0, ty = 0, x = 0, y = 0, raf = null;
  const render = () => {
    x += (tx - x) * 0.025; // 01.11: wolniej i delikatniej – kafle powoli „dopływają” za kursorem
    y += (ty - y) * 0.025;
    items.forEach(({ el, depth }) => { el.style.transform = `translate3d(${(x * depth).toFixed(2)}px, ${(y * depth).toFixed(2)}px, 0)`; });
    if (Math.abs(tx - x) > 0.001 || Math.abs(ty - y) > 0.001) raf = requestAnimationFrame(render);
    else raf = null;
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(render); };
  area.addEventListener('mousemove', (e) => {
    if (!web.matches || reduce.matches) return;
    const r = area.getBoundingClientRect();
    tx = ((e.clientX - r.left) / r.width - 0.5) * 2;   // -1 … 1
    ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
    kick();
  });
  area.addEventListener('mouseleave', () => { tx = 0; ty = 0; kick(); });
  web.addEventListener('change', () => { if (!web.matches) { tx = ty = x = y = 0; items.forEach(({ el }) => { el.style.transform = ''; }); } });
});

// „Case Study w pigułce” (case study + Strona Główna) – na webie drawer z prawej (maska, płynne wysunięcie), na mobile zwykły link (strona „w pigułce” / pełne case study)
document.querySelectorAll('[data-drawer-open]').forEach((trigger) => {
  const drawer = document.getElementById(trigger.dataset.drawerOpen);
  if (!drawer) return;
  const web = window.matchMedia('(min-width: 721px)');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const panel = drawer.querySelector('.drawer__panel');
  const scroller = drawer.querySelector('.pill__scroll');
  let closeTimer = null;
  const focusables = () => [...panel.querySelectorAll('a[href], button:not([disabled])')];
  const onKey = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.key !== 'Tab') return;
    const items = focusables();
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };
  const open = () => {
    clearTimeout(closeTimer);
    const gap = window.innerWidth - document.documentElement.clientWidth; // bez „skoku” strony po ukryciu paska przewijania
    document.documentElement.style.paddingRight = gap ? gap + 'px' : '';
    document.documentElement.classList.add('has-drawer');
    drawer.hidden = false;
    scroller.scrollTop = 0;
    void drawer.offsetWidth; // start animacji od stanu zamkniętego
    drawer.classList.add('is-open');
    document.addEventListener('keydown', onKey);
    focusables()[0].focus({ preventScroll: true });
  };
  const close = () => {
    if (!drawer.classList.contains('is-open')) return;
    drawer.classList.remove('is-open');
    document.removeEventListener('keydown', onKey);
    const done = () => {
      drawer.hidden = true;
      document.documentElement.classList.remove('has-drawer');
      document.documentElement.style.paddingRight = '';
    };
    closeTimer = setTimeout(done, reduce.matches ? 0 : 420);
    trigger.focus({ preventScroll: true });
  };
  trigger.addEventListener('click', (e) => {
    if (!web.matches) return; // mobile: osobna strona
    e.preventDefault();
    open();
  });
  drawer.querySelectorAll('[data-drawer-close]').forEach((el) => el.addEventListener('click', close));
});

// Strona „w pigułce” (mobile): X i przycisk wracają do case study – jeśli przyszliśmy z niego, cofamy historię (zachowana pozycja przewinięcia)
document.querySelectorAll('[data-pill-back]').forEach((link) => {
  link.addEventListener('click', (e) => {
    let ref = null;
    try { ref = new URL(document.referrer); } catch (err) { ref = null; }
    const target = '/' + link.getAttribute('href');
    if (ref && ref.origin === location.origin && ref.pathname.endsWith(target) && history.length > 1) {
      e.preventDefault();
      history.back();
    }
  });
});

// Header SG – miniatury projektów pojawiają się pod kursorem i znikają (wg nagrania header.mov).
// Tylko mysz (hover + pointer fine) i ≥721 px; wyłączone przy prefers-reduced-motion.
document.querySelectorAll('[data-hero-trail]').forEach((hero) => {
  const layer = hero.querySelector('.hero__trail');
  const srcs = hero.dataset.heroTrail.trim().split(/\s+/);
  const enabled = window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 721px)');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (!layer || !srcs.length) return;

  const W = 248, H = 180;
  const STEP = 110;      // co ile px ruchu kursora pojawia się kolejna miniatura
  const POOL = 14;       // maks. liczba miniatur naraz
  let pool = null, next = 0, img = 0, z = 0, last = null;

  const build = () => {
    pool = Array.from({ length: POOL }, () => {
      const el = document.createElement('img');
      el.className = 'hero__trail-img';
      el.alt = '';
      el.decoding = 'async';
      layer.appendChild(el);
      return el;
    });
    srcs.forEach((s) => { new Image().src = s; }); // wczytanie z wyprzedzeniem
  };

  const spawn = (x, y) => {
    const el = pool[next];
    next = (next + 1) % POOL;
    el.getAnimations().forEach((a) => a.cancel());
    el.src = srcs[img];
    img = (img + 1) % srcs.length;
    el.style.zIndex = ++z;
    const at = `translate(${x - W / 2}px, ${y - H / 2}px)`;
    el.animate(
      [
        { opacity: 0, transform: `${at} scale(0.85)` },
        { opacity: 1, transform: `${at} scale(1)`, offset: 0.2 },
        { opacity: 1, transform: `${at} scale(1)`, offset: 0.55 },
        { opacity: 0, transform: `${at} scale(0.96)` },
      ],
      { duration: 1400, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' }
    );
  };

  hero.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || !enabled.matches || reduced.matches) return;
    if (!pool) build();
    const r = hero.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    if (!last) { last = { x, y }; spawn(x, y); return; }
    if (Math.hypot(x - last.x, y - last.y) < STEP) return;
    last = { x, y };
    spawn(x, y);
  });
  hero.addEventListener('pointerleave', () => { last = null; });
});

/* Licznik liczb (01.12, prośba Oli – jak podgląd w case study Warsztatu): 0 → wartość w 1,2 s (ease-out),
   startuje razem z pojawieniem się elementu ([data-count]; tekst może mieć przedrostek/przyrostek, np. „< 11 tyg.”).
   Czytniki ekranu dostają od razu wartość końcową (aria-label). Bez efektu pojawiania się (reduced-motion) liczba stoi. */
function countUp(el, delay = 0) {
  const text = el.dataset.final || el.textContent;
  el.dataset.final = text;
  /* 02.12: liczby z separatorem tysięcy („1 047 565”) i kropką dziesiętną (wersja EN) – zachowujemy oryginalny zapis */
  const m = text.match(/\d{1,3}(?:[   ]\d{3})+(?![\d.,])|\d+(?:[.,]\d+)?/);
  if (!m) return;
  cancelAnimationFrame(el._countRaf || 0);
  const group = (m[0].match(/[   ]/) || [null])[0];
  const decSep = group ? '' : ((m[0].match(/[.,]/) || [''])[0]);
  const raw = group ? m[0].split(group).join('') : m[0].replace(',', '.');
  const target = parseFloat(raw);
  const decimals = decSep ? m[0].split(decSep)[1].length : 0;
  const fmt = (v) => {
    let s = v.toFixed(decimals);
    if (decSep) s = s.replace('.', decSep);
    if (group) s = s.replace(/\B(?=(\d{3})+(?!\d))/g, group);
    return s;
  };
  const dur = 1200;
  const t0 = performance.now() + delay * 1000;
  el.setAttribute('aria-label', text);
  const tick = (now) => {
    const p = Math.min(Math.max((now - t0) / dur, 0), 1);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = text.replace(m[0], fmt(target * eased));
    if (p < 1) el._countRaf = requestAnimationFrame(tick); else el.textContent = text;
  };
  el._countRaf = requestAnimationFrame(tick);
}

/* Pojawianie się treści – wariant C „Rozmycie” (24.11). SG i (od 30.11) case study 4F oraz Rozwój i szkolenia – body[data-reveal-page].
   html.reveal ustawia skrypt w <head> (bez prefers-reduced-motion).
   26.11: efekt w obie strony – element, który całkiem zniknie z ekranu, wraca do stanu ukrytego (bez animacji)
   i pojawia się ponownie, gdy znów wjedzie w widok (z dołu albo z góry). Elementy wchodzące razem
   pojawiają się kolejno co 0,08 s (maks. 0,6 s) w kolejności zgodnej z kierunkiem przewijania. */
if (document.body.hasAttribute('data-reveal-page') && document.documentElement.classList.contains('reveal')) {
  window.__revealReady = true;
  /* 30.11: ten sam efekt na case study 4F (body.page-4f). Elementy nie mogą być zagnieżdżone ani mieć własnego transform
     (np. przycisk „do góry”, pasek .case-nav). Na mobile karuzele przewijane w bok pojawiają się w całości
     (pojedyncze kafle poza ekranem w poziomie pojawiałyby się dopiero przy przesuwaniu). */
  const IS_MOBILE = window.matchMedia('(max-width: 720px)').matches;
  const REVEAL_TARGETS = (document.body.classList.contains('page-dos') ? [
    /* 01.12: Doświadczenie i CV – header, nagłówki sekcji, pozycje listy, uczelnie, szkolenia, kompetencje, stopka jak na SG */
    '.cv-hero__text', '.cv-hero .btn', '.cv-hero__media',
    '.experience__head', '.job', '.education__heading', '.trainings__heading',
    '.skills__head', '.skill',
    '.home-footer__tag', '.home-footer__title', '.home-footer__cta', '.home-footer__bottom',
    ...(IS_MOBILE ? ['.schools', '.trainings__grid'] : ['.school', '.training', '.trainings__more']),
  ] : document.body.classList.contains('page-rozwoj') ? [
    /* 30.11: Rozwój i szkolenia – header, każde szkolenie (zdjęcie, tagi + tytuł, opis z przyciskiem), stopka jak na SG */
    '.page-hero__eyebrow', '.page-hero__title', '.page-hero .case-hero__media',
    '.course__media', '.course__caption', '.course__info',
    '.home-footer__tag', '.home-footer__title', '.home-footer__cta', '.home-footer__bottom',
  ] : document.body.classList.contains('page-ctrl') ? [
    /* 01.12: case study CTRL+ – jak 4F. Elementy przyklejane (sticky) i kafle Research z efektem kursora pojawiają się
       jako całość sekcji / kolumny (własny transform albo position: sticky nie może być nadpisany). */
    '.case-hero__heading', '.case-info', '.case-hero__media',
    '.case-intro__title', '.case-intro__media', '.case-intro__action',
    '.case-business__media', '.case-business__text', '.case-business__subtitle',
    '.case-stages__title', '.case-stages__media', '.case-stages__sub', '.stage',
    '.case-research__heading', '.research-board',
    '.case-quotes__title', '.quotes', '.case-quotes__note',
    '.case-market__text', '.case-market__media', '.case-market__subtitle', '.case-market .limit',
    '.case-verdict__heading',
    '.case-limits__heading', '.case-limits__img', '.case-limits .limit',
    '.case-outcome__heading', '.case-outcome__text',
    '.case-reflection__photo', '.case-reflection__text',
    '.case-more__title',
    ...(IS_MOBILE
      ? ['.intro-facts', '.idea-steps', '.verdict-list', '.more-list']
      : ['.intro-fact', '.idea-step', '.verdict-tile', '.more']),
  ] : document.body.classList.contains('page-ws') ? [
    /* 06.12: case study Warsztat strategiczny – jak 4F / CTRL+ / HC (elementy przyklejane pojawiają się jako całość) */
    '.case-hero__heading', '.case-info', '.case-hero__media',
    '.case-intro__title', '.case-intro__media', '.case-intro__action',
    '.case-business__media', '.case-business__text', '.case-business__subtitle',
    '.hc-rewards__head', '.case-directions__top',
    '.hc-split__head', '.hc-split__media', '.hc-split__lead', '.hc-item',
    '.hc-retro__tile',
    '.case-limits__heading', '.case-limits .limit',
    '.case-reflection__photo', '.case-reflection__text',
    '.case-more__title',
    ...(IS_MOBILE
      ? ['.intro-facts', '.idea-steps', '.hc-rewards__tiles', '.directions', '.ws-artifacts', '.more-list']
      : ['.intro-fact', '.idea-step', '.hc-reward', '.direction', '.ws-artifact', '.more']),
  ] : document.body.classList.contains('page-hc') ? [
    /* 03.12: case study Healthy Cities – jak 4F / CTRL+ (elementy przyklejane pojawiają się jako całość) */
    '.case-hero__heading', '.case-info', '.case-hero__media',
    '.case-intro__title', '.case-intro__media', '.case-intro__action',
    '.case-decision__text', '.case-decision__media', '.case-decision__divider',
    '.hc-split__head', '.hc-split__media', '.hc-split__lead', '.hc-item',
    '.hc-strategy__top',
    '.hc-rewards__head', '.hc-rewards__note',
    '.hc-retro .hc-title', '.hc-retro__tile',
    '.case-reflection__photo', '.case-reflection__text',
    '.case-footer__heading', '.case-footer__stage',
    '.case-more__title',
    ...(IS_MOBILE
      ? ['.intro-facts', '.benefits', '.hc-tiles', '.hc-rewards__tiles', '.more-list']
      : ['.intro-fact', '.benefit', '.hc-tile', '.hc-reward', '.more']),
  ] : document.body.classList.contains('page-4f') ? [
    '.case-hero__heading', '.case-info', '.case-hero__media',
    '.case-intro__title', '.case-intro__media', '.case-intro__action',
    '.case-context__title', '.case-context__lead',
    '.case-strategy__top',
    '.case-decision__text', '.case-decision__media', '.case-decision__divider',
    '.case-ba__top', '.ba',
    '.case-features__top', '.feature',
    '.case-tradeoff .case-ba__heading', '.data-tile',
    '.case-results .case-ba__heading', '.case-results__media', '.case-results__lead',
    '.case-reflection__photo', '.case-reflection__text',
    '.case-footer__heading', '.case-footer__stage',
    '.case-more__title',
    ...(IS_MOBILE
      ? ['.intro-facts', '.case-tiles', '.benefits', '.results', '.more-list']
      : ['.intro-fact', '.case-tiles > li', '.benefit', '.result', '.more']),
  ] : [
    '.hero__tags', '.hero__title',
    '.section-head__title', '.section-head__lead', '.project__media', '.project__body', '.projects__note',
    '.stack__title', '.stack__item',
    '.home-footer__tag', '.home-footer__title', '.home-footer__cta', '.home-footer__bottom',
  ]).join(',');
  const STAGGER = 0.08;
  const MAX_DELAY = 0.6;
  const DURATION = 1.1;
  const timers = new WeakMap();
  const els = [...document.querySelectorAll(REVEAL_TARGETS)];
  els.forEach((el) => el.setAttribute('data-reveal', ''));

  let lastY = window.scrollY;
  let goingUp = false;
  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    if (y !== lastY) goingUp = y < lastY;
    lastY = y;
  }, { passive: true });

  const show = (el, delay) => {
    clearTimeout(timers.get(el));
    el.querySelectorAll('[data-count]').forEach((n) => countUp(n, delay));
    if (el.matches('[data-count]')) countUp(el, delay);
    el.style.setProperty('--reveal-delay', `${delay}s`);
    el.classList.remove('is-settled');
    el.classList.add('is-revealed');
    /* po efekcie zdejmujemy przejście (.is-settled) – wracają zwykłe hovery elementu */
    timers.set(el, setTimeout(() => {
      el.classList.add('is-settled');
      el.style.removeProperty('--reveal-delay');
    }, (delay + DURATION + 0.1) * 1000));
  };
  const hide = (el) => {
    clearTimeout(timers.get(el));
    el.classList.remove('is-revealed', 'is-settled');
    el.style.removeProperty('--reveal-delay');
  };

  /* pojawianie: element wchodzi w widok (od dołu z zapasem 12%, od góry 4%) */
  const showIO = new IntersectionObserver((entries) => {
    const entering = entries.filter((e) => e.isIntersecting && !e.target.classList.contains('is-revealed'));
    entering.sort((a, b) => (goingUp ? -1 : 1) * (a.boundingClientRect.top - b.boundingClientRect.top));
    entering.forEach((e, i) => show(e.target, Math.min(i * STAGGER, MAX_DELAY)));
  }, { rootMargin: '-4% 0px -12% 0px', threshold: 0.01 });
  /* chowanie: element całkiem poza ekranem */
  const hideIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (!e.isIntersecting) hide(e.target); });
  }, { rootMargin: '0px', threshold: 0 });
  els.forEach((el) => { showIO.observe(el); hideIO.observe(el); });
}

/* Podgląd w modalu (30.11 – certyfikat Girls Code Fun na stronie Rozwój): [data-modal-open="id"] otwiera <dialog id>,
   X [data-modal-close], Esc i kliknięcie w tło zamykają; blokada przewijania strony, fokus wraca na przycisk.
   Płynne otwieranie/zamykanie: klasa .is-open (przejścia w CSS); zamknięcie dialogu po zakończeniu animacji. */
document.querySelectorAll('[data-modal-open]').forEach((trigger) => {
  const modal = document.getElementById(trigger.dataset.modalOpen);
  if (!modal || typeof modal.showModal !== 'function') return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  let closing = null;
  const finish = () => {
    clearTimeout(closing);
    closing = null;
    if (modal.open) modal.close();
  };
  const close = () => {
    if (!modal.open || closing) return;
    modal.classList.remove('is-open');
    if (reduce.matches) { finish(); return; }
    closing = setTimeout(finish, 320); // czas przejścia zamykania (0,3 s) + zapas
  };
  trigger.addEventListener('click', () => {
    if (closing) finish();
    modal.showModal();
    document.documentElement.classList.add('has-modal');
    void modal.offsetWidth; // start animacji od stanu zamkniętego
    modal.classList.add('is-open');
  });
  modal.addEventListener('cancel', (e) => { e.preventDefault(); close(); }); // Esc – też płynnie
  modal.addEventListener('close', () => {
    modal.classList.remove('is-open');
    document.documentElement.classList.remove('has-modal');
    trigger.focus();
  });
  modal.querySelectorAll('[data-modal-close]').forEach((b) => b.addEventListener('click', close));
  // kliknięcie poza obrazem (w tło dialogu) zamyka
  modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
});

// 30.11 (prośba Oli) – 4F „Wyniki”: opis nad wynikami i telefon stoją w miejscu (sticky w CSS), wszystkie wyniki
// przewijają się pod opisem. Oba puszczają naraz, gdy ostatni wynik jest w całości widoczny tuż pod opisem – potem strona
// przewija się dalej. Lista dostaje ujemny margines (wysokość ostatniego wyniku – wtedy puszcza opis), a wiersz
// min-height wydłużony tak, żeby telefon trzymał się do tej samej chwili.
// 01.12: ten sam efekt w CTRL+ – Etapy prac i Rynek ([data-sticky-scroll] z [data-sticky-media], [data-sticky-lead], [data-sticky-list]).
const stickyScroll = (body, media, lead, list) => {
  const last = list && list.lastElementChild;
  if (!body || !media || !lead || !list || !last) return;
  const web = window.matchMedia('(min-width: 901px)');
  // Rynek CTRL+: lewa kolumna nie stoi przy liście, tylko nad zdjęciem – jej „tor” ([data-sticky-track]) dostaje taką
  // wysokość, żeby tekst puścił w tej samej chwili co nagłówek listy (zdjęcie jedzie za torem).
  const track = media.closest('[data-sticky-track]');
  const column = lead.parentElement;
  const sync = () => {
    list.style.marginBottom = '';
    body.style.minHeight = '';
    if (track) track.style.minHeight = '';
    if (!web.matches) return;
    const mediaTop = parseFloat(getComputedStyle(media).top) || 0;
    const leadTop = parseFloat(getComputedStyle(lead).top) || 0;
    if (track) {
      list.style.marginBottom = `${-last.offsetHeight}px`;
      track.style.minHeight = `${column.offsetHeight - leadTop - lead.offsetHeight + mediaTop + media.offsetHeight}px`;
      return;
    }
    const release = leadTop + lead.offsetHeight + last.offsetHeight; // dół listy w chwili puszczenia (od góry ekranu)
    const extra = getComputedStyle(media).position === 'sticky' ? (mediaTop + media.offsetHeight) - release : 0; // HC: lewa kolumna nie stoi
    const full = body.offsetHeight;
    list.style.marginBottom = `${-last.offsetHeight}px`;
    body.style.minHeight = `${full + Math.max(0, extra)}px`;
  };
  sync();
  window.addEventListener('load', sync);
  window.addEventListener('resize', sync);
  const img = media.querySelector('img');
  if (img && !img.complete) img.addEventListener('load', sync);
};
(() => {
  const body = document.querySelector('.page-4f .case-results__body');
  if (!body) return;
  stickyScroll(body, body.querySelector('.case-results__media'), body.querySelector('.case-results__lead'), body.querySelector('.results'));
})();
document.querySelectorAll('[data-sticky-scroll]').forEach((body) => {
  stickyScroll(body, body.querySelector('[data-sticky-media]'), body.querySelector('[data-sticky-lead]'), body.querySelector('[data-sticky-list]'));
});

// 01.12 (prośba Oli) – CTRL+ „Cytaty uczestników”: obrys kafla rysowany po najechaniu jak w kaflach sklepów 4F –
// czasy odcinków proporcjonalne do długości boków (--ol-h / --ol-v, razem 0,8 s).
document.querySelectorAll('.page-ctrl .quote-card').forEach((card) => {
  const OUTLINE = 0.8;
  const size = () => {
    const w = card.offsetWidth, h = card.offsetHeight;
    if (!w || !h) return;
    card.style.setProperty('--ol-h', `${(OUTLINE * w / (w + h)).toFixed(3)}s`);
    card.style.setProperty('--ol-v', `${(OUTLINE * h / (w + h)).toFixed(3)}s`);
  };
  size();
  window.addEventListener('resize', size);
});

// 30.11 22:31 (prośba Oli) – 4F „Przetestuj rozwiązanie”: przycisk ze strzałką pojawia się w miejscu kursora i płynnie
// za nim podąża (wygładzanie w rAF); obrys kafla – czasy odcinków proporcjonalne do długości boków (--ol-h / --ol-v).
document.querySelectorAll(':is(.page-4f, .page-hc) .case-footer__stage .rating').forEach((card) => {
  const pointer = window.matchMedia('(hover: hover) and (min-width: 721px)');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const OUTLINE = 0.8; // s – cała droga każdej linii
  const sizeOutline = () => {
    const w = card.offsetWidth, h = card.offsetHeight;
    if (!w || !h) return;
    card.style.setProperty('--ol-h', `${(OUTLINE * w / (w + h)).toFixed(3)}s`);
    card.style.setProperty('--ol-v', `${(OUTLINE * h / (w + h)).toFixed(3)}s`);
  };
  sizeOutline();
  window.addEventListener('resize', sizeOutline);
  let x = 0, y = 0, tx = 0, ty = 0, inside = false, raf = null;
  const apply = () => { card.style.setProperty('--bx', `${x}px`); card.style.setProperty('--by', `${y}px`); };
  const loop = () => {
    const k = reduce.matches ? 1 : 0.18;
    x += (tx - x) * k; y += (ty - y) * k;
    apply();
    raf = (inside || Math.abs(tx - x) > 0.3 || Math.abs(ty - y) > 0.3) ? requestAnimationFrame(loop) : null;
  };
  const target = (e) => { const r = card.getBoundingClientRect(); tx = e.clientX - r.left; ty = e.clientY - r.top; };
  card.addEventListener('pointerenter', (e) => {
    if (!pointer.matches) return;
    target(e); x = tx; y = ty; apply(); // pojawia się od razu pod kursorem
    inside = true;
    if (!raf) raf = requestAnimationFrame(loop);
  });
  card.addEventListener('pointermove', (e) => { if (inside) target(e); });
  card.addEventListener('pointerleave', () => { inside = false; });
});

/* Zmiana języka (30.11, Figma 3483:9389): przycisk PL/EN w nawigacji [data-lang-open] otwiera <dialog id="lang-dialog">.
   Web – modal (jak certyfikat), mobile – drawer z dołu (przejścia w CSS). X, Esc i kliknięcie w maskę zamykają.
   „Zatwierdź” – gdy wybrany inny język niż bieżący, przejście na odpowiednik strony (data-href-pl / data-href-en). */
(() => {
  const dlg = document.getElementById('lang-dialog');
  const opener = document.querySelector('[data-lang-open]');
  if (!dlg || !opener || typeof dlg.showModal !== 'function') return;
  const current = dlg.dataset.langCurrent;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = window.matchMedia('(max-width: 720px)');
  let closing = null;
  const finish = () => {
    clearTimeout(closing);
    closing = null;
    if (dlg.open) dlg.close();
  };
  const close = () => {
    if (!dlg.open || closing) return;
    dlg.classList.remove('is-open');
    if (reduce.matches) { finish(); return; }
    closing = setTimeout(finish, mobile.matches ? 420 : 320); // czas zamykania (0,4 s drawer / 0,3 s modal) + zapas
  };
  opener.addEventListener('click', () => {
    if (closing) finish();
    const cur = dlg.querySelector(`input[name="lang"][value="${current}"]`);
    if (cur) cur.checked = true; // zawsze zaczynamy od bieżącego języka
    dlg.showModal();
    document.documentElement.classList.add('has-modal');
    void dlg.offsetWidth;
    dlg.classList.add('is-open');
  });
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  dlg.addEventListener('close', () => {
    dlg.classList.remove('is-open');
    document.documentElement.classList.remove('has-modal');
    opener.focus();
  });
  dlg.querySelectorAll('[data-lang-close]').forEach((b) => b.addEventListener('click', close));
  dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });
  dlg.querySelector('form').addEventListener('submit', (e) => {
    e.preventDefault();
    const chosen = (dlg.querySelector('input[name="lang"]:checked') || {}).value;
    const href = chosen && chosen !== current ? dlg.dataset['href' + chosen.charAt(0).toUpperCase() + chosen.slice(1)] : null;
    if (href) { window.location.href = href + window.location.hash; return; }
    close();
  });
})();

/* Doświadczenie – akordeon (01.12, prośba Oli): płynne rozwijanie i zwijanie (wysokość 0,5 s, treść lekko wjeżdża),
   otwarcie kolejnej pozycji zamyka poprzednią. Działa na <details> w [data-accordion]; bez JS – zwykłe <details>. */
document.querySelectorAll('[data-accordion]').forEach((group) => {
  const items = [...group.querySelectorAll(':scope > details')];
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
  const DUR = 500;
  const animate = (item, open) => {
    const summary = item.querySelector('summary');
    if (item._anim) item._anim.cancel();
    if (reduce.matches) { item.open = open; return; }
    const start = item.offsetHeight;
    if (open) {
      item.open = true;
      item.classList.add('is-opening-start');
      requestAnimationFrame(() => item.classList.remove('is-opening-start'));
    } else {
      item.classList.add('is-closing');
    }
    const end = open ? item.scrollHeight : summary.offsetHeight + (parseFloat(getComputedStyle(item).borderBottomWidth) || 0);
    item.style.overflow = 'hidden';
    item._anim = item.animate([{ height: `${start}px` }, { height: `${end}px` }], { duration: DUR, easing: EASE });
    item._anim.onfinish = () => {
      item._anim = null;
      if (!open) item.open = false;
      item.classList.remove('is-closing');
      item.style.overflow = '';
    };
    item._anim.oncancel = () => { item.classList.remove('is-closing'); item.style.overflow = ''; };
  };
  items.forEach((item) => {
    item.querySelector('summary').addEventListener('click', (e) => {
      e.preventDefault();
      const willOpen = !item.open || item.classList.contains('is-closing');
      if (willOpen) items.forEach((other) => { if (other !== item && other.open && !other.classList.contains('is-closing')) animate(other, false); });
      animate(item, willOpen);
    });
  });
});
