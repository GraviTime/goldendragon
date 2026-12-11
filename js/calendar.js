(() => {
  const panel = document.querySelector('.train-calendar-accordion');
  const wrap = panel.querySelector('.train-calendar-wrap');
  const summary = panel.querySelector('small');
  const rows = Array.from(panel.querySelectorAll('tbody tr'), row => {
    const label = row.cells[0].textContent;
    const [day, month, year] = label.split('.').map(Number);
    return {row, label, date: Date.UTC(year, month - 1, day)};
  });
  const moscow = new Intl.DateTimeFormat('ru-RU', {
    timeZone: 'Europe/Moscow', year: 'numeric', month: '2-digit', day: '2-digit'
  });
  let lastStart;
  let messages = JSON.parse(panel.dataset.labels);

  function refresh() {
    const [day, month, year] = moscow.format(new Date()).split('.').map(Number);
    const today = new Date(Date.UTC(year, month - 1, day));
    const start = today.setUTCDate(day - (today.getUTCDay() + 6) % 7 - 7);
    if (start === lastStart) return;
    lastStart = start;
    for (const {row, date} of rows) row.hidden = date < start;
    const first = rows.find(item => !item.row.hidden);
    wrap.hidden = !first;
    summary.textContent = first
      ? first.label + ' — ' + rows[rows.length - 1].label + ' · ' + messages[0]
      : messages[1];
  }
  document.addEventListener('dragon-language', event => {
    const locale = event.detail;
    messages = [locale.calendar_dash, locale.calendar_empty];
    lastStart = null;
    refresh();
  });
  refresh();
  setInterval(refresh, 60000);
  document.addEventListener('visibilitychange', refresh);
  panel.addEventListener('toggle', refresh);
})();
