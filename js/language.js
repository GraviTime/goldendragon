(() => {
  const sources = JSON.parse(document.getElementById('language-data').textContent);
  const picker = document.getElementById('site-language');
  const storageKey = 'goldendragon.language';
  const loaded = new Map();

  // A single-file backup embeds all four dictionaries. The online version
  // fetches only Russian and the requested translation on first use.
  async function messages(code) {
    if (loaded.has(code)) return loaded.get(code);
    let locale = sources[code];
    if (typeof locale === 'string') {
      const response = await fetch(locale);
      if (!response.ok) throw new Error('Missing language: ' + code);
      locale = await response.json();
    }
    loaded.set(code, locale);
    return locale;
  }

  function bind(original) {
    const keys = new Map(Object.entries(original).map(([key, text]) => [text, key]));
    const updates = [];
    function track(node, attr, value) {
      const text = value.trim();
      const key = keys.get(text);
      if (!key) return;
      updates.push(locale => {
        const translated = value.replace(text, () => locale[key] ?? text);
        if (attr) node.setAttribute(attr, translated);
        else node.data = translated;
      });
    }
    // Capture text only once, after gear.js renders the two panels.
    for (const el of document.querySelectorAll('*:not(script,style,option)')) {
      if (el.closest('.roster,.officer h3,.calendar-player,.train-calendar-accordion small')) continue;
      if (el.dataset.message) {
        const source = el.textContent;
        updates.push(locale => {
          el.textContent = (locale[el.dataset.message] ?? source).replace('{count}', () => el.dataset.count ?? '');
        });
        continue;
      }
      for (const node of el.childNodes) if (node.nodeType === 3) track(node, null, node.data);
      for (const attr of ['aria-label','title','alt','placeholder']) {
        if (el.hasAttribute(attr)) track(el, attr, el.getAttribute(attr));
      }
    }
    return updates;
  }

  let updates;
  let request = 0;
  async function apply(code, remember) {
    const id = ++request;
    const root = document.documentElement;
    picker.value = code;
    try {
      const [ru, locale] = await Promise.all([messages('ru'), messages(code)]);
      if (id !== request) return;
      updates ??= bind(ru);
      const anchor = [...document.querySelectorAll('main > section, main > article, main details[open], main h3, main tr, main p')]
        .find(el => el.getBoundingClientRect().top >= 70 && el.getBoundingClientRect().top < innerHeight);
      const before = anchor?.getBoundingClientRect().top;
      root.lang = code;
      document.getElementById('lang-code').textContent = code.toUpperCase();
      root.style.setProperty('--driver', JSON.stringify(locale.driver));
      updates.forEach(update => update(locale));
      document.dispatchEvent(new CustomEvent('dragon-language', {detail: locale}));
      if (anchor) window.scrollBy({top:anchor.getBoundingClientRect().top-before, behavior:'instant'});
      if (remember) {
        try { localStorage.setItem(storageKey, code); } catch {}
      }
    } catch (error) {
      if (id !== request) return;
      picker.value = root.lang;
      console.error(error);
    }
  }
  let saved;
  try { saved = localStorage.getItem(storageKey); } catch {}
  picker.value = 'ru';
  if (saved && saved !== 'ru' && Object.hasOwn(sources, saved)) apply(saved, false);
  picker.addEventListener('change', () => apply(picker.value, true));
})();
