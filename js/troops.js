(() => {
  const guide = document.getElementById('soldaty');
  const goals = guide.querySelectorAll('[data-goal]');
  for (const goal of goals) {
    goal.addEventListener('click', () => {
      for (const example of guide.querySelectorAll("[data-example]")) {
        example.hidden = example.dataset.example !== goal.dataset.goal;
      }
      for (const other of goals) {
        other.setAttribute('aria-pressed', String(other === goal));
        document.getElementById(other.getAttribute('aria-controls')).hidden = other !== goal;
      }
    });
  }

  const viewer = guide.querySelector('.army-viewer');
  const photo = viewer.querySelector('.army-photo');
  const caption = viewer.querySelector('#army-caption');
  for (const button of guide.querySelectorAll('[data-enlarge]')) {
    button.setAttribute('aria-haspopup', 'dialog');
    button.addEventListener('click', () => {
      caption.textContent = button.title || button.querySelector('img').alt;
      const image = new Image();
      image.alt = '';
      const preview = button.querySelector('img');
      if (preview) {
        image.src = preview.src;
      } else {
        // The CSS sprite URL also works in the self-contained offline build.
        const sprite = getComputedStyle(button.querySelector('.unit-art'), '::before').backgroundImage;
        image.src = sprite.match(/url\("([^"]+)"\)/)[1];
      }
      photo.replaceChildren(image);
      viewer.showModal();
    });
  }
  viewer.addEventListener('close', () => photo.replaceChildren());
  viewer.querySelector('button').addEventListener('click', () => viewer.close());
  viewer.addEventListener('click', event => {
    if (event.target === viewer) viewer.close();
  });
  viewer.addEventListener('keydown', event => {
    // Keep the site's search shortcut out of the modal.
    event.stopPropagation();
  });
  window.addEventListener('hashchange', () => {
    if (viewer.open) viewer.close();
  });
})();
