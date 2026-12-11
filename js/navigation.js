(() => {
  const nav = document.querySelector('nav');
  const toggle = document.querySelector('.nav-toggle');
  const links = document.querySelectorAll('.nav-links a');
  toggle?.addEventListener('click', () => {
    const open = nav.classList.toggle('menu-open');
    toggle.setAttribute('aria-expanded', String(open));
  });
  links.forEach(a => a.addEventListener('click', () => {
    nav.classList.remove('menu-open');
    toggle?.setAttribute('aria-expanded','false');
  }));
  const targets = [...links].map(a => document.querySelector(a.getAttribute('href'))).filter(Boolean);
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        links.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + entry.target.id));
      }
    });
  }, {rootMargin: '-35% 0px -55% 0px', threshold: 0});
  targets.forEach(t => observer.observe(t));
})();

(() => {
  const council = document.getElementById('rukovodstvo');
  if (!('IntersectionObserver' in window)) {
    council.classList.add('nearby');
    return;
  }
  const observer = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) {
      council.classList.add('nearby');
      observer.disconnect();
    }
  }, {rootMargin: '900px 0px'});
  observer.observe(council);
})();
