(() => {
  const canvas = document.getElementById('embers');
  const hero = document.querySelector('.hero');
  const control = document.querySelector('.effect-toggle');
  const ctx = canvas.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const saveData = navigator.connection?.saveData;
  // Directional glints follow a mouse or a pen, never a touch gesture.
  for (const card of document.querySelectorAll('.chapter')) {
    card.addEventListener('pointermove',event=>{
      if (reduce.matches || event.pointerType === 'touch') return;
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--glow-x',(event.clientX-rect.left)+'px');
      card.style.setProperty('--glow-y',(event.clientY-rect.top)+'px');
    });
  }
  const key = 'goldendragon.effects';
  let enabled = !reduce.matches && !saveData;
  try { if (localStorage.getItem(key) === 'off') enabled=false; } catch {}
  let visible = false, frame, last = 0, width, height, sparks;

  function resize() {
    const rect = hero.getBoundingClientRect();
    if (!rect.width || (rect.width === width && rect.height === height)) return;
    width = rect.width;
    height = rect.height;
    const scale = Math.min(devicePixelRatio,1.75);
    canvas.width = width*scale;
    canvas.height = height*scale;
    ctx.setTransform(scale,0,0,scale,0,0);
    sparks = Array.from({length:Math.min(100,Math.floor(width/12))},()=>{
      const spark = {};
      spawn(spark);
      spark.age = Math.random();
      return spark;
    });
  }
  function spawn(s) {
    s.x = Math.random()*width;
    s.y = height*(.85+Math.random()*.24);
    s.drift = 20+Math.random()*34;
    s.age = 0;
    s.speed = .085+Math.random()*.18;
    s.radius = .45+Math.random()**3*1.45;
    s.seed = Math.random()*20;
  }
  function draw(time) {
    frame = requestAnimationFrame(draw);
    if (!width || time-last<32) return;
    const delta = Math.min(.06,(time-last)/1000);
    last = time;
    ctx.clearRect(0,0,width,height);
    ctx.globalCompositeOperation = 'lighter';
    for (const s of sparks) {
      s.age += s.speed*delta;
      if (s.age>1) spawn(s);
      const w = Math.sin(time*.0015+s.seed);
      const x = s.x+s.drift*Math.sin(s.seed+s.age*4)+w*7;
      const y = s.y-s.age*height*.88;
      const r = s.radius;
      ctx.globalAlpha = Math.sin(s.age*Math.PI)*(.6+.3*w);
      ctx.fillStyle = '#ff641b36';
      ctx.beginPath();
      ctx.arc(x,y,r*2.6,0,Math.PI*2);
      ctx.fill();
      ctx.fillStyle = '#ffa139';
      ctx.beginPath();
      ctx.ellipse(x,y,r*.69,r*1.5,.48,0,Math.PI*2);
      ctx.fill();
    }
  }
  function sync() {
    cancelAnimationFrame(frame);
    control.setAttribute('aria-pressed',String(enabled));
    hero.classList.toggle('no-motion',!enabled);
    if (visible && enabled && !document.hidden) {
      resize();
      frame=requestAnimationFrame(draw);
    } else ctx.clearRect(0,0,width||0,height||0);
  }
  control.addEventListener('click',()=>{
    enabled=!enabled;
    try { localStorage.setItem(key,enabled?'on':'off'); } catch {}
    sync();
  });
  new ResizeObserver(resize).observe(hero);
  new IntersectionObserver(entries=>{
    visible=entries[0].isIntersecting;
    sync();
  }).observe(hero);
  reduce.addEventListener('change',()=>{enabled=!reduce.matches;sync()});
  document.addEventListener('visibilitychange',sync);
  sync();
})();
