(() => {
  const scriptUrl = document.currentScript?.src || new URL('assets/site-ui.js', document.baseURI).href;
  const versionUrl = new URL('../version.json', scriptUrl);

  const version = document.createElement('div');
  version.className = 'site-version';
  version.textContent = 'v…';
  version.setAttribute('aria-label', 'Site version');
  document.body.appendChild(version);

  fetch(versionUrl, { cache: 'no-store' })
    .then(response => response.ok ? response.json() : Promise.reject())
    .then(data => {
      const label = data.version || data.run_number || data.build || 'unknown';
      version.textContent = `v${label}`;
      const details = [data.sha, data.built_at].filter(Boolean).join(' · ');
      if (details) version.title = details;
    })
    .catch(() => {
      version.textContent = 'v?';
    });

  const topButton = document.createElement('button');
  topButton.type = 'button';
  topButton.className = 'scroll-top';
  topButton.setAttribute('aria-label', 'Scroll to top');
  topButton.setAttribute('title', 'Scroll to top');
  topButton.textContent = '↑';
  document.body.appendChild(topButton);

  const updateVisibility = () => {
    topButton.classList.toggle('is-visible', window.scrollY > 500);
  };

  topButton.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  window.addEventListener('scroll', updateVisibility, { passive: true });
  updateVisibility();
})();

(() => {
  const sections = [...document.querySelectorAll('section.day')];
  if (!sections.length) return;

  // Keep the displayed date as the source for existing trips.
  function readDate(section) {
    let iso = section.dataset.date;
    if (!iso) {
      const label = section.querySelector('.date-chip')?.textContent.trim();
      const match = label?.match(/\b(\d{1,2}) ([A-Za-z]{3}) (\d{4})$/);
      if (!match) return null;
      const month = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ').indexOf(match[2]) + 1;
      iso = [match[3], String(month).padStart(2, '0'), match[1].padStart(2, '0')].join('-');
    }
    const date = new Date(iso + 'T00:00:00Z');
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === iso ? iso : null;
  }

  const dates = sections.map(readDate);
  if (dates.includes(null) || sections.some(s => !s.querySelector('.day-head'))) return;
  const sorted = [...dates].sort();
  let clock;
  try {
    clock = new Intl.DateTimeFormat('sv-SE', {
      timeZone: document.documentElement.dataset.timeZone,
      year: 'numeric', month: '2-digit', day: '2-digit'
    });
  } catch {
    return; // Unknown destination zone, leave the full itinerary visible.
  }

  const controls = document.createElement('div');
  controls.className = 'trip-controls';
  const jump = document.createElement('button');
  const expand = document.createElement('button');
  jump.type = expand.type = 'button';
  jump.textContent = 'Jump to today';
  expand.textContent = 'Expand all';
  controls.append(jump, expand);
  sections[0].before(controls);

  function collapse(section, closed) {
    section.classList.toggle('day-closed', closed);
    section.querySelector('.day-toggle').setAttribute('aria-expanded', String(!closed));
  }

  sections.forEach((section, i) => {
    const head = section.querySelector('.day-head');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'day-toggle';
    button.setAttribute('aria-label', 'Day ' + (i + 1) + ' · ' + dates[i]);
    button.addEventListener('click', () => collapse(section, !section.classList.contains('day-closed')));
    head.append(button);
  });

  expand.onclick = () => sections.forEach(section => collapse(section, false));
  jump.onclick = () => {
    const today = sections.find(s => s.classList.contains('day-today'));
    if (today) {
      collapse(today, false);
      today.scrollIntoView();
    }
  };

  function reveal(hash) {
    const day = document.getElementById(hash.slice(1))?.closest('section.day');
    if (day) collapse(day, false);
  }
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (link) reveal(link.hash);
  });
  window.addEventListener('hashchange', () => reveal(location.hash));

  let lastDate;
  let timer;
  function refresh() {
    const now = new Date();
    const today = clock.format(now);
    if (today !== lastDate) {
      const active = sorted[0] <= today && today <= sorted[sorted.length - 1];
      controls.hidden = !active;
      jump.hidden = !dates.includes(today);
      sections.forEach((section, i) => {
        const current = dates[i] === today;
        section.classList.toggle('day-active', active);
        section.classList.toggle('day-today', current);
        section.querySelector('.day-toggle').hidden = !active;
        collapse(section, active && dates[i] < today);
      });
      if (!lastDate) reveal(location.hash);
      lastDate = today;
    }
    // Align to minute boundaries, including local midnight and DST changes.
    clearTimeout(timer);
    timer = setTimeout(refresh, 60000 - now.getTime() % 60000);
  }
  refresh();
  window.addEventListener('pageshow', refresh);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refresh();
  });
})();
