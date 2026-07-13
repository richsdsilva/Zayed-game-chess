(() => {
  const N = 4;
  const boardEl=document.getElementById('board');
  const playerEl=document.getElementById('player');
  const aiEl=document.getElementById('ai');
  const findEl=document.getElementById('findpiece');
  const starsEl=document.getElementById('stars');
  const overlay=document.getElementById('overlay');
  const playBtn=document.getElementById('playbtn');
  const speakerBtn=document.getElementById('speaker');
  const modeBtn=document.getElementById('modeBtn');
  const modesEl=document.getElementById('modes');
  const fx=document.getElementById('fx');
  const ctx=fx.getContext('2d');

  // Difficulty: aim = chance the robot heads for the star; pMin/pMax = how close the child starts; aiGap = extra distance the robot starts back
  const MODES={
    easy:  {aim:0.25, hops:1, aiGap:2},
    medium:{aim:0.60, hops:2, aiGap:1},
    hard:  {aim:0.90, hops:2, aiGap:0}
  };
  let mode='easy';

  let cells=[];
  let player={r:0,c:0}, ai={r:0,c:0}, star={r:0,c:0};
  let stars=0, busy=false;

  function buildBoard(){
    cells.forEach(c=>c.remove()); cells=[];
    for(let r=0;r<N;r++){for(let c=0;c<N;c++){
      const cell=document.createElement('div');
      cell.className='cell '+((r+c)%2?'dark':'light');
      cell.dataset.r=r; cell.dataset.c=c;
      boardEl.insertBefore(cell, playerEl); cells.push(cell);
    }}
  }
  const cellAt=(r,c)=>cells[r*N+c];
  function cellSize(){return boardEl.getBoundingClientRect().width/N;}
  function place(el,r,c){
    const s=cellSize();
    el.style.width=s+'px'; el.style.height=s+'px';
    el.querySelector('.glyph').style.fontSize=(s*0.82)+'px';
    el.style.left=(c*s)+'px'; el.style.top=(r*s)+'px';
  }
  function renderStars(){ starsEl.innerHTML='<span class="on">\u2B50</span><b>'+stars+'</b>'; }

  const cheb=(a,b)=>Math.max(Math.abs(a.r-b.r),Math.abs(a.c-b.c));
  const same=(a,b)=>a.r===b.r&&a.c===b.c;
  const inB=(r,c)=>r>=0&&r<N&&c>=0&&c<N;
  function neighbors(p){
    const out=[];
    for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){
      if(!dr&&!dc)continue; const r=p.r+dr,c=p.c+dc;
      if(inB(r,c)) out.push({r,c});
    }
    return out;
  }
  function rnd(n){return Math.floor(Math.random()*n);}
  function randCell(){return {r:rnd(N),c:rnd(N)};}
  // Real chess knight moves (L-shape)
  const KMOVES=[[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]];
  function knightMoves(p){const out=[]; for(const m of KMOVES){const r=p.r+m[0],c=p.c+m[1]; if(inB(r,c))out.push({r,c});} return out;}
  function knightDist(from){ // number of L-jumps from a square to every square
    const d=Array.from({length:N},()=>Array(N).fill(-1)); d[from.r][from.c]=0; const q=[from];
    while(q.length){const cur=q.shift(); for(const n of knightMoves(cur)){ if(d[n.r][n.c]<0){d[n.r][n.c]=d[cur.r][cur.c]+1; q.push(n);} }}
    return d;
  }

  function newRound(){
    busy=false;
    const cfg=MODES[mode];
    // horse starts anywhere; star is a set number of L-jumps away
    player=randCell();
    const pdist=knightDist(player);
    let cand=[]; for(let r=0;r<N;r++)for(let c=0;c<N;c++){ if(pdist[r][c]===cfg.hops)cand.push({r,c}); }
    if(!cand.length){ let best=-1; for(let r=0;r<N;r++)for(let c=0;c<N;c++){ if(pdist[r][c]>best)best=pdist[r][c]; }
      for(let r=0;r<N;r++)for(let c=0;c<N;c++){ if(pdist[r][c]===best)cand.push({r,c}); } }
    star=cand[rnd(cand.length)];
    // robot starts extra jumps back on easier modes
    const sdist=knightDist(star);
    let acand=[]; for(let r=0;r<N;r++)for(let c=0;c<N;c++){const cc={r,c}; if(!same(cc,star)&&!same(cc,player)&&sdist[r][c]>=cfg.hops+cfg.aiGap)acand.push(cc);}
    if(!acand.length){for(let r=0;r<N;r++)for(let c=0;c<N;c++){const cc={r,c}; if(!same(cc,star)&&!same(cc,player))acand.push(cc);}}
    ai=acand[rnd(acand.length)];

    // draw star
    cells.forEach(c=>{const t=c.querySelector('.target'); if(t)t.remove();});
    const tg=document.createElement('div'); tg.className='target';
    tg.innerHTML='<div class="ring"></div><div class="starmark">\u2B50</div>';
    cellAt(star.r,star.c).appendChild(tg);

    place(playerEl,player.r,player.c);
    place(aiEl,ai.r,ai.c);
    showHints();
    speak('Hop the horse to the star! It jumps in an L shape.');
  }

  function showHints(){
    cells.forEach(c=>c.classList.remove('hint'));
    knightMoves(player).forEach(n=>{ if(!same(n,ai)) cellAt(n.r,n.c).classList.add('hint'); });
  }

  /* ---- Drag: player moves ONE block only ---- */
  let dragging=false,sx=0,sy=0,bl=0,bt=0;
  playerEl.addEventListener('pointerdown',e=>{
    if(busy)return; dragging=true;
    playerEl.setPointerCapture(e.pointerId); playerEl.classList.add('dragging'); pickup();
    sx=e.clientX; sy=e.clientY; bl=parseFloat(playerEl.style.left)||0; bt=parseFloat(playerEl.style.top)||0;
    e.preventDefault();
  });
  playerEl.addEventListener('pointermove',e=>{
    if(!dragging)return; const s=cellSize(),max=(N-1)*s;
    let nl=bl+(e.clientX-sx), nt=bt+(e.clientY-sy);
    nl=Math.max(-s*0.3,Math.min(max+s*0.3,nl)); nt=Math.max(-s*0.3,Math.min(max+s*0.3,nt));
    playerEl.style.left=nl+'px'; playerEl.style.top=nt+'px';
  });
  playerEl.addEventListener('pointerup',e=>{
    if(!dragging)return; dragging=false; playerEl.classList.remove('dragging');
    const s=cellSize();
    const cx=(parseFloat(playerEl.style.left)||0)+s/2, cy=(parseFloat(playerEl.style.top)||0)+s/2;
    // snap generously to the nearest LEGAL jump square
    const cands=knightMoves(player).filter(m=>!same(m,ai));
    let best=null,bd=Infinity;
    for(const m of cands){const mx=m.c*s+s/2,my=m.r*s+s/2; const d=(mx-cx)*(mx-cx)+(my-cy)*(my-cy); if(d<bd){bd=d;best=m;}}
    const hx=player.c*s+s/2, hy=player.r*s+s/2; const homeD=(hx-cx)*(hx-cx)+(hy-cy)*(hy-cy);
    if(best && bd<=homeD){
      player=best; place(playerEl,player.r,player.c);
      cells.forEach(c=>c.classList.remove('hint'));
      if(same(player,star)){ win(); return; }
      hop();
      busy=true; setTimeout(aiTurn, 550);
    } else {
      busy=true; place(playerEl,player.r,player.c);
      boop(); speak('Land on a glowing dot!');
      setTimeout(()=>{busy=false;},400);
    }
  });

  /* ---- Easy robot: mostly wanders ---- */
  function aiTurn(){
    const sdist=knightDist(star);
    const opts=knightMoves(ai).filter(n=>!same(n,player)&&!same(n,star)); // robot never sits on the star
    if(opts.length){
      let move;
      if(Math.random()<MODES[mode].aim){ // jumps toward the star (more often on harder modes)
        opts.sort((a,b)=>sdist[a.r][a.c]-sdist[b.r][b.c]);
        move=opts[0];
      } else {
        move=opts[rnd(opts.length)];
      }
      ai=move; place(aiEl,ai.r,ai.c); robotStep();
    }
    setTimeout(()=>{ busy=false; showHints(); }, 320);
  }

  function win(){
    busy=true; playerEl.classList.add('pop');
    setTimeout(()=>playerEl.classList.remove('pop'),600);
    confettiBurst(); chime();
    speak(pick(['Yay! You win! Great job!','You did it! Hooray!','You beat the robot! Wonderful!']));
    stars++; renderStars(); saveScore();
    setTimeout(newRound,1700);
  }

  function pick(a){return a[rnd(a.length)];}
  function speak(text){
    try{ if(!('speechSynthesis' in window))return; speechSynthesis.cancel();
      const u=new SpeechSynthesisUtterance(text); u.rate=0.95; u.pitch=1.25; u.volume=1; speechSynthesis.speak(u);
    }catch(e){}
  }
  let ac=null, master=null, unlocked=false;
  function audio(){
    if(!ac){ try{
      ac=new (window.AudioContext||window.webkitAudioContext)();
      master=ac.createGain(); master.gain.value=0.9; master.connect(ac.destination);
    }catch(e){} }
    return ac;
  }
  function unlockAudio(){
    const a=audio(); if(!a) return;
    if(a.state==='suspended'){ try{a.resume();}catch(e){} }
    if(!unlocked){ try{ const o=a.createOscillator(),g=a.createGain(); g.gain.value=0.0001; o.connect(g); g.connect(a.destination); o.start(); o.stop(a.currentTime+0.03); }catch(e){} unlocked=true; }
  }
  function tone(f,st,d,ty,v){
    const a=audio(); if(!a||!master)return;
    const o=a.createOscillator(),g=a.createGain();
    o.type=ty||'sine'; o.frequency.value=f; o.connect(g); g.connect(master);
    const t=a.currentTime+st;
    g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(v||0.3,t+0.02);
    g.gain.exponentialRampToValueAtTime(0.0001,t+d); o.start(t); o.stop(t+d+0.03);
  }
  function chime(){[523.25,659.25,783.99,1046.5].forEach((f,i)=>tone(f,i*0.09,0.35,'triangle',0.32));}
  function boop(){tone(392,0,0.16,'sine',0.24); tone(330,0.12,0.2,'sine',0.24);}
  function hop(){tone(523.25,0,0.09,'triangle',0.3); tone(830.61,0.07,0.14,'triangle',0.3);}
  function pickup(){tone(660,0,0.07,'sine',0.24);}
  function robotStep(){tone(294,0,0.11,'sine',0.2);}

  let parts=[],rafOn=false;
  function sizeCanvas(){fx.width=innerWidth; fx.height=innerHeight;}
  function confettiBurst(){
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const colors=['#FF6B9D','#FFC93C','#4ECDC4','#A78BFA','#FF8C42'];
    const cx=innerWidth/2, cy=innerHeight*0.42;
    for(let i=0;i<80;i++){const ang=Math.random()*Math.PI*2, sp=4+Math.random()*7;
      parts.push({x:cx,y:cy,vx:Math.cos(ang)*sp,vy:Math.sin(ang)*sp-3,s:6+Math.random()*7,c:colors[i%colors.length],rot:Math.random()*6,vr:(Math.random()-.5)*0.4,life:70+Math.random()*30});}
    if(!rafOn){rafOn=true; requestAnimationFrame(step);}
  }
  function step(){
    ctx.clearRect(0,0,fx.width,fx.height);
    parts.forEach(p=>{p.vy+=0.22; p.x+=p.vx; p.y+=p.vy; p.rot+=p.vr; p.life--;
      ctx.save(); ctx.translate(p.x,p.y); ctx.rotate(p.rot); ctx.fillStyle=p.c; ctx.fillRect(-p.s/2,-p.s/2,p.s,p.s*0.6); ctx.restore();});
    parts=parts.filter(p=>p.life>0&&p.y<fx.height+40);
    if(parts.length)requestAnimationFrame(step); else{rafOn=false; ctx.clearRect(0,0,fx.width,fx.height);}
  }
  function loadScore(){try{const v=parseInt(localStorage.getItem('chessplay_stars'),10); if(!isNaN(v)&&v>=0)stars=v;}catch(e){}}
  function saveScore(){try{localStorage.setItem('chessplay_stars',String(stars));}catch(e){}}
  function loadMode(){try{const m=localStorage.getItem('chessplay_mode'); if(m&&MODES[m])mode=m;}catch(e){}}
  function saveMode(){try{localStorage.setItem('chessplay_mode',mode);}catch(e){}}
  function setModeUI(){ modesEl.querySelectorAll('.modebtn').forEach(b=>b.classList.toggle('sel', b.dataset.m===mode)); }
  modesEl.querySelectorAll('.modebtn').forEach(b=>{
    b.addEventListener('click',()=>{ mode=b.dataset.m; saveMode(); setModeUI(); });
  });
  modeBtn.addEventListener('click',()=>{ setModeUI(); overlay.classList.add('show'); });

  playBtn.addEventListener('click',()=>{overlay.classList.remove('show'); unlockAudio(); hop(); newRound();});
  window.addEventListener('pointerdown',()=>{ if(ac&&ac.state==='suspended'){ try{ac.resume();}catch(e){} } },{passive:true});
  speakerBtn.addEventListener('click',()=>{if(!busy)speak('Hop the horse to the star! It jumps in an L shape.');});
  window.addEventListener('resize',()=>{sizeCanvas(); place(playerEl,player.r,player.c); place(aiEl,ai.r,ai.c);});

  buildBoard(); sizeCanvas(); loadScore(); loadMode(); setModeUI(); renderStars(); place(playerEl,0,0); place(aiEl,N-1,N-1);
})();
