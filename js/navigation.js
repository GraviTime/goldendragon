(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const all = (selector, root = document) => [...root.querySelectorAll(selector)];
  const nav = $('.masthead');
  const toggle = $('.nav-toggle');
  const folders = all('.nav-folder button');
  const views = all('.view');
  const home = $('#home');
  const chapters = all('a.chapter');
  const dialog = $('#search-box');
  const search = $('input', dialog);
  const topics = '.hero-section-title,.build-section-title,.soldier-section-title,.wing-title';
  const topicButtons = all('.topics-toggle');
  for (const button of topicButtons) {
    button.addEventListener('click', () => {
      button.setAttribute('aria-expanded', String(button.getAttribute('aria-expanded') !== 'true'));
    });
  }
  let view;

  function setMenu(open) {
    nav.classList.toggle('menu-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    folders.forEach(button => button.setAttribute('aria-expanded', 'false'));
  }
  toggle.addEventListener('click', () => setMenu(!nav.classList.contains('menu-open')));
  for (const button of folders) {
    button.addEventListener('click', () => {
      const open = button.getAttribute('aria-expanded') !== 'true';
      for (const item of folders) item.setAttribute('aria-expanded', String(item === button && open));
    });
  }
  function outside(event) {
    if (!event.target.closest('.nav-folder')) {
      folders.forEach(button => button.setAttribute('aria-expanded', 'false'));
    }
    if (!nav.contains(event.target)) setMenu(false);
  }
  document.addEventListener('pointerdown', outside);
  nav.addEventListener('focusout', event => {
    if (!nav.contains(event.relatedTarget)) setMenu(false);
    else if (!event.target.closest('.nav-folder')?.contains(event.relatedTarget)) {
      event.target.closest('.nav-folder')?.querySelector('button').setAttribute('aria-expanded','false');
    }
  });

  function updateProgress() {
    const height = document.documentElement.scrollHeight - innerHeight;
    nav.style.setProperty('--read', height > 0 ? Math.max(0, Math.min(scrollY / height, 1)) : 0);
  }
  window.addEventListener('scroll', updateProgress, {passive:true});
  window.addEventListener('resize', updateProgress);
  new ResizeObserver(updateProgress).observe(document.body);

  function selectStore(target) {
    const store = target?.closest('[data-store]')?.dataset.store || 'alliance';
    for (const link of all('[data-pick]')) {
      if (link.dataset.pick === store) link.setAttribute('aria-current','true');
      else link.removeAttribute('aria-current');
    }
    for (const panel of all('[data-store]')) panel.hidden = panel.dataset.store !== store;
    for (const label of all('[data-frequency]')) {
      label.hidden = label.dataset.frequency !== (store === 'honor' ? 'monthly' : 'weekly');
    }
  }

  // All pages are in the HTML so the original fragment links also work offline.
  function route() {
    setMenu(false);
    if (dialog.open) dialog.close();
    topicButtons.forEach(button => button.setAttribute('aria-expanded','false'));
    const id = location.hash.slice(1);
    const target = document.getElementById(id);
    const wasInShop = view?.id === 'shops';
    view = target?.closest('.view') || home;
    const group = id === 'taktika' ? 'guides' : view.dataset.group;
    document.body.classList.toggle('in-reader', view !== home);
    for (const node of views) node.hidden = node !== view;
    document.body.dataset.section = group;
    for (const link of all('[data-nav],[data-quick]')) {
      link.classList.toggle('active', (link.dataset.nav || link.dataset.quick) === group);
    }
    for (const a of all('.nav-links a')) {
      if (a.hash === '#' + (id || 'home')) a.setAttribute('aria-current','page');
      else a.removeAttribute('aria-current');
    }
    if (view.id === 'shops') selectStore(target);
    if (group === 'train') {
      const passengers = id === 'passengers';
      $('#vip').hidden = passengers;
      $('#passengers').hidden = !passengers;
      for (const tab of all('.rail-tabs a')) {
        if (tab.hash === (passengers ? '#passengers' : '#vip')) tab.setAttribute('aria-current','page');
        else tab.removeAttribute('aria-current');
      }
      document.dispatchEvent(new Event('dragon-train'));
    }
    if (target?.matches('.gear-role-panel')) {
      $('.gear-role-tab[data-role=' + target.dataset.panel + ']').click();
    }
    const anchor = target?.closest('.view') && target !== view && !['vip','passengers'].includes(id);
    const shopTab = view.id === 'shops' && (target.matches('[data-store]') || (wasInShop && target === view));
    const shown = shopTab ? $('.stores') : anchor ? target : view;
    shown.tabIndex = -1;
    shown.focus({preventScroll:true});
    if (shopTab && wasInShop && shown.getBoundingClientRect().top >= nav.offsetHeight) {
      $('.stores [aria-current]').focus({preventScroll:true});
    } else if (anchor || shopTab) shown.scrollIntoView({block:'start',behavior:'instant'});
    else window.scrollTo({top:0,behavior:'instant'});
    updateProgress();
  }

  if ('scrollRestoration' in history) history.scrollRestoration='manual';
  window.addEventListener('hashchange', route);
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (dialog.open) dialog.close();
    setMenu(false);
    if (link.hash === location.hash) {
      event.preventDefault();
      route();
    }
  });

  // Use the rendered headings to keep quick links and search in the current language.
  function makeLink(node, title, section) {
    const link = document.createElement('a');
    link.href = '#' + node.id;
    if (section) {
      const small = document.createElement('small');
      small.textContent = section;
      link.append(small);
    }
    link.append(title);
    return link;
  }
  function contents() {
    for (const guide of all('.guide')) {
      const sections = all(topics,guide);
      if (!sections.length) continue;
      const bar = $('.topic-links',guide) || document.createElement('div');
      bar.className = 'topic-links';
      bar.replaceChildren(...sections.map(item => makeLink(item,item.textContent)));
      const button = $('.topics-toggle',guide);
      bar.id = guide.id + '-topics';
      button.setAttribute('aria-controls',bar.id);
      button.after(bar);
    }
  }

  function renderSearch() {
    const normalize = value => value.toLocaleLowerCase(document.documentElement.lang)
      .normalize('NFD').replace(/[\u0300-\u036f]/g,'');
    const terms = normalize(search.value).trim().split(/\s+/);
    const matches = [];
    function add(node, name, description, parent) {
      const haystack = normalize([name, description, parent].join(' '));
      if (terms.every(term => haystack.includes(term))) matches.push(makeLink(node,name,parent));
    }
    for (const card of chapters) {
      const guide = $(card.hash);
      const name = $('strong',card).textContent;
      add(guide,name,guide.textContent);
      if (search.value.trim()) {
        for (const panel of all('[data-store][id]',guide)) {
          add(panel,$('h2',panel).textContent,panel.textContent,name);
        }
        for (const heading of all(topics + ',.gear-role-panel',guide)) {
          const label = heading.matches('.gear-role-panel') ? $('h3',heading).textContent : heading.textContent;
          add(heading,label,heading.textContent,name);
        }
      }
    }
    for (const link of all('.rail-tabs a,#event-links a,#alliance-links a')) {
      const section = $(link.hash);
      add(section,link.textContent,section.id === 'alliance' ? $('.intro',section).textContent : section.textContent);
    }
    $('.search-results').replaceChildren(...matches);
    $('.empty-search').hidden = matches.length !== 0;
  }
  function showSearch() {
    setMenu(false);
    search.value = '';
    renderSearch();
    dialog.showModal();
    search.focus();
  }
  $('.find').addEventListener('click',showSearch);
  $('.dismiss').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',event=>{
    if (event.target === dialog) dialog.close();
  });
  search.addEventListener('input',renderSearch);
  search.addEventListener('keydown',event=>{
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      dialog.close();
    }
    if (event.key === 'Enter') $('.search-results a')?.click();
    if (event.key === 'ArrowDown') $('.search-results a')?.focus();
  });
  document.addEventListener('keydown',event=>{
    if (dialog.open || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'Escape') {
      const focus = folders.find(button=>button.getAttribute('aria-expanded')==='true');
      if (focus) {
        focus.setAttribute('aria-expanded','false');
        focus.focus();
      } else if (nav.classList.contains('menu-open')) {
        setMenu(false);
        toggle.focus();
      }
    } else if (event.key === '/' && !event.target.matches('input,select,textarea')) {
      event.preventDefault();
      showSearch();
    }
  });
  document.addEventListener('dragon-language',()=>{
    contents();
    if (dialog.open) renderSearch();
  });
  const council = $('#rukovodstvo');
  const observer = new IntersectionObserver(entries=>{
    if (entries.some(entry => entry.isIntersecting)) {
      council.classList.add('nearby');
      observer.disconnect();
    }
  }, {rootMargin:'900px 0px'});
  observer.observe(council);
  contents();
  route();
  // A direct link may trigger a second native anchor jump after the fonts load.
  const initial = location.hash;
  if (initial) window.addEventListener('load', () => {
    if (location.hash === initial && !dialog.open && !nav.classList.contains('menu-open')) {
      const target = document.getElementById(initial.slice(1));
      if (target === view || target?.matches('#vip,#passengers')) window.scrollTo(0,0);
      else if (target?.matches('[data-store]')) $('.stores').scrollIntoView({block:'start'});
      else if (target?.closest('.view')) target.scrollIntoView({block:'start'});
    }
  }, {once:true});
})();
