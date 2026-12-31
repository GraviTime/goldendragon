(() => {
  const guide = document.getElementById('vedomye');
  const start = guide.querySelector('#wing-start');
  const end = guide.querySelector('#wing-end');
  const total = guide.querySelector('#wing-total');
  const levels = [...guide.querySelectorAll('[data-cost]')];

  function calculate() {
    const current = Number(start.value);
    const target = Math.max(Number(end.value), current + 1);
    end.value = String(target);
    for (const option of end.options) {
      option.disabled = Number(option.value) <= current;
    }
    let count = 0;
    levels.forEach((level, index) => {
      const needed = index >= current && index < target;
      level.classList.toggle('is-needed', needed);
      if (needed) count += Number(level.dataset.cost);
    });
    total.value = String(count);
  }
  start.addEventListener('change', calculate);
  end.addEventListener('change', calculate);
  window.addEventListener('pageshow', calculate);
  calculate();
})();
