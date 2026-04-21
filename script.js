// ==============================
// AUDIO SYSTEM (Web Audio API)
// ==============================
let audioCtx = null;
let isMuted = false;
let bgGainNode = null;
let bgOscillators = [];
let bgIsPlaying = false;

function getAudioCtx() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  return audioCtx;
}

function setMute(muted) {
  isMuted = muted;
  if (bgGainNode) bgGainNode.gain.setTargetAtTime(muted ? 0 : 0.85, getAudioCtx().currentTime, 0.3);
  const btn = document.getElementById('audio-toggle');
  if (btn) { btn.textContent = muted ? '🔇' : '🔊'; btn.classList.toggle('muted', muted); }
}

function toggleMute() { setMute(!isMuted); }

// --- BACKSOUND: Ambient Indonesian gamelan-inspired loop ---
function startBacksound() {
  if (bgIsPlaying) return;
  const ctx = getAudioCtx();
  bgIsPlaying = true;

  // Master gain for background music
  bgGainNode = ctx.createGain();
  bgGainNode.gain.value = isMuted ? 0 : 0.85;
  bgGainNode.connect(ctx.destination);

  // Reverb convolver for ambient feel
  const convolver = ctx.createConvolver();
  const reverbLen = ctx.sampleRate * 2.5;
  const reverbBuf = ctx.createBuffer(2, reverbLen, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = reverbBuf.getChannelData(ch);
    for (let i = 0; i < reverbLen; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / reverbLen, 2.5);
  }
  convolver.buffer = reverbBuf;
  convolver.connect(bgGainNode);

  const dryGain = ctx.createGain(); dryGain.gain.value = 0.85; dryGain.connect(bgGainNode);
  const wetGain = ctx.createGain(); wetGain.gain.value = 0.5; wetGain.connect(convolver);

  // Gamelan-inspired pentatonic notes (slendro scale approx)
  const notes = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25];
  const pattern = [0, 2, 4, 2, 0, 4, 2, 4, 0, 2, 4, 0, 2, 0, 4, 2];
  let step = 0;
  const tempo = 0.65; // seconds per beat

  function playNote() {
    const t = ctx.currentTime;
    const freq = notes[pattern[step % pattern.length]];
    step++;

    // Main tone
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(0.9, t + 0.01);
    env.gain.exponentialRampToValueAtTime(0.001, t + tempo * 0.85);
    osc.connect(env); env.connect(dryGain); env.connect(wetGain);
    osc.start(t); osc.stop(t + tempo);

    // Harmonic (octave above, softer)
    const osc2 = ctx.createOscillator();
    const env2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.value = freq * 2;
    env2.gain.setValueAtTime(0, t);
    env2.gain.linearRampToValueAtTime(0.4, t + 0.01);
    env2.gain.exponentialRampToValueAtTime(0.001, t + tempo * 0.5);
    osc2.connect(env2); env2.connect(wetGain);
    osc2.start(t); osc2.stop(t + tempo);

    // Occasional low drone
    if (step % 8 === 0) {
      const drone = ctx.createOscillator();
      const droneGain = ctx.createGain();
      drone.type = 'triangle';
      drone.frequency.value = notes[0] * 0.5;
      droneGain.gain.setValueAtTime(0.5, t);
      droneGain.gain.linearRampToValueAtTime(0, t + tempo * 2);
      drone.connect(droneGain); droneGain.connect(wetGain);
      drone.start(t); drone.stop(t + tempo * 2);
    }
  }

  playNote();
  const bgInterval = setInterval(() => {
    if (!bgIsPlaying) { clearInterval(bgInterval); return; }
    playNote();
  }, tempo * 1000);
  bgOscillators.push(bgInterval);
}

function stopBacksound() {
  bgIsPlaying = false;
  bgOscillators.forEach(id => clearInterval(id));
  bgOscillators = [];
  if (bgGainNode) {
    bgGainNode.gain.setTargetAtTime(0, getAudioCtx().currentTime, 0.3);
    bgGainNode = null;
  }
}

// --- SFX: Card flip ---
function sfxFlip() {
  if (isMuted) return;
  const ctx = getAudioCtx();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(600, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(900, ctx.currentTime + 0.05);
  gain.gain.setValueAtTime(0.15, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
  osc.connect(gain); gain.connect(ctx.destination);
  osc.start(); osc.stop(ctx.currentTime + 0.12);
}

// --- SFX: Match success ---
function sfxMatch() {
  if (isMuted) return;
  const ctx = getAudioCtx();
  const t = ctx.currentTime;
  const chime = [523.25, 659.25, 783.99, 1046.50];
  chime.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, t + i * 0.08);
    gain.gain.linearRampToValueAtTime(0.25, t + i * 0.08 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.08 + 0.4);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(t + i * 0.08); osc.stop(t + i * 0.08 + 0.4);
  });
}

// --- SFX: Wrong match ---
function sfxWrong() {
  if (isMuted) return;
  const ctx = getAudioCtx();
  const t = ctx.currentTime;
  [220, 185, 160].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.12, t + i * 0.07);
    gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.07 + 0.15);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(t + i * 0.07); osc.stop(t + i * 0.07 + 0.15);
  });
}

// --- SFX: Combo ---
function sfxCombo(level) {
  if (isMuted) return;
  const ctx = getAudioCtx();
  const t = ctx.currentTime;
  const baseFreq = 440 + (level - 2) * 80;
  for (let i = 0; i < 3; i++) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(baseFreq * (1 + i * 0.3), t + i * 0.06);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * (1.5 + i * 0.3), t + i * 0.06 + 0.1);
    gain.gain.setValueAtTime(0.08, t + i * 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.06 + 0.18);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(t + i * 0.06); osc.stop(t + i * 0.06 + 0.18);
  }
}

// --- SFX: WIN ---
function sfxWin(stars) {
  if (isMuted) return;
  const ctx = getAudioCtx();
  const t = ctx.currentTime;
  // Fanfare melody
  const melody = stars === 3
    ? [523.25, 659.25, 783.99, 1046.50, 783.99, 1046.50, 1318.51]
    : stars === 2
    ? [523.25, 659.25, 783.99, 1046.50, 783.99]
    : [523.25, 659.25, 783.99];

  melody.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const delay = i * 0.13;
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, t + delay);
    gain.gain.linearRampToValueAtTime(0.3, t + delay + 0.02);
    gain.gain.setValueAtTime(0.3, t + delay + 0.1);
    gain.gain.exponentialRampToValueAtTime(0.001, t + delay + 0.5);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(t + delay); osc.stop(t + delay + 0.5);

    // Harmony
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.value = freq * 1.25;
    gain2.gain.setValueAtTime(0, t + delay);
    gain2.gain.linearRampToValueAtTime(0.12, t + delay + 0.02);
    gain2.gain.exponentialRampToValueAtTime(0.001, t + delay + 0.4);
    osc2.connect(gain2); gain2.connect(ctx.destination);
    osc2.start(t + delay); osc2.stop(t + delay + 0.4);
  });

  // Grand final chord (after melody)
  const finalT = t + melody.length * 0.13 + 0.1;
  [261.63, 329.63, 392.00, 523.25].forEach(freq => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.2, finalT);
    gain.gain.exponentialRampToValueAtTime(0.001, finalT + 1.5);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(finalT); osc.stop(finalT + 1.5);
  });
}

// --- SFX: LOSE ---
function sfxLose() {
  if (isMuted) return;
  const ctx = getAudioCtx();
  const t = ctx.currentTime;
  // Descending sad tones
  const sadNotes = [440, 392, 349.23, 293.66, 261.63];
  sadNotes.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, t + i * 0.18);
    osc.frequency.linearRampToValueAtTime(freq * 0.9, t + i * 0.18 + 0.3);
    gain.gain.setValueAtTime(0.15, t + i * 0.18);
    gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.18 + 0.4);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(t + i * 0.18); osc.stop(t + i * 0.18 + 0.4);
  });
  // Low rumble
  setTimeout(() => {
    const t2 = ctx.currentTime;
    const noise = ctx.createOscillator();
    const nGain = ctx.createGain();
    noise.type = 'sawtooth';
    noise.frequency.setValueAtTime(80, t2);
    noise.frequency.exponentialRampToValueAtTime(30, t2 + 0.8);
    nGain.gain.setValueAtTime(0.2, t2);
    nGain.gain.exponentialRampToValueAtTime(0.001, t2 + 0.8);
    noise.connect(nGain); nGain.connect(ctx.destination);
    noise.start(t2); noise.stop(t2 + 0.8);
  }, sadNotes.length * 180);
}

// --- SFX: Button click ---
function sfxClick() {
  if (isMuted) return;
  const ctx = getAudioCtx();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(800, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(600, ctx.currentTime + 0.08);
  gain.gain.setValueAtTime(0.1, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
  osc.connect(gain); gain.connect(ctx.destination);
  osc.start(); osc.stop(ctx.currentTime + 0.1);
}

// --- SFX: Timer urgent tick ---
function sfxTick() {
  if (isMuted) return;
  const ctx = getAudioCtx();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'square';
  osc.frequency.value = 1200;
  gain.gain.setValueAtTime(0.05, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);
  osc.connect(gain); gain.connect(ctx.destination);
  osc.start(); osc.stop(ctx.currentTime + 0.05);
}

// ==============================
// DATA PAHLAWAN
// ==============================
const DATA = [
  {id:1,  nama:"Soekarno",            info:"Proklamator & Presiden RI Pertama",   bio:"Bapak Bangsa yang memproklamasikan kemerdekaan RI pada 17 Agustus 1945 bersama Hatta."},
  {id:2,  nama:"Mohammad Hatta",      info:"Bapak Koperasi Indonesia",            bio:"Wakil Presiden pertama RI, dipenjara Belanda, dan memproklamasikan kemerdekaan bersama Soekarno."},
  {id:3,  nama:"R.A. Kartini",        info:"Pelopor Emansipasi Wanita",           bio:"Tokoh perempuan dari Jepara yang memperjuangkan hak pendidikan wanita Indonesia."},
  {id:4,  nama:"Pangeran Diponegoro", info:"Pemimpin Perang Jawa 1825–1830",      bio:"Pangeran yang memimpin perlawanan besar terhadap Belanda dalam Perang Jawa selama lima tahun."},
  {id:5,  nama:"Jenderal Sudirman",   info:"Panglima Besar TNI Pertama",          bio:"Pejuang yang memimpin gerilya meski sakit paru-paru, simbol keteguhan prajurit Indonesia."},
  {id:6,  nama:"Cut Nyak Dien",       info:"Srikandi Perang Aceh",               bio:"Perempuan pejuang Aceh yang tidak pernah menyerah melawan Belanda meski suaminya gugur."},
  {id:7,  nama:"Tuanku Imam Bonjol",  info:"Pemimpin Perang Padri",              bio:"Ulama Minangkabau yang memimpin perlawanan rakyat Padang terhadap penjajah Belanda."},
  {id:8,  nama:"Kapitan Pattimura",   info:"Pahlawan Tanah Maluku",              bio:"Thomas Matulessy, pemimpin heroik rakyat Maluku yang berkorban nyawa demi tanah airnya."},
  {id:9,  nama:"Sultan Hasanuddin",   info:"Ayam Jantan dari Timur",             bio:"Raja Gowa yang dikenal keberaniannya memimpin perlawanan di Sulawesi Selatan melawan VOC."},
  {id:10, nama:"Ki Hajar Dewantara",  info:"Bapak Pendidikan Nasional",          bio:"Pendiri Taman Siswa, tokoh pendidikan yang berjuang agar rakyat pribumi bisa mengenyam ilmu."},
  {id:11, nama:"Dewi Sartika",        info:"Pelopor Pendidikan Perempuan Sunda", bio:"Mendirikan Sekolah Istri di Bandung, memperjuangkan hak belajar kaum perempuan Sunda."},
  {id:12, nama:"Cut Meutia",          info:"Pejuang Wanita Aceh Utara",          bio:"Melanjutkan perlawanan suaminya dan berperang di hutan Aceh hingga gugur sebagai pahlawan."},
  {id:13, nama:"Sultan Agung",        info:"Raja Mataram Islam Terbesar",        bio:"Raja yang menyerang Batavia dan memadukan kalender Saka dengan Hijriah menjadi kalender Jawa."},
  {id:14, nama:"Pangeran Antasari",   info:"Pahlawan Perang Banjar",             bio:"Pemimpin perlawanan suku Banjar terhadap Belanda di Kalimantan Selatan abad ke-19."},
  {id:15, nama:"Sisingamangaraja XII",info:"Raja dan Pahlawan Batak",            bio:"Pemimpin spiritual dan militer Batak yang menolak penjajahan Belanda selama hampir tiga dekade."},
  {id:16, nama:"Nyi Ageng Serang",    info:"Pejuang Wanita Perang Jawa",        bio:"Nenek pejuang yang ikut bertempur bersama Diponegoro meski usia telah senja."},
  {id:17, nama:"Bung Tomo",           info:"Penggerak Pertempuran Surabaya",     bio:"Pahlawan yang membakar semangat arek Surabaya lewat siaran radio dalam pertempuran 10 November."},
  {id:18, nama:"Raden Inten II",      info:"Pahlawan dari Lampung",              bio:"Putra bangsawan Lampung yang gigih memimpin perlawanan terhadap penjajahan Belanda di Sumatera."},
  {id:19, nama:"I Gusti Ngurah Rai",  info:"Pahlawan Perang Puputan Marga",     bio:"Komandan yang memimpin pertempuran Puputan Marga di Bali demi mempertahankan kemerdekaan RI."},
  {id:20, nama:"Teuku Umar",          info:"Panglima Perang Aceh",               bio:"Pahlawan Aceh yang berpura-pura bekerja sama dengan Belanda untuk mendapatkan senjata demi perjuangan."},
];

// ==============================
// LEVEL CONFIG
// ==============================
const CFG = {
  1: {pairs:8,  time:120, mult:2, badge:"Level 1 — Pemula",     cols:"repeat(4,1fr)"},
  2: {pairs:10, time:90,  mult:3, badge:"Level 2 — Pejuang",    cols:"repeat(5,1fr)"},
  3: {pairs:12, time:60,  mult:5, badge:"Level 3 — Legendaris", cols:"repeat(6,1fr)"},
};

// ==============================
// GAME STATE
// ==============================
let curLevel=1, flipped=[], matched=0, total=0, score=0, timerVal=0,
    timerInt=null, locked=false, combo=0, comboTime=0;
let hs = {1:null,2:null,3:null};

// Load / Save HS
function loadHS(){
  try{const s=localStorage.getItem('pk_hs'); if(s) hs=JSON.parse(s);}catch(e){}
  renderHS();
}
function saveHS(lv,data){
  if(!hs[lv]||data.score>hs[lv].score){
    hs[lv]=data;
    localStorage.setItem('pk_hs',JSON.stringify(hs));
    return true;
  }
  return false;
}
function renderHS(){
  [1,2,3].forEach(lv=>{
    const h=hs[lv];
    const el=document.getElementById('hs-'+lv);
    const det=document.getElementById('hs-'+lv+'-det');
    if(h){el.textContent=h.score;el.classList.remove('empty');det.textContent=h.pairs+' pasang · '+h.timeLeft+'s sisa';}
    else{el.textContent='—';el.classList.add('empty');det.textContent='Belum dimainkan';}
  });
}

// ==============================
// PAGE NAV
// ==============================
function showPage(id){
  sfxClick();
  document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
  document.getElementById(id).classList.add('active');
  if(id==='page-level') renderHS();
  // Start backsound on first interaction
  if(!bgIsPlaying) startBacksound();
}

// ==============================
// PARTICLES
// ==============================
(function createParticles(){
  const c=document.getElementById('particles');
  for(let i=0;i<28;i++){
    const p=document.createElement('div');
    p.className='particle';
    p.style.cssText=`left:${Math.random()*100}%;bottom:${Math.random()*20}%;animation-duration:${4+Math.random()*6}s;animation-delay:${Math.random()*8}s;width:${1+Math.random()*2}px;height:${1+Math.random()*2}px;`;
    c.appendChild(p);
  }
})();

// ==============================
// TOAST
// ==============================
let toastT;
function toast(msg,dur=2200){
  const t=document.getElementById('toast');
  t.textContent=msg;t.classList.add('show');
  clearTimeout(toastT);
  toastT=setTimeout(()=>t.classList.remove('show'),dur);
}

// ==============================
// INFO POPUP
// ==============================
let popT;
function showPopup(p){
  document.getElementById('popup-name').textContent=p.nama;
  document.getElementById('popup-text').textContent=p.bio;
  const el=document.getElementById('info-popup');
  el.classList.add('show');
  clearTimeout(popT);
  popT=setTimeout(()=>el.classList.remove('show'),3800);
}

// ==============================
// COMBO
// ==============================
function showCombo(n){
  if(n<2)return;
  sfxCombo(n);
  const el=document.getElementById('combo-ind');
  const msgs=['','','🔥 COMBO!','🔥🔥 COMBO x3!','⚡ SUPER COMBO!','🌟 ULTRA COMBO!'];
  const cols=['','','#F5C842','#FF6B35','#FF2244','#C9A227'];
  const msg=msgs[Math.min(n,msgs.length-1)]||`🌟 COMBO x${n}!`;
  const col=cols[Math.min(n,cols.length-1)]||'#C9A227';
  el.innerHTML=`<div style="font-size:clamp(2rem,6vw,3.5rem);font-family:'Cinzel',serif;font-weight:900;color:${col};text-shadow:0 0 25px ${col},0 0 50px ${col}88;">${msg}</div>`;
  el.classList.remove('show');void el.offsetWidth;el.classList.add('show');
}

// ==============================
// START GAME
// ==============================
function startGame(lv){
  sfxClick();
  if(!bgIsPlaying) startBacksound();
  curLevel=lv;
  const cfg=CFG[lv];
  flipped=[];matched=0;score=0;combo=0;locked=false;total=cfg.pairs;
  timerVal=cfg.time;
  document.getElementById('hud-badge').textContent=cfg.badge;
  document.getElementById('hud-badge').style.color=lv===1?'#2ECC71':lv===2?'#F5C842':'#FF2244';
  updateHUD();buildCards(lv,cfg.pairs);
  showPage('page-game');
  clearInterval(timerInt);
  timerInt=setInterval(tick,1000);
}
function replayGame(){startGame(curLevel);}

// ==============================
// BUILD CARDS
// ==============================
function buildCards(lv,pairs){
  const cfg=CFG[lv];
  const grid=document.getElementById('card-grid');
  grid.style.gridTemplateColumns=cfg.cols;

  const pahl=[...DATA].sort(()=>Math.random()-0.5).slice(0,pairs);
  let cards=[];
  pahl.forEach(p=>{
    cards.push({id:p.id,type:'nama',label:p.nama,pahl:p});
    cards.push({id:p.id,type:'info',label:p.info,pahl:p});
  });
  cards.sort(()=>Math.random()-0.5);

  grid.innerHTML='';
  cards.forEach((c,i)=>{
    const el=document.createElement('div');
    el.className='kartu';
    el.dataset.id=c.id;
    el.dataset.type=c.type;
    el.style.animationDelay=`${i*0.025}s`;
    el.innerHTML=`
      <div class="k-face k-back"></div>
      <div class="k-face k-front ${c.type==='info'?'type-info':''}">
        <div class="k-type">${c.type==='nama'?'👤 NAMA':'📜 JASA'}</div>
        <div class="k-text-main">${c.label}</div>
      </div>`;
    el.addEventListener('click',()=>flipCard(el,c));
    grid.appendChild(el);
  });
  updateProgress();
}

// ==============================
// FLIP & MATCH
// ==============================
function flipCard(el,data){
  if(locked||el.classList.contains('flipped')||el.classList.contains('matched'))return;
  sfxFlip();
  el.classList.add('flipped');
  flipped.push({el,data});
  if(flipped.length===2){locked=true;checkMatch();}
}

function checkMatch(){
  const [a,b]=flipped;
  const isMatch=a.data.id===b.data.id&&a.data.type!==b.data.type;
  if(isMatch){
    sfxMatch();
    const now=Date.now();
    combo=now-comboTime<5000?combo+1:1;
    comboTime=now;
    showCombo(combo);
    const gained=100+(combo>1?combo*25:0)+Math.floor(timerVal*0.5);
    score+=gained;matched++;
    setTimeout(()=>{
      a.el.classList.add('matched');b.el.classList.add('matched');
      const hs=document.getElementById('hud-skor');
      updateHUD();hs.classList.add('score-flash');
      setTimeout(()=>hs.classList.remove('score-flash'),400);
      showPopup(a.data.pahl);updateProgress();
      flipped=[];locked=false;
      if(matched===total)setTimeout(()=>endGame(true),700);
    },350);
  } else {
    sfxWrong();
    combo=0;
    setTimeout(()=>{
      a.el.classList.add('wrong');b.el.classList.add('wrong');
      setTimeout(()=>{a.el.classList.remove('flipped','wrong');b.el.classList.remove('flipped','wrong');flipped=[];locked=false;},520);
    },700);
  }
}

function tick(){
  timerVal--;updateHUD();
  const t=document.getElementById('hud-timer');
  if(timerVal<=15){
    t.classList.add('urgent');
    sfxTick();
  } else {
    t.classList.remove('urgent');
  }
  if(timerVal<=0){clearInterval(timerInt);endGame(false);}
}

function updateHUD(){
  document.getElementById('hud-skor').textContent=score;
  document.getElementById('hud-pasang').textContent=matched+'/'+total;
  document.getElementById('hud-timer').textContent=timerVal;
}
function updateProgress(){
  document.getElementById('prog-fill').style.width=(total>0?(matched/total*100):0)+'%';
}

// ==============================
// END GAME
// ==============================
function endGame(win){
  clearInterval(timerInt);
  const cfg=CFG[curLevel];
  let final=score;
  if(win) final+=timerVal*cfg.mult*10;
  let stars=0;
  if(win){if(timerVal>cfg.time*0.6)stars=3;else if(timerVal>cfg.time*0.25)stars=2;else stars=1;}
  const isNew=win?saveHS(curLevel,{score:final,pairs:matched,timeLeft:timerVal}):false;

  // Play win or lose sound
  setTimeout(()=>{
    if(win) sfxWin(stars);
    else sfxLose();
  }, 300);

  showResult(win,final,stars,isNew);
}

function showResult(win,final,stars,isNew){
  showPage('page-result');
  document.getElementById('res-crown').textContent=win?'🏆':'😔';
  const titles={3:'LUAR BIASA!',2:'HEBAT!',1:'BERHASIL!'};
  document.getElementById('res-title').textContent=win?(titles[stars]||'BERHASIL!'):'WAKTU HABIS!';
  document.getElementById('res-title').className='res-title '+(win?'win':'lose');
  document.getElementById('res-sub').textContent=win?'Kamu pahlawan pengetahuan sejati!':'Jangan menyerah! Coba lagi, pejuang!';
  document.getElementById('res-skor').textContent=final;
  document.getElementById('res-pasang').textContent=matched+'/'+total;
  document.getElementById('res-waktu').textContent=timerVal+'s';
  [1,2,3].forEach((n,i)=>{
    const s=document.getElementById('rs'+n);
    s.classList.remove('on');
    if(n<=stars)setTimeout(()=>s.classList.add('on'),400+i*220);
  });
  document.getElementById('new-rec').style.display=isNew?'inline-flex':'none';
  if(win)launchConfetti(stars);
}

function confirmBack(){
  sfxClick();
  toast('⚠️ Game dihentikan!',1500);
  clearInterval(timerInt);
  setTimeout(()=>showPage('page-level'),400);
}

// ==============================
// CONFETTI
// ==============================
function launchConfetti(stars){
  const canvas=document.getElementById('confetti-canvas');
  const ctx=canvas.getContext('2d');
  canvas.width=window.innerWidth;canvas.height=window.innerHeight;
  const colors=['#C9A227','#F5C842','#C8001A','#FF2244','#FFF6E0','#27AE60','#FFD700','#FF6B35'];
  const count=stars===3?200:stars===2?130:70;
  const parts=Array.from({length:count},()=>({
    x:Math.random()*canvas.width,y:-10-Math.random()*300,
    sz:4+Math.random()*6,color:colors[Math.floor(Math.random()*colors.length)],
    vx:(Math.random()-0.5)*7,vy:2+Math.random()*4,
    rot:Math.random()*360,rs:(Math.random()-0.5)*9,
    shape:Math.random()>.5?'r':'c',op:1
  }));
  let frame=0;
  function draw(){
    ctx.clearRect(0,0,canvas.width,canvas.height);
    parts.forEach(p=>{
      ctx.save();ctx.globalAlpha=p.op;ctx.fillStyle=p.color;
      ctx.translate(p.x,p.y);ctx.rotate(p.rot*Math.PI/180);
      if(p.shape==='r')ctx.fillRect(-p.sz/2,-p.sz/2,p.sz,p.sz*0.6);
      else{ctx.beginPath();ctx.arc(0,0,p.sz/2,0,Math.PI*2);ctx.fill();}
      ctx.restore();
      p.x+=p.vx;p.y+=p.vy;p.rot+=p.rs;p.vy+=0.09;
      if(frame>120)p.op-=0.013;
    });
    frame++;
    if(frame<230)requestAnimationFrame(draw);
    else ctx.clearRect(0,0,canvas.width,canvas.height);
  }
  draw();
}

// ==============================
// INIT
// ==============================
loadHS();

// Start audio on first user click (browser autoplay policy)
document.addEventListener('click', function initAudio() {
  if (!bgIsPlaying) startBacksound();
  document.removeEventListener('click', initAudio);
}, { once: true });