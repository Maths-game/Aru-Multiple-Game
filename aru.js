
// Local storage state
const LS = (k, v) => v === undefined ? JSON.parse(localStorage.getItem(k) || "null") : localStorage.setItem(k, JSON.stringify(v));
const state = LS("aru.state") || {
  name:"Aru",
  mathCorrect:0, mathTotal:0,
  words:0, puzzles:0,
  highScore:0,
  soundOn:true, musicOn:false,
  aiKey:"",
};
function save(){ LS("aru.state", state); }

class Sound {
  constructor(){ this.ctx=null; this.enabled=true; this.music=false; this.musicOsc=null; this.master=null; }
  init(){ if(this.ctx) return; const Ctx=window.AudioContext||window.webkitAudioContext; if(!Ctx) return; this.ctx=new Ctx(); this.master=this.ctx.createGain(); this.master.gain.value=0.11; this.master.connect(this.ctx.destination); }
  setEnabled(v){ this.enabled=v; if(!v) this.stopMusic(); }
  setMusic(v){ this.music=v; if(v) this.playMusic(); else this.stopMusic(); }
  tone(freq=440,dur=.18,type="sine"){ if(!this.enabled) return; this.init(); if(!this.ctx||!this.master) return; const o=this.ctx.createOscillator(), g=this.ctx.createGain(); o.type=type; o.frequency.value=freq; g.gain.value=0.0001; o.connect(g); g.connect(this.master); o.start(); const now=this.ctx.currentTime; g.gain.linearRampToValueAtTime(0.16,now+.01); g.gain.exponentialRampToValueAtTime(0.00001,now+dur); o.stop(now+dur+.05); }
  correct(){ this.tone(587,.12,"sine"); setTimeout(()=>this.tone(784,.12,"sine"),120); setTimeout(()=>this.tone(988,.18,"triangle"),240); }
  wrong(){ this.tone(200,.2,"sawtooth"); setTimeout(()=>this.tone(160,.18,"square"),150); }
  click(){ this.tone(700,.06,"triangle"); }
  jump(){ this.tone(660,.09,"triangle"); }
  playMusic(){ if(!this.enabled||!this.music) return; this.init(); if(!this.ctx||this.musicOsc) return; const o=this.ctx.createOscillator(), g=this.ctx.createGain(); o.type="triangle"; o.frequency.value=220; g.gain.value=0.02; o.connect(g); g.connect(this.master); o.start(); this.musicOsc=o; const pulse=()=>{ if(!this.ctx||!this.musicOsc||!this.music) return; this.musicOsc.frequency.setValueAtTime(220,this.ctx.currentTime); setTimeout(()=>{ if(this.musicOsc&&this.ctx) this.musicOsc.frequency.setValueAtTime(277,this.ctx.currentTime); },1000); if(this.music) setTimeout(pulse,2000); }; pulse(); }
  stopMusic(){ if(this.musicOsc){ try{this.musicOsc.stop()}catch{} this.musicOsc.disconnect(); this.musicOsc=null; } }
}
const sound = new Sound();
sound.setEnabled(state.soundOn); sound.setMusic(state.musicOn);

// Google AI helper
async function aiPrompt(prompt){
  const key = state.aiKey || "";
  if(!key){ throw new Error("No API key set. Go to Settings and paste your Google AI key."); }
  const url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent?key="+encodeURIComponent(key);
  const body = { contents:[{ parts:[{text: prompt}]}] };
  const res = await fetch(url, {method:"POST", headers:{"Content-Type":"application/json"}, body: JSON.stringify(body)});
  if(!res.ok){ const t=await res.text(); throw new Error("AI error: "+t); }
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.map(p=>p.text).join("\n").trim() || "";
  return text || "(No response)";
}

// Helpers
function $(id){ return document.getElementById(id); }
function setToggles(){ const b1=$("btn-sound"), b2=$("btn-music"); if(b1) b1.textContent = state.soundOn ? "🔊" : "🔇"; if(b2) b2.textContent = state.musicOn ? "⏸" : "▶️"; }
function initHeader(){
  const b1=$("btn-sound"), b2=$("btn-music");
  if(b1) b1.onclick=()=>{ state.soundOn=!state.soundOn; sound.setEnabled(state.soundOn); save(); setToggles(); };
  if(b2) b2.onclick=()=>{ state.musicOn=!state.musicOn; sound.setMusic(state.musicOn); save(); setToggles(); };
  setToggles();
  if($("child-name")) $("child-name").value = state.name || "";
  if($("greet")) $("greet").textContent = state.name ? ("Hi "+state.name+"!") : "Hi!";
}

// Math
function initMath(){
  if(!$("math-a")) return;
  let streak=0, q={a:0,b:0,op:"+",ans:0};
  const rand=(lo,hi)=>Math.floor(Math.random()*(hi-lo+1))+lo;
  function newQ(){
    const op=$("math-op").value, [lo,hi]=$("math-range").value.split("-").map(Number);
    let a=rand(lo,hi), b=rand(lo,hi), ans=0, show=op;
    if(op==="+") ans=a+b; else if(op==="-") ans=a-b; else { ans=a*b; show="×"; }
    q={a,b,op,ans}; $("math-a").textContent=a; $("math-b").textContent=b; $("math-op-show").textContent=show; $("math-input").value="";
  }
  function check(){
    const val=Number($("math-input").value);
    const ok = (val===q.ans);
    if(ok){ streak++; sound.correct(); state.mathCorrect++; } else { streak=0; sound.wrong(); }
    state.mathTotal++; $("math-streak").textContent=String(streak); save(); newQ(); updateStats();
  }
  $("btn-check").onclick=check;
  $("btn-skip").onclick=()=>{ sound.click(); newQ(); };
  $("math-op").onchange=newQ; $("math-range").onchange=newQ;
  newQ();
}

// Reading
function initReading(){
  if(!$("read-word")) return;
  const WORDS=["the","and","you","to","was","for","are","with","they","said","like","play","look","come","what","this","that","here","there","little","where","down","help","find","fun","make","can","went","have","made"];
  let i=0; function show(){ $("read-word").textContent=WORDS[i]; }
  $("prev").onclick=()=>{ i=(i-1+WORDS.length)%WORDS.length; sound.click(); show(); };
  $("next").onclick=()=>{ i=(i+1)%WORDS.length; sound.click(); show(); };
  $("speak").onclick=()=>{ try{ const u=new SpeechSynthesisUtterance(WORDS[i]); u.rate=.95; u.pitch=1.1; speechSynthesis.cancel(); speechSynthesis.speak(u);}catch{} state.words++; save(); updateStats(); };
  $("ai-idea").onclick=async()=>{
    $("ai-out").textContent="Thinking...";
    try{
      const txt = await aiPrompt("Give one short kid-friendly sentence for reading practice, CEFR A1 level, 6-8 words. No quotes.");
      $("ai-out").textContent=txt;
    }catch(e){ $("ai-out").textContent=e.message; }
  };
  show();
}

// Puzzles
function initPuzzles(){
  if(!$("board")) return;
  const EMOJIS=["🐶","🐱","🦊","🐻","🐼","🦁","🐮","🐸","🐵","🐷","🐔","🐧","🐰","🦄","🐨","🐙"];
  let tiles=[], sel=[], moves=0;
  const shuffle=a=>{a=a.slice(); for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]];} return a;};
  function makeTiles(){ const picks=shuffle(EMOJIS).slice(0,8); const doubled=shuffle(picks.concat(picks)); return doubled.map((e,i)=>({id:i,e,f:false,m:false})); }
  function renderBoard(){ const board=$("board"); board.innerHTML=""; tiles.forEach(t=>{ const b=document.createElement("button"); b.className="tile"; b.textContent=(t.f||t.m)?t.e:"❓"; b.onclick=()=>flip(t.id); board.appendChild(b); }); $("moves").textContent=String(moves); }
  function flip(id){ const t=tiles.find(x=>x.id===id); if(!t||t.m||sel.includes(id)) return; const open=tiles.filter(x=>x.f&&!x.m).length; if(open>=2) return; t.f=true; sel.push(id); renderBoard(); if(sel.length===2){ const [aId,bId]=sel; const A=tiles.find(x=>x.id===aId), B=tiles.find(x=>x.id===bId); moves++; if(A.e===B.e){ sound.correct(); A.m=B.m=true; sel=[]; renderBoard(); if(tiles.every(x=>x.m)){ state.puzzles++; save(); alert("Nice! Memory solved 🎉"); updateStats(); } } else { sound.wrong(); setTimeout(()=>{ A.f=B.f=false; sel=[]; renderBoard(); },700); } } }
  $("mem-reset").onclick=()=>{ sound.click(); tiles=makeTiles(); sel=[]; moves=0; renderBoard(); };
  tiles=makeTiles(); renderBoard();

  // Sliding
  let slide=[], smoves=0;
  function isSolvable(arr){ let inv=0; for(let i=0;i<16;i++){ for(let j=i+1;j<16;j++){ if(arr[i]&&arr[j]&&arr[i]>arr[j]) inv++; } } const rowFromBottom=4-Math.floor(arr.indexOf(0)/4); return (rowFromBottom%2===0)?(inv%2===1):(inv%2===0); }
  function slideShuffle(){ let arr=[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,0]; do{ arr=shuffle(arr); }while(!isSolvable(arr)); return arr; }
  function slideRender(){ const b=$("slide-board"); b.innerHTML=""; slide.forEach((v,i)=>{ const btn=document.createElement("button"); btn.className="tile"; btn.textContent=v?String(v):" "; btn.style.opacity=v?1:.35; btn.onclick=()=>slideMove(i); b.appendChild(btn); }); $("smoves").textContent=String(smoves); if(slideSolved()){ state.puzzles++; save(); alert("Great! Sliding puzzle solved 🎉"); updateStats(); } }
  function slideNeighbors(i){ const n=[]; const r=Math.floor(i/4), c=i%4; const push=(rr,cc)=>{ if(rr>=0&&rr<4&&cc>=0&&cc<4) n.push(rr*4+cc); }; push(r-1,c); push(r+1,c); push(r,c-1); push(r,c+1); return n; }
  function slideMove(i){ const z=slide.indexOf(0); if(slideNeighbors(i).includes(z)){ [slide[i],slide[z]]=[slide[z],slide[i]]; smoves++; sound.click(); slideRender(); } }
  function slideReset(){ slide=slideShuffle(); smoves=0; slideRender(); }
  function slideSolved(){ for(let i=0;i<15;i++) if(slide[i]!==i+1) return false; return slide[15]===0; }
  $("slide-reset").onclick=()=>{ sound.click(); slideReset(); }; slideReset();

  // Word scramble
  const WORD_BANK=["apple","tiger","zebra","piano","happy","smile","robot","candy","puzzle","rocket","sunny","rainbow","planet","music","bunny","flower"];
  let goal="", scrambled="";
  const shuffleWord=w=>{ let a=w.split(""); do{ a=shuffle(a); }while(a.join("")===w); return a.join(""); };
  function newScramble(){ goal=WORD_BANK[Math.floor(Math.random()*WORD_BANK.length)]; scrambled=shuffleWord(goal); $("scramble").textContent=scrambled.toUpperCase(); $("guess").value=""; }
  $("check").onclick=()=>{ const g=($("guess").value||"").trim().toLowerCase(); if(!g) return; if(g===goal){ sound.correct(); state.puzzles++; alert("Correct! 🎉 The word is "+goal); newScramble(); save(); updateStats(); } else { sound.wrong(); alert("Try again"); } };
  $("new").onclick=()=>{ sound.click(); newScramble(); };
  $("ai-word").onclick=async()=>{
    $("ai-word-out").textContent="Thinking...";
    try{ const txt=await aiPrompt("Give one fun 5-letter kid word for a word scramble game."); $("ai-word-out").textContent=txt; }catch(e){ $("ai-word-out").textContent=e.message; }
  }
  newScramble();
}

// Game
function initGame(){
  const canvas=$("game"); if(!canvas) return;
  const g=canvas.getContext("2d");
  function resize(){ canvas.width = canvas.clientWidth; canvas.height = 300; }
  resize(); window.addEventListener("resize", resize);
  let running=false, score=0, speed=4, y=220, vy=0, gravity=0.6, onGround=true, obstacles=[], lastSpawn=0;
  function spawn(){ const now=performance.now(); if(now-lastSpawn>1200){ obstacles.push({x:canvas.width+20,w:20+rand(0,10),h:30+rand(0,40)}); lastSpawn=now; } }
  function rand(a,b){ return Math.floor(Math.random()*(b-a+1))+a; }
  function step(){ if(!running) return; g.clearRect(0,0,canvas.width,canvas.height);
    g.fillStyle="#e5e7eb"; g.fillRect(0,260,canvas.width,4);
    vy+=gravity; y+=vy; if(y>220){ y=220; vy=0; onGround=true; }
    g.fillStyle="#6366f1"; g.fillRect(60,y,28,40);
    spawn(); for(const o of obstacles){ o.x-=speed; g.fillStyle="#0ea5e9"; g.fillRect(o.x,260-o.h,o.w,o.h); }
    obstacles=obstacles.filter(o=>o.x>-40);
    score+=1; speed = 4 + Math.min(6, Math.floor(score/300)); $("gscore").textContent=String(score);
    for(const o of obstacles){ if(60<o.x+o.w && 60+28>o.x && y<260 && y+40>260-o.h){ gameOver(); return; } }
    requestAnimationFrame(step);
  }
  function jump(){ if(onGround){ vy=-11; onGround=false; sound.jump(); } }
  canvas.addEventListener("click", jump); window.addEventListener("keydown", e=>{ if(e.code==="Space"){ e.preventDefault(); jump(); } });
  $("start").onclick=()=>{ if(running) return; running=true; requestAnimationFrame(step); };
  $("pause").onclick=()=>{ running=false; };
  $("reset").onclick=()=>{ running=false; score=0; speed=4; y=220; vy=0; onGround=true; obstacles=[]; g.clearRect(0,0,canvas.width,canvas.height); $("gscore").textContent="0"; };
  function gameOver(){ running=false; sound.wrong(); state.highScore = Math.max(state.highScore, score); alert("Game over! Score: "+score); save(); updateStats(); }
}

// Stats
function updateStats(){
  const acc = state.mathTotal ? Math.round((state.mathCorrect/state.mathTotal)*100) : 0;
  const el = (id)=>document.getElementById(id);
  if(!el("stat-acc")) return;
  el("stat-acc").textContent = acc + "%";
  el("stat-corr").textContent = state.mathCorrect;
  el("stat-total").textContent = state.mathTotal;
  el("stat-words").textContent = state.words;
  el("stat-puzzles").textContent = state.puzzles;
  el("stat-high").textContent = state.highScore;
  const c=$("chart"); if(c&&c.getContext){ const g=c.getContext("2d"); g.clearRect(0,0,c.width,c.height); const data=[{n:"Math",v:acc},{n:"Read",v:state.words},{n:"Puzzle",v:state.puzzles},{n:"High",v:state.highScore}]; const max=Math.max(10,...data.map(d=>d.v)); const barW=80,gap=40; let x=30; g.strokeStyle="#e2e8f0"; for(let y=180;y>=0;y-=30){ g.beginPath(); g.moveTo(0,y+20); g.lineTo(c.width,y+20); g.stroke(); } data.forEach(d=>{ const h=Math.round((d.v/max)*160); g.fillStyle="#6366f1"; g.fillRect(x,180-h+20,barW,h); g.fillStyle="#0f172a"; g.font="12px system-ui"; g.fillText(d.n,x,210); g.fillText(String(d.v),x+barW/2-8,180-h+12+20); x+=barW+gap; }); }
}

// PWA
let deferredPrompt=null;
window.addEventListener("beforeinstallprompt", e=>{ e.preventDefault(); deferredPrompt=e; const b=document.querySelectorAll(".btn-install"); b.forEach(x=>x.classList.remove("hidden")); });
async function doInstall(){ if(!deferredPrompt){ alert("Use Add to Home Screen from your browser menu"); return; } deferredPrompt.prompt(); await deferredPrompt.userChoice; deferredPrompt=null; }

// Settings
function initSettings(){
  if(!$("ai-key")) return;
  $("child-name").value = state.name || "";
  $("ai-key").value = state.aiKey || "";
  $("save-settings").onclick=()=>{
    state.name = $("child-name").value.trim() || "Aru";
    state.aiKey = $("ai-key").value.trim();
    sound.setEnabled(state.soundOn);
    save(); alert("Saved");
  };
}

// Bootstrap
document.addEventListener("DOMContentLoaded", ()=>{
  initHeader();
  initMath();
  initReading();
  initPuzzles();
  initGame();
  if($("chart")) updateStats();
  initSettings();
  document.querySelectorAll(".btn-install").forEach(b=>b.onclick=doInstall);
  if("serviceWorker" in navigator){ navigator.serviceWorker.register("./sw.js"); }
});