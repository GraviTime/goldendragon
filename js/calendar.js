(() => {
  const panel = document.getElementById('vip');
  const wrap = panel.querySelector('.train-calendar-wrap');
  const summary = panel.querySelector('small');
  const search = document.querySelector('.player-search input');
  const jump = panel.querySelector('.today');
  const moscow = new Intl.DateTimeFormat('ru-RU', {
    timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit'
  });
  const normalize = name => name.normalize('NFKC').toLowerCase().replace(/ё/g,'е').trim();
  const rows = Array.from(panel.querySelectorAll('tbody tr'), row => {
    const label = row.cells[0].textContent;
    const [day, month, year] = label.split('.').map(Number);
    const players = [row.cells[2],row.cells[4]].map(cell=> normalize(cell.textContent));
    return {row,label,players,date:Date.UTC(year,month - 1,day)};
  });
  const cards = [...document.querySelectorAll('.day-card')];
  for (const list of document.querySelectorAll('.roster ol')) {
    [...list.children].forEach((person,i)=>person.value = list.start+i);
  }
  let messages = JSON.parse(panel.dataset.labels);
  let current;
  let today;
  let start;

  function filter() {
    const term = normalize(search.value);
    let found = false;
    for (const item of rows) {
      const {row,date,players} = item;
      row.hidden = date < start || !players.some(player => player.includes(term));
      row.classList.toggle('is-today',date === today);
      if (!row.hidden) found = true;
    }
    wrap.hidden = !found;
    panel.querySelector('.no-trips').hidden = found || !term;
    jump.hidden = !current || current.row.hidden;
    for (const card of cards) {
      const people = [...card.querySelectorAll('li')];
      for (const person of people) person.hidden = !normalize(person.textContent).includes(term);
      card.hidden = !!term && !people.some(person=>!person.hidden);
    }
    document.querySelector('.no-members').hidden = cards.some(card=>!card.hidden);
  }

  function refresh(force = false) {
    const [day,month,year] = moscow.format(new Date()).split('.').map(Number);
    const stamp = Date.UTC(year,month - 1,day);
    if (stamp === today && !force) return;
    today = stamp;
    start = today - ((new Date(today).getUTCDay()+6)%7+7)*86400000;
    current = rows.find(item=>item.date === today);
    const first = rows.find(item=>item.date >= start);
    summary.textContent = first ? first.label+' — '+rows.at(-1).label+' · '+messages[0] : messages[1];
    filter();
  }
  jump.addEventListener('click',()=>{
    current?.row.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});
  });
  search.addEventListener('input',filter);
  document.addEventListener('dragon-train',()=>{search.value='';refresh(true)});
  document.addEventListener('dragon-language',event=>{
    messages=[event.detail.calendar_dash,event.detail.calendar_empty];
    refresh(true);
  });
  refresh();
  setInterval(refresh,60000);
  document.addEventListener('visibilitychange',()=>refresh());
})();
