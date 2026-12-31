(() => {
  'use strict';
  const find = selector => document.querySelector(selector);
  const list = selector => [...document.querySelectorAll(selector)];

  const moscowTime = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Moscow', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  });
  const gkmStages = list('.gkm-times li');
  function markGkmStage(now = new Date()) {
    const time = moscowTime.format(now);
    find('#gkm-now').textContent = time;
    const hour = Number(time.slice(0, 2));
    for (const stage of gkmStages) {
      // The 21:00 stage continues through midnight until 01:00.
      const current = (hour - Number(stage.dataset.start) + 24) % 24 < 4;
      if (current !== stage.hasAttribute('aria-current')) {
        if (current) stage.setAttribute('aria-current', 'time');
        else stage.removeAttribute('aria-current');
      }
    }
  }
  let gkmTimer;
  function updateGkmClock() {
    clearTimeout(gkmTimer);
    if (document.hidden) return;
    markGkmStage();
    gkmTimer = setTimeout(updateGkmClock, 60000 - Date.now() % 60000);
  }
  updateGkmClock();
  document.addEventListener('visibilitychange', updateGkmClock);

  const number = id => Number(find('#'+id).value);
  const format = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g,'\u202f');

  // The balance here is already net of VIP renewal. The weekly planner handles renewal separately.
  const vipWallet = find('#vip-wallet');
  const vipHold = find('#vip-hold');
  const vipSpend = find('#vip-spend');
  function updateVipLimit() {
    const digits = vipWallet.value.replace(/\D/g, '');
    const amount = Math.max(0, Number(digits) - Number(vipHold.value));
    vipSpend.textContent = digits ? format(amount) : '—';
    vipSpend.parentElement.toggleAttribute('data-long', amount >= 100000);
  }
  vipWallet.addEventListener('input', () => {
    const pos = vipWallet.value.slice(0,vipWallet.selectionStart).replace(/\D/g, '').length;
    vipWallet.value = vipWallet.value.replace(/\D/g, '').slice(0,9);
    vipWallet.setSelectionRange(pos,pos);
    updateVipLimit();
  });
  vipWallet.addEventListener('blur', () => {
    if (vipWallet.value) vipWallet.value = format(Number(vipWallet.value.replace(/\D/g, '')));
  });
  vipHold.addEventListener('change', updateVipLimit);
  window.addEventListener('pageshow', updateVipLimit);
  updateVipLimit();

  function calculate(){
    const day = number('so-cost')+number('truck-cost');
    const week = day*7+number('shop-cost');
    const reserve = find('#reserve').checked ? 10000 : 0;
    const balance = number('wallet')-reserve-week;
    const filled = find('#wallet').value!=='';
    const short = filled && balance < 0;
    find('#sum').textContent=format(day);
    find('#week').textContent=format(week);
    list('#balance-label span').forEach((node,i) => node.hidden = i !== Number(short));
    find('#daily .balance').classList.toggle('short',short);
    find('#balance').textContent=filled?format(Math.abs(balance)):'—';
    const message = !filled ? 0 : reserve ? 1 : 2;
    list('#explanation span').forEach((node,i) => node.hidden = i !== message);
  }
  for(const input of list('.money input')){
    input.oninput=()=>{input.value=input.value.replace(/[^0-9]/g,'').replace(/^0+(?=\d)/,'');calculate()};
  }
  find('#reserve').onchange=calculate;
  find('#reset').onclick=()=>{
    for(const input of list('.money input')) input.value='';
    find('#reserve').checked=true;
    calculate();
  };
  calculate();
})();
