(() => {
  const data = JSON.parse(document.getElementById('gear-guide-data').textContent);
  const img = name => data.images[name];
  const entities = {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'};
  const escape = value => value.replace(/[&<>"]/g, char => entities[char]);
  const roleMeta = {
    warriors: { title:'Воины', desc:'Порядок прокачки по исходному гайду.' },
    tacticians: { title:'Тактики', desc:'Порядок прокачки по исходному гайду.' }
  };
  const normalizedTarget = target => target.replace(/\s+/g,'');
  const gearImageKey = (gear,target) => {
    const t = normalizedTarget(target);
    if (t==='10лвл') return `${gear}_10лвл.png`;
    if (t==='20лвл') return `${gear}_20лвл.png`;
    if (t==='40лвл') return `${gear}_40лвл.png`;
    if (t==='4звезды' && gear==='пушка') return 'пушка_со_звездами.png';
    if (t==='2звезды' || t==='4звезды') return `${gear}_40лвл.png`;
    return `${gear}.png`;
  };
  const starMark = target => {
    const t=normalizedTarget(target);
    if (t==='2звезды') return '<span class="gear-stars" aria-label="2 звезды">★★</span>';
    if (t==='4звезды') return '<span class="gear-stars" aria-label="4 звезды">★★★★</span>';
    return '';
  };
  const rolePanel=(role,phases)=>{
    const meta=roleMeta[role]; let globalStep=0; const parts=[];
    phases.forEach(ph=>{
      if (ph.type==='switch') {
        const toRole=role==='warriors'?'tacticians':'warriors';
        const toLabel=role==='warriors'?'тактикам':'воинам';
        parts.push(`<div class="gear-switch"><strong>Точка перехода</strong><span>${escape(ph.text)}</span><br><button class="gear-jump gear-jump-btn" type="button" data-jump="${toRole}">↔ Перейти к ${toLabel}</button></div>`);
        return;
      }
      ph.items.forEach(item=>{
        globalStep++;
        const actions=item.actions.map((a,idx)=>{
          const key=gearImageKey(a.gear,a.target);
          const src=data.images[key] || img(a.gear+'.png');
          return `${idx?'<span class="gear-arrow">›</span>':''}<span class="gear-action"><img loading="lazy" decoding="async" class="gear-action-icon" src="${src}" alt="${escape(a.gear)} ${escape(a.target)}"><span class="gear-action-text">${escape(a.gear)} <span class="gear-action-target">${escape(a.target)}</span></span>${starMark(a.target)}</span>`;
        }).join('');
        parts.push(`<div class="gear-step"><div class="gear-step-no">${globalStep}</div><img loading="lazy" decoding="async" class="gear-portrait" src="${img(item.hero+'.png')}" alt="${escape(item.hero)}"><div class="gear-step-main"><div class="gear-step-hero"><strong>${escape(item.hero)}</strong></div><div class="gear-step-actions">${actions}</div></div></div>`);
      });
    });
    return `<div class="gear-role-panel active" data-panel="${role}" id="gear-${role}"><div class="gear-role-head"><div><h3>${meta.title}</h3></div><p>${meta.desc}</p></div><div class="gear-steps">${parts.join('')}</div></div>`;
  };
  const panels=document.getElementById('gear-role-panels');
  panels.innerHTML=rolePanel('warriors',data.warriors)+rolePanel('tacticians',data.tacticians).replace(' class="gear-role-panel active"',' class="gear-role-panel"');
  document.querySelectorAll('[data-gear]').forEach(el=>{const key=el.dataset.gear;if(img(key))el.src=img(key);});
  const tabs=[...document.querySelectorAll('.gear-role-tab')];
  tabs.forEach((tab,i)=>{
    tab.setAttribute('role','tab');
    tab.setAttribute('aria-controls','gear-'+tab.dataset.role);
    tab.setAttribute('aria-selected',String(i === 0));
    tab.tabIndex=i === 0 ? 0 : -1;
    const panel=document.getElementById('gear-'+tab.dataset.role);
    panel.setAttribute('role','tabpanel');
    tab.id = 'tab-'+tab.dataset.role;
    panel.setAttribute('aria-labelledby',tab.id);
    tab.addEventListener('keydown',event=>{
      if (!['ArrowRight','ArrowLeft'].includes(event.key)) return;
      event.preventDefault();
      const next=tabs[1-i];
      next.click();
      next.focus();
    });
  });
  tabs.forEach(tab=>tab.addEventListener('click',()=>{
    const role=tab.dataset.role;
    tabs.forEach(t=>{t.tabIndex=t===tab?0:-1;t.classList.toggle('active',t===tab);t.setAttribute('aria-selected',String(t===tab));});
    document.querySelectorAll('.gear-role-panel').forEach(p=>p.classList.toggle('active',p.dataset.panel===role));
  }));
  document.querySelectorAll('.gear-jump-btn').forEach(btn=>btn.addEventListener('click',()=>{
    const role=btn.dataset.jump; document.querySelector(`.gear-role-tab[data-role="${role}"]`)?.click();
    document.querySelector('.gear-role-tabs')?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth',block:'center'});
  }));
})();
