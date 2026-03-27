/* ============================================================
   FísicaLab — app.js  (Main Application Logic)
   ============================================================ */

/* ===== DATA STORE ===== */
const DB = {
  users: [
    { username:'luis', email:'luis@fisica.com', password:'19112223', role:'founder', muted:false, muteUntil:null, active:true },
    { username:'admin', email:'admin@fisica.com', password:'admin123', role:'manager', muted:false, muteUntil:null, active:true }
  ],
  messages: { public:[], staff:[], admin:[] },
  feedbacks: [],
  logs: [],
  activity: [],
  mutes: [],
  videos: [
    { id:1, title:'Introdução ao MU', url:'https://www.youtube.com/embed/dQw4w9WgXcQ', desc:'Conceitos básicos do Movimento Uniforme', active:true },
    { id:2, title:'MUV na prática', url:'https://www.youtube.com/embed/dQw4w9WgXcQ', desc:'Exemplos práticos do MUV com experimentos', active:true }
  ],
  chatMonitorLog: [],
  nickBlacklist: ['sexo','porno','merda','puta','caralho','fdp','vadia','buceta','cu','pau','foda','corno','viado','xota','otario','idiota','burro','imbecil','retardado','cuzao','bosta','lixo','desgraça'],
  badWords: ['sexo','porno','merda','puta','caralho','fdp','vadia','buceta','cu ','pau ','foda','corno','viado','xota','otario','idiota','burro','imbecil','retardado','cuzao','bosta']
};

let currentUser = null;
let currentLang = 'pt';
let isDark = true;

/* ===== I18N ===== */
const LANG = {
  pt: { sim_title:'Simulação Interativa', sim_sub:'Observe MU e MUV em tempo real', theory:'Teoria', exercise:'Exercícios' },
  en: { sim_title:'Interactive Simulation', sim_sub:'Watch MU and MUV in real time', theory:'Theory', exercise:'Exercises' },
  es: { sim_title:'Simulación Interactiva', sim_sub:'Observe MU y MUV en tiempo real', theory:'Teoría', exercise:'Ejercicios' }
};
function changeLang(l){
  currentLang=l;
  document.querySelectorAll('[data-i18n]').forEach(el=>{
    const k=el.dataset.i18n;
    if(LANG[l][k]) el.textContent=LANG[l][k];
  });
  showToast('Idioma alterado','info');
}

/* ===== THEME ===== */
function toggleTheme(){
  isDark=!isDark;
  document.body.classList.toggle('light-mode',!isDark);
  document.querySelector('.theme-toggle').textContent=isDark?'🌙':'☀️';
}

/* ===== PAGES ===== */
function showPage(p){
  document.querySelectorAll('.page').forEach(el=>el.classList.remove('active'));
  document.querySelectorAll('.nav-link').forEach(el=>el.classList.remove('active'));
  const pg=document.getElementById(p+'-page');
  if(pg) pg.classList.add('active');
  const btn=document.querySelector(`.nav-link[onclick="showPage('${p}')"]`);
  if(btn) btn.classList.add('active');
  document.getElementById('mobile-menu').classList.remove('open');
  // page-specific init
  if(p==='exercise') generateExercise();
  if(p==='slides') initSlides();
  if(p==='admin'){ if(!currentUser||!isAdmin(currentUser)){showToast('Acesso negado','error');showPage('hero');return;} renderAdminPanel(); }
  if(p==='chat') initChat();
  if(p==='videos') renderVideos();
  if(p==='feedback') renderFeedbacks();
  logActivity(p);
}

function toggleMobileMenu(){
  const m=document.getElementById('mobile-menu');
  m.classList.toggle('open');
}

/* ===== ROLES ===== */
const ROLES=['user','teacher','director','aux','manager','owner','founder'];
function roleLevel(r){ return ROLES.indexOf(r); }
function isAdmin(u){ return roleLevel(u.role)>=roleLevel('aux'); }
function isOwnerUp(u){ return roleLevel(u.role)>=roleLevel('owner'); }
function isFounder(u){ return u.role==='founder'; }

function roleBadge(role){
  const map={founder:'badge-founder',owner:'badge-owner',manager:'badge-manager',aux:'badge-aux',director:'badge-director',teacher:'badge-teacher',user:'badge-user'};
  const labels={founder:'Fundador & Scripter',owner:'Dono',manager:'Gerente',aux:'Auxiliar',director:'Diretor(a)',teacher:'Professor(a)',user:'Usuário'};
  return `<span class="badge ${map[role]||'badge-user'}">${labels[role]||role}</span>`;
}

/* ===== AUTH ===== */
function showRegister(){ document.getElementById('loginForm').style.display='none'; document.getElementById('registerForm').style.display='block'; }
function showLogin(){ document.getElementById('registerForm').style.display='none'; document.getElementById('loginForm').style.display='block'; }

function toggleEye(id,btn){
  const inp=document.getElementById(id);
  inp.type=inp.type==='password'?'text':'password';
  btn.textContent=inp.type==='password'?'👁':'🙈';
}

function checkNick(val){
  const warn=document.getElementById('nickWarn');
  const bad=DB.nickBlacklist.some(w=>val.toLowerCase().includes(w));
  warn.classList.toggle('show', bad);
}

function doLogin(){
  const u=document.getElementById('loginUser').value.trim();
  const p=document.getElementById('loginPass').value;
  if(!u||!p){ showToast('Preencha todos os campos','error'); return; }
  const found=DB.users.find(x=>(x.username===u||x.email===u) && x.password===p && x.active);
  if(!found){ showToast('Usuário ou senha inválidos','error'); return; }
  currentUser=found;
  addLog(`Login: ${found.username}`);
  updateNavUser();
  showToast(`Bem-vindo, ${found.username}! ${roleBadge(found.role)}`,'success');
  showPage('hero');
}

function doRegister(){
  const u=document.getElementById('regUser').value.trim();
  const e=document.getElementById('regEmail').value.trim();
  const p=document.getElementById('regPass').value;
  const p2=document.getElementById('regPass2').value;
  if(!u||!e||!p){ showToast('Preencha todos os campos','error'); return; }
  if(p!==p2){ showToast('Senhas não coincidem','error'); return; }
  if(p.length<6){ showToast('Senha muito curta (mín 6 caracteres)','error'); return; }
  if(DB.nickBlacklist.some(w=>u.toLowerCase().includes(w))){
    const admins=DB.users.filter(x=>isAdmin(x));
    admins.forEach(a=>{ addLog(`⚠ Nick inadequado tentado: "${u}" (IP registrado)`); });
    showToast('Nome de usuário inadequado! Admins foram notificados.','error');
    return;
  }
  if(DB.users.find(x=>x.username===u||x.email===e)){ showToast('Usuário ou e-mail já existe','error'); return; }
  const newUser={username:u,email:e,password:p,role:'user',muted:false,muteUntil:null,active:true};
  DB.users.push(newUser);
  currentUser=newUser;
  addLog(`Cadastro: ${u}`);
  updateNavUser();
  showToast(`Conta criada! Bem-vindo, ${u}!`,'success');
  showPage('hero');
}

function doLogout(){
  addLog(`Logout: ${currentUser.username}`);
  currentUser=null;
  updateNavUser();
  showToast('Até logo!','info');
  showPage('hero');
}

function updateNavUser(){
  const area=document.getElementById('nav-auth-area');
  const staffTab=document.getElementById('staffChatTab');
  const adminTab=document.getElementById('adminChatTab');
  if(currentUser){
    area.innerHTML=`
      <div class="nav-user">
        <div class="avatar">${currentUser.username[0].toUpperCase()}</div>
        <span style="font-size:13px;font-weight:600;">${currentUser.username}</span>
        ${roleBadge(currentUser.role)}
        ${isAdmin(currentUser)?`<button class="btn btn-secondary" onclick="showPage('admin')" style="font-size:12px;padding:5px 10px;">Admin</button>`:''}
        <button class="btn btn-secondary" onclick="doLogout()" style="font-size:12px;padding:5px 10px;">Sair</button>
      </div>`;
    if(staffTab) staffTab.style.display=(roleLevel(currentUser.role)>=roleLevel('teacher'))?'':'none';
    if(adminTab) adminTab.style.display=isAdmin(currentUser)?'':'none';
  } else {
    area.innerHTML=`<button class="btn btn-primary" onclick="showPage('auth')" style="font-size:13px;padding:7px 14px;">Entrar</button>`;
    if(staffTab) staffTab.style.display='none';
    if(adminTab) adminTab.style.display='none';
  }
}

/* ===== SIMULATION ===== */
let simRunning=false;
let simAnim=null;
let simTime=0;
let muPos=0;
let muvPos=0;
let muvVel=0;
let muSpeed=2;
let muvAcc=0.5;
const SIM_SCALE=40;
const SIM_MAX=12;

function updateSimParams(){
  muSpeed=parseFloat(document.getElementById('muSpeed').value);
  muvAcc=parseFloat(document.getElementById('muvAcc').value);
  document.getElementById('muSpeedVal').textContent=muSpeed;
  document.getElementById('muvAccVal').textContent=muvAcc.toFixed(1);
}

function simToggle(){
  simRunning=!simRunning;
  document.getElementById('simStartBtn').textContent=simRunning?'⏸ Pausar':'▶ Iniciar';
  if(simRunning) simStep();
}

function simReset(){
  simRunning=false;
  if(simAnim) cancelAnimationFrame(simAnim);
  simTime=0; muPos=0; muvPos=0; muvVel=0;
  document.getElementById('simStartBtn').textContent='▶ Iniciar';
  updateSimInfo();
  drawSim();
}

let lastTs=null;
function simStep(ts){
  if(!simRunning) return;
  if(!lastTs) lastTs=ts;
  const dt=Math.min((ts-lastTs)/1000, 0.05);
  lastTs=ts;
  simTime+=dt;
  muPos+=muSpeed*dt;
  muvVel+=muvAcc*dt;
  muvPos+=muvVel*dt;
  if(muPos>SIM_MAX) muPos=0;
  if(muvPos>SIM_MAX){ muvPos=0; muvVel=0; }
  updateSimInfo();
  drawSim();
  simAnim=requestAnimationFrame(simStep);
}

function updateSimInfo(){
  document.getElementById('mu-pos').textContent=muPos.toFixed(2)+' m';
  document.getElementById('muv-pos').textContent=muvPos.toFixed(2)+' m';
  document.getElementById('sim-time').textContent=simTime.toFixed(2)+' s';
  document.getElementById('muv-vel').textContent=muvVel.toFixed(2)+' m/s';
}

function drawSim(){
  const canvas=document.getElementById('sim-canvas');
  if(!canvas) return;
  const W=canvas.parentElement.clientWidth;
  const H=380;
  canvas.width=W; canvas.height=H;
  const ctx=canvas.getContext('2d');
  ctx.clearRect(0,0,W,H);
  
  // Background
  ctx.fillStyle=getComputedStyle(document.body).getPropertyValue('--bg2').trim()||'#111827';
  ctx.fillRect(0,0,W,H);
  
  // Grid lines
  ctx.strokeStyle='rgba(255,255,255,0.04)';
  ctx.lineWidth=1;
  for(let x=0;x<W;x+=50){ ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke(); }
  for(let y=0;y<H;y+=50){ ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke(); }
  
  const TRACK_W=W-80;
  const TRACK_START=40;

  // === MU TRACK (top, horizontal flat) ===
  const muY=120;
  // Track gradient
  const muGrad=ctx.createLinearGradient(TRACK_START,0,TRACK_START+TRACK_W,0);
  muGrad.addColorStop(0,'rgba(0,212,255,0.3)');
  muGrad.addColorStop(1,'rgba(0,212,255,0.05)');
  ctx.fillStyle=muGrad;
  ctx.fillRect(TRACK_START,muY-6,TRACK_W,12);
  ctx.strokeStyle='#00d4ff';
  ctx.lineWidth=2;
  ctx.strokeRect(TRACK_START,muY-6,TRACK_W,12);
  
  // MU Label
  ctx.fillStyle='#00d4ff';
  ctx.font='bold 13px Space Mono, monospace';
  ctx.fillText('MU — Rampa Reta (velocidade constante)',TRACK_START,muY-16);
  
  // MU car
  const muCarX=TRACK_START+(muPos/SIM_MAX)*TRACK_W;
  drawCar(ctx,muCarX,muY-6,'#00d4ff');
  
  // MU velocity arrow
  const arrowLen=muSpeed*15;
  ctx.beginPath();ctx.moveTo(muCarX+20,muY-24);ctx.lineTo(muCarX+20+arrowLen,muY-24);
  ctx.strokeStyle='#00d4ff';ctx.lineWidth=2;ctx.stroke();
  drawArrowHead(ctx,muCarX+20+arrowLen,muY-24,'right','#00d4ff');
  ctx.fillStyle='#00d4ff';ctx.font='11px Space Mono, monospace';
  ctx.fillText(`v=${muSpeed} m/s`,muCarX+22,muY-30);

  // === MUV TRACK (bottom, inclined) ===
  const muvYStart=260;
  const muvYEnd=320;
  ctx.save();
  // Inclined track
  ctx.beginPath();
  ctx.moveTo(TRACK_START,muvYStart);
  ctx.lineTo(TRACK_START+TRACK_W,muvYEnd);
  ctx.lineWidth=12;
  const muvGrad=ctx.createLinearGradient(TRACK_START,0,TRACK_START+TRACK_W,0);
  muvGrad.addColorStop(0,'rgba(245,158,11,0.4)');
  muvGrad.addColorStop(1,'rgba(245,158,11,0.1)');
  ctx.strokeStyle=muvGrad;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(TRACK_START,muvYStart);
  ctx.lineTo(TRACK_START+TRACK_W,muvYEnd);
  ctx.lineWidth=2;
  ctx.strokeStyle='#f59e0b';
  ctx.stroke();
  ctx.restore();
  
  // MUV label
  ctx.fillStyle='#f59e0b';
  ctx.font='bold 13px Space Mono, monospace';
  ctx.fillText('MUV — Rampa Inclinada (aceleração constante)',TRACK_START,muvYStart-12);
  
  // MUV car position along incline
  const ratio=muvPos/SIM_MAX;
  const muvCarX=TRACK_START+ratio*TRACK_W;
  const muvCarY=muvYStart+(muvYEnd-muvYStart)*ratio;
  
  ctx.save();
  const angle=Math.atan2(muvYEnd-muvYStart,TRACK_W);
  ctx.translate(muvCarX,muvCarY-6);
  ctx.rotate(angle);
  drawCarLocal(ctx,'#f59e0b');
  ctx.restore();
  
  // MUV velocity arrow (horizontal for readability)
  const vArrowLen=Math.min(muvVel*10,100);
  ctx.beginPath();ctx.moveTo(muvCarX+20,muvCarY-24);ctx.lineTo(muvCarX+20+vArrowLen,muvCarY-24);
  ctx.strokeStyle='#f59e0b';ctx.lineWidth=2;ctx.stroke();
  if(vArrowLen>5) drawArrowHead(ctx,muvCarX+20+vArrowLen,muvCarY-24,'right','#f59e0b');
  ctx.fillStyle='#f59e0b';ctx.font='11px Space Mono, monospace';
  ctx.fillText(`v=${muvVel.toFixed(1)} m/s`,muvCarX+22,muvCarY-30);
  
  // Time display
  ctx.fillStyle='rgba(255,255,255,0.6)';
  ctx.font='12px Space Mono, monospace';
  ctx.fillText(`t = ${simTime.toFixed(1)} s`,W-100,30);
}

function drawCar(ctx,x,y,color){
  const w=44,h=20,r=5;
  ctx.fillStyle=color;
  ctx.beginPath();
  ctx.roundRect(x-w/2,y-h,w,h,r);
  ctx.fill();
  ctx.fillStyle='rgba(0,0,0,0.3)';
  ctx.beginPath();ctx.arc(x-10,y,7,0,Math.PI*2);ctx.fill();
  ctx.beginPath();ctx.arc(x+10,y,7,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle=color;ctx.lineWidth=2;
  ctx.beginPath();ctx.arc(x-10,y,7,0,Math.PI*2);ctx.stroke();
  ctx.beginPath();ctx.arc(x+10,y,7,0,Math.PI*2);ctx.stroke();
}

function drawCarLocal(ctx,color){
  const w=44,h=20,r=5;
  ctx.fillStyle=color;
  ctx.beginPath();
  ctx.roundRect(-w/2,-h,w,h,r);
  ctx.fill();
  ctx.fillStyle='rgba(0,0,0,0.3)';
  ctx.beginPath();ctx.arc(-10,0,7,0,Math.PI*2);ctx.fill();
  ctx.beginPath();ctx.arc(10,0,7,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle=color;ctx.lineWidth=2;
  ctx.beginPath();ctx.arc(-10,0,7,0,Math.PI*2);ctx.stroke();
  ctx.beginPath();ctx.arc(10,0,7,0,Math.PI*2);ctx.stroke();
}

function drawArrowHead(ctx,x,y,dir,color){
  ctx.fillStyle=color;
  ctx.beginPath();
  ctx.moveTo(x,y);
  ctx.lineTo(x-10,y-5);
  ctx.lineTo(x-10,y+5);
  ctx.closePath();
  ctx.fill();
}

// Init simulation drawing on load
window.addEventListener('load',()=>{
  drawSim();
  initSlides();
  renderVideos();
  generateExercise();
});
window.addEventListener('resize',drawSim);

/* ===== THEORY TABS ===== */
function showTheoryTab(t){
  document.querySelectorAll('.theory-tab').forEach((el,i)=>{
    const id=['mu','muv'][i];
    el.classList.toggle('active',id===t);
  });
  document.querySelectorAll('.theory-content').forEach(el=>el.classList.remove('active'));
  document.getElementById('theory-'+t).classList.add('active');
}

/* ===== EXERCISES ===== */
let scoreCorrect=0, scoreTotal=0;
let currentAnswer=null;
let answered=false;

const EXERCISES=[
  {
    type:'mu',
    question:(d)=>`Um corpo está na posição S₀ = ${d.s0} m e se move com velocidade constante v = ${d.v} m/s. Qual é sua posição após t = ${d.t} s?`,
    data:()=>({s0:rnd(5,30),v:rnd(2,20),t:rnd(2,10)}),
    answer:(d)=>d.s0+d.v*d.t,
    unit:'m',
    explain:(d,a)=>`S = S₀ + v·t = ${d.s0} + ${d.v}×${d.t} = ${a} m`
  },
  {
    type:'muv',
    question:(d)=>`Um carro parte do repouso (v₀ = 0) com aceleração a = ${d.a} m/s². Qual sua velocidade após t = ${d.t} s?`,
    data:()=>({a:rnd(1,5),t:rnd(2,8)}),
    answer:(d)=>d.a*d.t,
    unit:'m/s',
    explain:(d,a)=>`v = v₀ + a·t = 0 + ${d.a}×${d.t} = ${a} m/s`
  },
  {
    type:'muv',
    question:(d)=>`Um corpo parte com v₀ = ${d.v0} m/s e aceleração a = ${d.a} m/s². Qual a posição após t = ${d.t} s? (S₀ = 0)`,
    data:()=>({v0:rnd(1,10),a:rnd(1,4),t:rnd(2,6)}),
    answer:(d)=>Math.round(d.v0*d.t + 0.5*d.a*d.t*d.t),
    unit:'m',
    explain:(d,a)=>`S = v₀·t + a·t²/2 = ${d.v0}×${d.t} + ${d.a}×${d.t}²/2 = ${a} m`
  },
  {
    type:'mu',
    question:(d)=>`Um trem percorre ${d.s} m em ${d.t} s com velocidade constante. Qual é sua velocidade?`,
    data:()=>({s:rnd(100,500),t:rnd(5,20)}),
    answer:(d)=>Math.round(d.s/d.t),
    unit:'m/s',
    explain:(d,a)=>`v = S/t = ${d.s}/${d.t} ≈ ${a} m/s`
  },
  {
    type:'muv',
    question:(d)=>`Usando Torricelli: v₀ = 0, a = ${d.a} m/s², ΔS = ${d.ds} m. Qual é a velocidade final?`,
    data:()=>({a:rnd(2,6),ds:rnd(10,50)}),
    answer:(d)=>Math.round(Math.sqrt(2*d.a*d.ds)),
    unit:'m/s',
    explain:(d,a)=>`v² = 2·a·ΔS = 2×${d.a}×${d.ds} = ${2*d.a*d.ds} → v = √${2*d.a*d.ds} ≈ ${a} m/s`
  }
];

function rnd(min,max){ return Math.floor(Math.random()*(max-min+1))+min; }

function generateExercise(){
  answered=false;
  const ex=EXERCISES[Math.floor(Math.random()*EXERCISES.length)];
  const d=ex.data();
  const correctAns=ex.answer(d);
  
  // Generate wrong options
  const opts=new Set([correctAns]);
  while(opts.size<4){
    const wrong=correctAns+rnd(-10,10);
    if(wrong!==correctAns&&wrong>0) opts.add(wrong);
  }
  const shuffled=[...opts].sort(()=>Math.random()-0.5);
  currentAnswer={correct:correctAns,explain:ex.explain(d,correctAns),unit:ex.unit};
  
  const container=document.getElementById('exercise-container');
  container.innerHTML=`
    <div class="exercise-card">
      <div style="display:flex;gap:8px;align-items:center;margin-bottom:16px;">
        <span class="tag">${ex.type.toUpperCase()}</span>
        <span style="font-size:12px;color:var(--text2);">Selecione a resposta correta</span>
      </div>
      <div class="exercise-q">${ex.question(d)}</div>
      <div class="exercise-options">
        ${shuffled.map(o=>`<button class="exercise-opt" onclick="checkAnswer(${o},this)">${o} ${ex.unit}</button>`).join('')}
      </div>
      <div class="exercise-feedback" id="exFeedback"></div>
      <div style="margin-top:16px;font-size:13px;color:var(--text2);" id="exExplain" style="display:none"></div>
    </div>`;
}

function checkAnswer(val,btn){
  if(answered) return;
  answered=true;
  scoreTotal++;
  const fb=document.getElementById('exFeedback');
  const exp=document.getElementById('exExplain');
  if(val===currentAnswer.correct){
    scoreCorrect++;
    btn.classList.add('correct');
    fb.textContent='✅ Correto! Muito bem!';
    fb.className='exercise-feedback show correct';
  } else {
    btn.classList.add('wrong');
    fb.textContent=`❌ Errado. A resposta correta é ${currentAnswer.correct} ${currentAnswer.unit}`;
    fb.className='exercise-feedback show wrong';
    // Highlight correct
    document.querySelectorAll('.exercise-opt').forEach(b=>{
      if(parseInt(b.textContent)===currentAnswer.correct) b.classList.add('correct');
    });
  }
  exp.textContent='📐 Resolução: '+currentAnswer.explain;
  exp.style.display='block';
  document.getElementById('score-correct').textContent=scoreCorrect;
  document.getElementById('score-total').textContent=scoreTotal;
}

function resetScore(){ scoreCorrect=0; scoreTotal=0; document.getElementById('score-correct').textContent=0; document.getElementById('score-total').textContent=0; generateExercise(); }

/* ===== SLIDES ===== */
const SLIDES_DATA=[
  {title:'O que é Movimento?',body:'Em Física, um corpo está em movimento quando muda de posição em relação a um referencial ao longo do tempo. O estudo do movimento é chamado de <strong>Cinemática</strong>.',svg:'<svg viewBox="0 0 400 100"><rect x="20" y="45" width="360" height="10" rx="5" fill="#00d4ff" opacity="0.3"/><rect x="60" y="30" width="50" height="22" rx="6" fill="#00d4ff"/><circle cx="72" cy="54" r="8" fill="#0a0e1a" stroke="#00d4ff" stroke-width="2"/><circle cx="98" cy="54" r="8" fill="#0a0e1a" stroke="#00d4ff" stroke-width="2"/><text x="200" y="30" fill="#8fa3bf" font-size="13" text-anchor="middle">Referencial</text><line x1="200" y1="35" x2="200" y2="50" stroke="#8fa3bf" stroke-dasharray="3,2"/></svg>'},
  {title:'Movimento Uniforme (MU)',body:'No MU, a velocidade é <strong>constante</strong>. O corpo percorre espaços iguais em tempos iguais. Não há aceleração (a = 0). Exemplo: carro na estrada com cruise control.',svg:'<svg viewBox="0 0 400 80"><line x1="20" y1="40" x2="380" y2="40" stroke="#00d4ff" stroke-width="2"/><circle cx="80" cy="40" r="6" fill="#00d4ff"/><circle cx="160" cy="40" r="6" fill="#00d4ff"/><circle cx="240" cy="40" r="6" fill="#00d4ff"/><circle cx="320" cy="40" r="6" fill="#00d4ff"/><text x="80" y="68" fill="#8fa3bf" font-size="11" text-anchor="middle">t=0</text><text x="160" y="68" fill="#8fa3bf" font-size="11" text-anchor="middle">t=1s</text><text x="240" y="68" fill="#8fa3bf" font-size="11" text-anchor="middle">t=2s</text><text x="320" y="68" fill="#8fa3bf" font-size="11" text-anchor="middle">t=3s</text><text x="120" y="28" fill="#00d4ff" font-size="10" text-anchor="middle">= 80m</text><text x="200" y="28" fill="#00d4ff" font-size="10" text-anchor="middle">= 80m</text><text x="280" y="28" fill="#00d4ff" font-size="10" text-anchor="middle">= 80m</text></svg>'},
  {title:'Fórmula do MU',body:'A equação principal do MU é: <br><code style="background:var(--bg3);padding:4px 10px;border-radius:4px;color:var(--accent3)">S = S₀ + v · t</code><br><br>Onde S₀ é a posição inicial, v é a velocidade constante e t é o tempo.',svg:'<svg viewBox="0 0 400 100"><rect x="80" y="20" width="240" height="60" rx="8" fill="rgba(0,212,255,0.08)" stroke="#00d4ff" stroke-width="1.5"/><text x="200" y="58" fill="#f59e0b" font-size="22" text-anchor="middle" font-family="Space Mono">S = S₀ + v·t</text></svg>'},
  {title:'Gráficos do MU',body:'<strong>S×t:</strong> Reta inclinada (quanto maior v, mais inclinada)<br><strong>V×t:</strong> Reta horizontal (velocidade constante)<br><strong>A×t:</strong> Reta na origem (a=0)',svg:'<svg viewBox="0 0 400 120"><g transform="translate(20,10)"><line x1="0" y1="90" x2="110" y2="90" stroke="#8fa3bf"/><line x1="0" y1="90" x2="0" y2="0" stroke="#8fa3bf"/><line x1="0" y1="80" x2="100" y2="10" stroke="#00d4ff" stroke-width="2"/><text x="55" y="108" fill="#8fa3bf" font-size="10" text-anchor="middle">S×t</text></g><g transform="translate(150,10)"><line x1="0" y1="90" x2="110" y2="90" stroke="#8fa3bf"/><line x1="0" y1="90" x2="0" y2="0" stroke="#8fa3bf"/><line x1="0" y1="45" x2="100" y2="45" stroke="#00d4ff" stroke-width="2"/><text x="55" y="108" fill="#8fa3bf" font-size="10" text-anchor="middle">V×t</text></g><g transform="translate(280,10)"><line x1="0" y1="90" x2="110" y2="90" stroke="#8fa3bf"/><line x1="0" y1="90" x2="0" y2="0" stroke="#8fa3bf"/><line x1="0" y1="89" x2="100" y2="89" stroke="#00d4ff" stroke-width="2"/><text x="55" y="108" fill="#8fa3bf" font-size="10" text-anchor="middle">A×t</text></g></svg>'},
  {title:'Movimento Uniformemente Variado (MUV)',body:'No MUV, a velocidade varia de forma <strong>uniforme</strong>. Há uma aceleração constante (a ≠ 0). Pode ser acelerado (v aumenta) ou retardado (v diminui).',svg:'<svg viewBox="0 0 400 80"><line x1="20" y1="50" x2="380" y2="65" stroke="#f59e0b" stroke-width="2"/><circle cx="60" cy="52" r="5" fill="#f59e0b"/><circle cx="140" cy="55" r="5" fill="#f59e0b"/><circle cx="240" cy="58" r="5" fill="#f59e0b"/><circle cx="360" cy="63" r="5" fill="#f59e0b"/><text x="60" y="75" fill="#8fa3bf" font-size="10" text-anchor="middle">t=0</text><text x="140" y="75" fill="#8fa3bf" font-size="10" text-anchor="middle">t=1</text><text x="240" y="75" fill="#8fa3bf" font-size="10" text-anchor="middle">t=2</text><text x="360" y="75" fill="#8fa3bf" font-size="10" text-anchor="middle">t=3</text></svg>'},
  {title:'Equações do MUV',body:'<code style="background:var(--bg3);padding:2px 8px;border-radius:4px;color:var(--accent3)">v = v₀ + a·t</code> — velocidade em função do tempo<br><br><code style="background:var(--bg3);padding:2px 8px;border-radius:4px;color:var(--accent3)">S = S₀ + v₀t + at²/2</code> — posição<br><br><code style="background:var(--bg3);padding:2px 8px;border-radius:4px;color:var(--accent3)">v² = v₀² + 2aΔS</code> — Torricelli (sem t)',svg:'<svg viewBox="0 0 400 60"><rect x="20" y="5" width="360" height="50" rx="8" fill="rgba(245,158,11,0.08)" stroke="#f59e0b" stroke-width="1.5"/><text x="200" y="35" fill="#f59e0b" font-size="14" text-anchor="middle" font-family="Space Mono">v² = v₀² + 2·a·ΔS</text></svg>'},
  {title:'Aceleração',body:'A aceleração mede a variação da velocidade por unidade de tempo:<br><code style="background:var(--bg3);padding:4px 10px;border-radius:4px;color:var(--accent3)">a = Δv / Δt = (v - v₀) / t</code><br><br>Unidade: m/s² (metros por segundo ao quadrado)',svg:'<svg viewBox="0 0 400 90"><g transform="translate(20,10)"><line x1="0" y1="70" x2="360" y2="70" stroke="#8fa3bf"/><line x1="0" y1="70" x2="0" y2="0" stroke="#8fa3bf"/><line x1="0" y1="60" x2="340" y2="10" stroke="#f59e0b" stroke-width="2.5"/><text x="180" y="85" fill="#8fa3bf" font-size="11" text-anchor="middle">V × t — inclinação = aceleração</text><text x="320" y="8" fill="#f59e0b" font-size="11">a = inclinação</text></g></svg>'},
  {title:'Queda Livre — MUV Natural',body:'A queda livre é um exemplo clássico de MUV. A gravidade g ≈ 9,8 m/s² é a aceleração. Um objeto em queda parte do repouso e acelera continuamente.',svg:'<svg viewBox="0 0 400 120"><line x1="200" y1="10" x2="200" y2="110" stroke="#8fa3bf" stroke-width="1.5" stroke-dasharray="4,3"/><circle cx="200" cy="20" r="8" fill="#f59e0b"/><circle cx="200" cy="45" r="10" fill="#f59e0b" opacity="0.75"/><circle cx="200" cy="75" r="12" fill="#f59e0b" opacity="0.5"/><circle cx="200" cy="108" r="14" fill="#f59e0b" opacity="0.3"/><text x="225" y="23" fill="#8fa3bf" font-size="11">t=0, v=0</text><text x="225" y="48" fill="#8fa3bf" font-size="11">t=1s</text><text x="225" y="78" fill="#8fa3bf" font-size="11">t=2s</text><text x="225" y="111" fill="#8fa3bf" font-size="11">t=3s</text></svg>'},
  {title:'MU vs MUV — Comparação',body:'<strong>MU:</strong> a=0, v=cte, gráfico S×t é reta<br><strong>MUV:</strong> a=cte≠0, v varia, gráfico S×t é parábola<br><br>Na simulação: rampa reta → MU | rampa inclinada → MUV',svg:'<svg viewBox="0 0 400 110"><g transform="translate(10,10)"><text x="90" y="0" fill="#00d4ff" font-size="11" text-anchor="middle">MU — S×t</text><line x1="0" y1="90" x2="180" y2="90" stroke="#8fa3bf"/><line x1="0" y1="90" x2="0" y2="0" stroke="#8fa3bf"/><line x1="0" y1="80" x2="160" y2="20" stroke="#00d4ff" stroke-width="2.5"/></g><g transform="translate(210,10)"><text x="90" y="0" fill="#f59e0b" font-size="11" text-anchor="middle">MUV — S×t</text><line x1="0" y1="90" x2="180" y2="90" stroke="#8fa3bf"/><line x1="0" y1="90" x2="0" y2="0" stroke="#8fa3bf"/><path d="M 0 85 Q 80 70 160 10" stroke="#f59e0b" stroke-width="2.5" fill="none"/></g></svg>'},
  {title:'Exercício Resolvido — MU',body:'<strong>Problema:</strong> v = 20 m/s, t = 5 s, S₀ = 10 m. Achar S.<br><br><strong>Solução:</strong><br>S = S₀ + v·t<br>S = 10 + 20×5<br>S = 10 + 100 = <span style="color:var(--accent)">110 m</span>',svg:'<svg viewBox="0 0 400 70"><rect x="80" y="10" width="240" height="50" rx="8" fill="rgba(0,212,255,0.07)" stroke="#00d4ff" stroke-width="1"/><text x="200" y="42" fill="#00d4ff" font-size="18" text-anchor="middle" font-family="Space Mono">S = 110 m ✓</text></svg>'},
  {title:'Exercício Resolvido — MUV',body:'<strong>Problema:</strong> v₀=0, a=4 m/s², t=6s. Achar v e S.<br><br><strong>Solução:</strong><br>v = 0 + 4×6 = <span style="color:var(--accent3)">24 m/s</span><br>S = 0 + 0×6 + 4×36/2 = <span style="color:var(--accent3)">72 m</span>',svg:'<svg viewBox="0 0 400 70"><rect x="60" y="10" width="280" height="50" rx="8" fill="rgba(245,158,11,0.07)" stroke="#f59e0b" stroke-width="1"/><text x="200" y="42" fill="#f59e0b" font-size="15" text-anchor="middle" font-family="Space Mono">v=24m/s | S=72m ✓</text></svg>'},
  {title:'Dicas de Prova',body:'✅ Sempre identifique v₀, a, t, S₀ antes de resolver<br>✅ Se não tem tempo (t), use Torricelli<br>✅ Atenção ao sinal da aceleração (+ acelerado, − retardado)<br>✅ Verifique as unidades (m, m/s, m/s²)',svg:'<svg viewBox="0 0 400 80"><rect x="20" y="10" width="360" height="60" rx="8" fill="rgba(16,185,129,0.08)" stroke="#10b981" stroke-width="1.5"/><text x="200" y="45" fill="#10b981" font-size="20" text-anchor="middle">📐 Leia, identifique, calcule!</text></svg>'}
];

let currentSlide=0;

function initSlides(){
  const wrapper=document.getElementById('slidesWrapper');
  const dots=document.getElementById('slideDots');
  if(!wrapper||!dots) return;
  wrapper.innerHTML=SLIDES_DATA.map((s,i)=>`
    <div class="slide ${i===0?'active':''}" id="slide-${i}">
      <div class="slide-num">Slide ${i+1} / ${SLIDES_DATA.length}</div>
      <div class="slide-title">${s.title}</div>
      <div class="slide-body" style="margin-bottom:20px;">${s.body}</div>
      <div class="theory-diagram" style="padding:10px;">${s.svg}</div>
    </div>`).join('');
  dots.innerHTML=SLIDES_DATA.map((_,i)=>`<div class="slide-dot ${i===0?'active':''}" onclick="goSlide(${i})"></div>`).join('');
  updateSlideProgress();
}

function goSlide(n){
  document.querySelectorAll('.slide').forEach(s=>s.classList.remove('active'));
  document.querySelectorAll('.slide-dot').forEach((d,i)=>d.classList.toggle('active',i===n));
  document.getElementById('slide-'+n).classList.add('active');
  currentSlide=n;
  updateSlideProgress();
}

function nextSlide(){ if(currentSlide<SLIDES_DATA.length-1) goSlide(currentSlide+1); else showToast('Chegou ao último slide!','info'); }
function prevSlide(){ if(currentSlide>0) goSlide(currentSlide-1); }

function updateSlideProgress(){
  const pct=((currentSlide+1)/SLIDES_DATA.length*100).toFixed(1);
  const fill=document.getElementById('slideProgressFill');
  if(fill) fill.style.width=pct+'%';
}

/* ===== VIDEOS ===== */
function renderVideos(){
  const c=document.getElementById('videos-container');
  if(!c) return;
  const visible=DB.videos.filter(v=>v.active);
  if(visible.length===0){ c.innerHTML='<p style="color:var(--text2);">Nenhum vídeo disponível no momento.</p>'; return; }
  c.innerHTML=visible.map(v=>`
    <div class="video-card">
      <iframe class="video-embed" src="${v.url}" allowfullscreen></iframe>
      <div class="video-info">
        <div class="video-title">${v.title}</div>
        <div class="video-desc">${v.desc}</div>
      </div>
    </div>`).join('');
}

/* ===== CHAT ===== */
const BAD_WORDS=DB.badWords;
const ROBOT_MESSAGES=[
  '🤖 Robô FísicaLab: Atenção! Palavras inadequadas não são permitidas. Os administradores estão monitorando o chat!',
  '🤖 Robô: Lembre-se, este é um ambiente educacional. Mantenha o respeito!',
  '🤖 Robô: Os admins estão de olho! Vamos manter o chat saudável 📚',
  '🤖 Robô: Mensagem bloqueada por conteúdo inadequado. Próxima infração pode resultar em silenciamento.'
];

function censorText(text){
  let censored=text;
  let found=false;
  BAD_WORDS.forEach(w=>{
    const re=new RegExp(w,'gi');
    if(re.test(censored)){ censored=censored.replace(re,'*'.repeat(w.length)); found=true; }
  });
  return{censored,found,original:text};
}

function initChat(){
  const publicInputRow=document.getElementById('publicInputRow');
  const chatLoginPrompt=document.getElementById('chat-login-prompt');
  if(!currentUser){
    if(publicInputRow) publicInputRow.style.display='none';
    if(chatLoginPrompt) chatLoginPrompt.style.display='block';
  } else {
    if(publicInputRow) publicInputRow.style.display='flex';
    if(chatLoginPrompt) chatLoginPrompt.style.display='none';
  }
  renderMessages('public','publicMessages');
  renderMessages('staff','staffMessages');
  renderMessages('admin','adminChatMessages');
  // Random robot message
  if(Math.random()<0.3) showRobotMsg(ROBOT_MESSAGES[Math.floor(Math.random()*ROBOT_MESSAGES.length)]);
}

function showChatRoom(room){
  document.querySelectorAll('#chatTabs .theory-tab').forEach(t=>t.classList.remove('active'));
  ['chat-public','chat-staff','chat-admin'].forEach(id=>{
    const el=document.getElementById(id);
    if(el) el.style.display='none';
  });
  const el=document.getElementById('chat-'+room);
  if(el) el.style.display='block';
  const tabs=document.querySelectorAll('#chatTabs .theory-tab');
  const map={public:0,staff:1,admin:2};
  if(tabs[map[room]]) tabs[map[room]].classList.add('active');
}

function handleChatKey(e,room){
  if(e.key==='Enter'&&!e.shiftKey){ e.preventDefault();
    if(room==='public') sendPublicMsg();
    else if(room==='staff') sendStaffMsg();
    else if(room==='adminChat') sendAdminChatMsg();
  }
}

function sendPublicMsg(){
  if(!currentUser){ showToast('Faça login para enviar mensagens','warn'); return; }
  const inp=document.getElementById('publicInput');
  const text=inp.value.trim();
  if(!text) return;
  if(isMuted(currentUser)){ showToast('Você está silenciado!','error'); return; }
  const{censored,found,original}=censorText(text);
  const msg={id:Date.now(),user:currentUser.username,role:currentUser.role,text:censored,original,censored:found,time:new Date().toLocaleTimeString()};
  DB.messages.public.push(msg);
  DB.chatMonitorLog.push({...msg,room:'public'});
  logActivity(`Chat: "${text.substring(0,30)}..."`);
  inp.value='';
  renderMessages('public','publicMessages');
  if(found){
    showToast('Mensagem censurada!','warn');
    showRobotMsg(ROBOT_MESSAGES[Math.floor(Math.random()*ROBOT_MESSAGES.length)]);
    // Notify admins
    DB.users.filter(u=>isAdmin(u)).forEach(()=>{});
    addLog(`⚠ Palavra censura detectada de ${currentUser.username}: "${original}"`);
  }
  // Random robot appearance
  if(Math.random()<0.15) setTimeout(()=>showRobotMsg(ROBOT_MESSAGES[Math.floor(Math.random()*ROBOT_MESSAGES.length)]),2000);
}

function sendStaffMsg(){
  if(!currentUser||roleLevel(currentUser.role)<roleLevel('teacher')){ showToast('Acesso negado','error'); return; }
  const inp=document.getElementById('staffInput');
  const text=inp.value.trim();
  if(!text) return;
  DB.messages.staff.push({id:Date.now(),user:currentUser.username,role:currentUser.role,text,time:new Date().toLocaleTimeString()});
  inp.value='';
  renderMessages('staff','staffMessages');
}

function sendAdminChatMsg(){
  if(!currentUser||!isAdmin(currentUser)){ showToast('Acesso negado','error'); return; }
  const inp=document.getElementById('adminChatInput');
  const text=inp.value.trim();
  if(!text) return;
  DB.messages.admin.push({id:Date.now(),user:currentUser.username,role:currentUser.role,text,time:new Date().toLocaleTimeString()});
  inp.value='';
  renderMessages('admin','adminChatMessages');
}

function renderMessages(room,containerId){
  const container=document.getElementById(containerId);
  if(!container) return;
  const msgs=DB.messages[room];
  container.innerHTML=msgs.map(m=>{
    const isOwn=currentUser&&m.user===currentUser.username;
    const canDel=currentUser&&(isAdmin(currentUser)||isOwn);
    return`<div class="chat-msg ${isOwn?'own':''}" id="msg-${m.id}">
      <div class="msg-avatar">${m.user[0].toUpperCase()}</div>
      <div>
        <div class="msg-meta">${roleBadge(m.role)} <strong>${m.user}</strong> <span>${m.time}</span> ${m.censored?'<span style="color:var(--warn);font-size:10px;">⚠ censurado</span>':''} ${canDel?`<button class="delete-msg-btn" onclick="deleteMsg('${room}',${m.id})">🗑</button>`:''}
        </div>
        <div class="msg-bubble">${m.text}</div>
      </div>
    </div>`;
  }).join('');
  container.scrollTop=container.scrollHeight;
}

function deleteMsg(room,id){
  if(!currentUser) return;
  const msg=DB.messages[room].find(m=>m.id===id);
  if(!msg) return;
  const canDel=isAdmin(currentUser)||(msg.user===currentUser.username);
  if(!canDel){ showToast('Sem permissão','error'); return; }
  DB.messages[room]=DB.messages[room].filter(m=>m.id!==id);
  renderMessages(room, room==='public'?'publicMessages':room==='staff'?'staffMessages':'adminChatMessages');
  showToast('Mensagem apagada','success');
}

function showRobotMsg(text){
  const el=document.getElementById('robot-warning');
  const textEl=document.getElementById('robot-text');
  if(!el||!textEl) return;
  textEl.textContent=text;
  el.style.display='flex';
  setTimeout(()=>el.style.display='none',6000);
}

function isMuted(user){
  if(!user.muted) return false;
  if(user.muteUntil&&new Date()>new Date(user.muteUntil)){ user.muted=false; user.muteUntil=null; return false; }
  return true;
}

/* ===== FEEDBACK ===== */
let currentRating=5;
function setRating(n){
  currentRating=n;
  const stars=document.getElementById('star-rating');
  if(stars){
    const arr=['⭐','⭐','⭐','⭐','⭐'];
    stars.innerHTML=arr.map((s,i)=>`<span onclick="setRating(${i+1})" style="opacity:${i<n?1:0.3}">${s}</span>`).join('');
  }
}

function submitFeedback(){
  if(!currentUser){ showToast('Faça login para enviar feedback','warn'); return; }
  const msg=document.getElementById('feedbackMsg').value.trim();
  const subject=document.getElementById('feedbackSubject').value;
  if(!msg){ showToast('Escreva seu feedback','error'); return; }
  DB.feedbacks.unshift({id:Date.now(),user:currentUser.username,role:currentUser.role,subject,msg,rating:currentRating,time:new Date().toLocaleString()});
  document.getElementById('feedbackMsg').value='';
  showToast('Feedback enviado! Obrigado!','success');
  renderFeedbacks();
  logActivity(`Feedback enviado: ${subject}`);
}

function renderFeedbacks(){
  const list=document.getElementById('feedbackList');
  if(!list) return;
  const visible=DB.feedbacks.slice(0,10);
  list.innerHTML=visible.length?visible.map(f=>`
    <div class="feedback-item">
      <div class="feedback-meta">${roleBadge(f.role)} <strong>${f.user}</strong> · ${f.subject} · ${f.time}</div>
      <div class="stars">${'⭐'.repeat(f.rating)}${'☆'.repeat(5-f.rating)}</div>
      <div class="feedback-text">${f.msg}</div>
    </div>`).join(''):`<p style="color:var(--text2);">Ainda sem feedbacks. Seja o primeiro!</p>`;
}

/* ===== LOGS & ACTIVITY ===== */
function addLog(msg){
  DB.logs.unshift({msg,time:new Date().toLocaleString(),user:currentUser?.username||'Sistema'});
  if(DB.logs.length>200) DB.logs.pop();
}

function logActivity(page){
  if(!currentUser) return;
  DB.activity.unshift({user:currentUser.username,role:currentUser.role,action:`Acessou: ${page}`,time:new Date().toLocaleString(),id:Date.now()});
  if(DB.activity.length>500) DB.activity.pop();
}

/* ===== ADMIN PANEL ===== */
function adminSection(s){
  document.querySelectorAll('.admin-section').forEach(el=>el.classList.remove('active'));
  document.querySelectorAll('.admin-nav-item').forEach(el=>el.classList.remove('active'));
  const target=document.getElementById('admin-'+s);
  if(target) target.classList.add('active');
  event.currentTarget.classList.add('active');
  renderAdminSection(s);
}

function renderAdminPanel(){
  renderAdminSection('users');
  // Show/hide owner-only options
  const videosBtn=document.getElementById('adminVideosBtn');
  if(videosBtn) videosBtn.style.display=isOwnerUp(currentUser)||isFounder(currentUser)?'':'none';
}

function renderAdminSection(s){
  if(s==='users') renderUserList();
  if(s==='chat-monitor') renderChatMonitor();
  if(s==='activity') renderActivityList();
  if(s==='logs') renderLogList();
  if(s==='feedback-admin') renderAdminFeedbacks();
  if(s==='videos-admin') renderVideosAdmin();
  if(s==='mutes') renderMutesList();
}

function renderUserList(){
  const list=document.getElementById('userList');
  if(!list) return;
  const canGrantOwner=isFounder(currentUser);
  list.innerHTML=DB.users.map(u=>`
    <div class="user-row">
      <div class="avatar">${u.username[0].toUpperCase()}</div>
      <div class="user-row-name">
        ${u.username} ${roleBadge(u.role)}
        ${u.muted?`<span style="color:var(--warn);font-size:11px;">🔇 Silenciado${u.muteUntil?' até '+new Date(u.muteUntil).toLocaleTimeString():''}</span>`:''}
        ${!u.active?'<span style="color:var(--danger);font-size:11px;">❌ Conta excluída</span>':''}
      </div>
      <div class="user-row-actions">
        ${u.username!==currentUser.username?`
          <button class="btn btn-warn" style="font-size:11px;padding:4px 8px;" onclick="muteUser('${u.username}',5)">🔇 5min</button>
          <button class="btn btn-warn" style="font-size:11px;padding:4px 8px;" onclick="muteUser('${u.username}',60)">🔇 1h</button>
          ${u.muted?`<button class="btn btn-success" style="font-size:11px;padding:4px 8px;" onclick="unmuteUser('${u.username}')">🔊 Desmutar</button>`:''}
          <select style="background:var(--bg3);border:1px solid var(--border);border-radius:6px;padding:4px;color:var(--text);font-size:11px;" onchange="grantRole('${u.username}',this.value)">
            <option value="">Cargo...</option>
            ${canGrantOwner?'<option value="owner">Dono</option>':''}
            <option value="manager">Gerente</option>
            <option value="aux">Auxiliar</option>
            <option value="director">Diretor(a)</option>
            <option value="teacher">Professor(a)</option>
            <option value="user">Usuário</option>
          </select>
          ${isFounder(currentUser)?`
            <button class="btn btn-secondary" style="font-size:11px;padding:4px 8px;" onclick="viewPassword('${u.username}')">👁 Senha</button>
            <button class="btn btn-danger" style="font-size:11px;padding:4px 8px;" onclick="deleteAccount('${u.username}')">🗑 Excluir</button>
          `:''}
        `:'<span style="font-size:12px;color:var(--text2);">(você)</span>'}
      </div>
    </div>`).join('');
}

function muteUser(username,minutes){
  const u=DB.users.find(x=>x.username===username);
  if(!u) return;
  u.muted=true;
  u.muteUntil=new Date(Date.now()+minutes*60000).toISOString();
  DB.mutes.push({user:username,by:currentUser.username,minutes,time:new Date().toLocaleString()});
  addLog(`Mute: ${username} por ${minutes}min por ${currentUser.username}`);
  showToast(`${username} silenciado por ${minutes} minutos`,'warn');
  renderUserList();
  renderMutesList();
}

function unmuteUser(username){
  const u=DB.users.find(x=>x.username===username);
  if(!u) return;
  u.muted=false; u.muteUntil=null;
  addLog(`Unmute: ${username} por ${currentUser.username}`);
  showToast(`${username} desmutado`,'success');
  renderUserList();
}

function grantRole(username,role){
  if(!role) return;
  if(!isAdmin(currentUser)){ showToast('Sem permissão','error'); return; }
  if((role==='owner')&&!isFounder(currentUser)){ showToast('Apenas o Fundador pode dar cargo de Dono','error'); return; }
  const u=DB.users.find(x=>x.username===username);
  if(!u) return;
  const old=u.role;
  u.role=role;
  addLog(`Cargo: ${username} de "${old}" para "${role}" por ${currentUser.username}`);
  showToast(`${username} agora é ${role}`,'success');
  renderUserList();
}

function viewPassword(username){
  if(!isFounder(currentUser)){ showToast('Apenas o Fundador Scripter pode ver senhas','error'); return; }
  const u=DB.users.find(x=>x.username===username);
  if(!u) return;
  showToast(`Senha de ${username}: ${u.password}`,'info');
}

function deleteAccount(username){
  if(!isFounder(currentUser)){ showToast('Apenas o Fundador Scripter pode excluir contas','error'); return; }
  if(!confirm(`Excluir conta de ${username}?`)) return;
  const u=DB.users.find(x=>x.username===username);
  if(!u) return;
  u.active=false;
  addLog(`Conta excluída: ${username} por ${currentUser.username}`);
  showToast(`Conta de ${username} excluída`,'success');
  renderUserList();
}

function renderChatMonitor(){
  const list=document.getElementById('chatMonitorList');
  if(!list) return;
  const allMsgs=[...DB.messages.public,...DB.chatMonitorLog].sort((a,b)=>b.id-a.id);
  if(allMsgs.length===0){ list.innerHTML='<p style="color:var(--text2);">Nenhuma mensagem ainda.</p>'; return; }
  list.innerHTML=allMsgs.slice(0,50).map(m=>`
    <div class="activity-entry" style="${m.censored?'border-left:3px solid var(--warn);':''}">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
        <span>${roleBadge(m.role)} <strong>${m.user}</strong></span>
        <span class="log-time">${m.time}</span>
      </div>
      <div style="color:var(--text);">${m.text}</div>
      ${m.censored?`<div style="color:var(--warn);font-size:12px;">⚠ Original: "${m.original}"</div>`:''}
    </div>`).join('');
}

function renderActivityList(){
  const list=document.getElementById('activityList');
  if(!list) return;
  if(DB.activity.length===0){ list.innerHTML='<p style="color:var(--text2);">Sem atividades registradas.</p>'; return; }
  list.innerHTML=DB.activity.map(a=>`
    <div class="activity-entry" style="display:flex;align-items:center;gap:10px;">
      <input type="checkbox" class="activity-check" data-id="${a.id}" style="width:16px;height:16px;">
      <div style="flex:1;">
        ${roleBadge(a.role)} <strong>${a.user}</strong> — ${a.action}
      </div>
      <span class="log-time">${a.time}</span>
    </div>`).join('');
}

function clearAllActivity(){
  if(!isFounder(currentUser)){ showToast('Apenas o Fundador Scripter','error'); return; }
  if(!confirm('Apagar todas as atividades?')) return;
  DB.activity=[];
  renderActivityList();
  showToast('Atividades apagadas','success');
}

function clearSelectActivity(){
  if(!isFounder(currentUser)){ showToast('Apenas o Fundador Scripter','error'); return; }
  const checked=[...document.querySelectorAll('.activity-check:checked')].map(c=>parseInt(c.dataset.id));
  if(checked.length===0){ showToast('Selecione pelo menos uma atividade','warn'); return; }
  DB.activity=DB.activity.filter(a=>!checked.includes(a.id));
  renderActivityList();
  showToast(`${checked.length} atividade(s) apagada(s)`,'success');
}

function renderLogList(){
  const list=document.getElementById('logList');
  if(!list) return;
  list.innerHTML=DB.logs.length?DB.logs.slice(0,60).map(l=>`
    <div class="log-entry">
      <span>${l.user?`<strong>[${l.user}]</strong> `:''} ${l.msg}</span>
      <span class="log-time">${l.time}</span>
    </div>`).join(''):'<p style="color:var(--text2);">Nenhum log ainda.</p>';
}

function renderAdminFeedbacks(){
  const list=document.getElementById('adminFeedbackList');
  if(!list) return;
  list.innerHTML=DB.feedbacks.length?DB.feedbacks.map(f=>`
    <div class="feedback-item" style="position:relative;">
      <button onclick="deleteFeedback(${f.id})" style="position:absolute;top:10px;right:10px;background:none;border:none;color:var(--danger);cursor:pointer;font-size:16px;">🗑</button>
      <div class="feedback-meta">${roleBadge(f.role)} <strong>${f.user}</strong> · ${f.subject} · ${f.time}</div>
      <div class="stars">${'⭐'.repeat(f.rating)}</div>
      <div class="feedback-text">${f.msg}</div>
    </div>`).join(''):'<p style="color:var(--text2);">Nenhum feedback.</p>';
}

function deleteFeedback(id){
  if(!isAdmin(currentUser)){ showToast('Sem permissão','error'); return; }
  DB.feedbacks=DB.feedbacks.filter(f=>f.id!==id);
  renderAdminFeedbacks();
  showToast('Feedback removido','success');
}

function renderVideosAdmin(){
  const list=document.getElementById('videosAdminList');
  if(!list) return;
  const canEdit=isOwnerUp(currentUser)||isFounder(currentUser);
  if(!canEdit){ list.innerHTML='<p style="color:var(--text2);">Apenas Dono ou superior pode gerenciar vídeos.</p>'; return; }
  list.innerHTML=DB.videos.map(v=>`
    <div class="video-entry">
      <div style="flex:1;">
        <strong>${v.title}</strong>
        <div style="font-size:12px;color:var(--text2);margin-top:2px;">${v.desc}</div>
        <div style="font-size:11px;color:var(--text2);margin-top:2px;word-break:break-all;">${v.url}</div>
      </div>
      <div class="video-controls">
        <button class="btn ${v.active?'btn-success':'btn-secondary'}" style="font-size:12px;padding:5px 10px;" onclick="toggleVideo(${v.id})">${v.active?'✅ Ativo':'❌ Inativo'}</button>
        <button class="btn btn-danger" style="font-size:12px;padding:5px 10px;" onclick="deleteVideo(${v.id})">🗑</button>
        <button class="btn btn-secondary" style="font-size:12px;padding:5px 10px;" onclick="editVideoUrl(${v.id})">✏️ URL</button>
      </div>
    </div>`).join('');
}

function toggleVideo(id){
  const v=DB.videos.find(x=>x.id===id);
  if(!v) return;
  v.active=!v.active;
  addLog(`Vídeo "${v.title}" ${v.active?'ativado':'desativado'} por ${currentUser.username}`);
  renderVideosAdmin();
  showToast(`Vídeo ${v.active?'ativado':'desativado'}`,'success');
}

function deleteVideo(id){
  if(!confirm('Excluir vídeo?')) return;
  DB.videos=DB.videos.filter(v=>v.id!==id);
  renderVideosAdmin();
  showToast('Vídeo excluído','success');
}

function editVideoUrl(id){
  const v=DB.videos.find(x=>x.id===id);
  if(!v) return;
  const newUrl=prompt('Nova URL do vídeo (embed):',v.url);
  if(newUrl){ v.url=newUrl; renderVideosAdmin(); showToast('URL atualizada','success'); }
}

function addVideo(){
  if(!isOwnerUp(currentUser)&&!isFounder(currentUser)){ showToast('Sem permissão','error'); return; }
  const title=document.getElementById('newVideoTitle').value.trim();
  const url=document.getElementById('newVideoUrl').value.trim();
  const desc=document.getElementById('newVideoDesc').value.trim();
  if(!title||!url){ showToast('Preencha título e URL','error'); return; }
  DB.videos.push({id:Date.now(),title,url,desc,active:true});
  document.getElementById('newVideoTitle').value='';
  document.getElementById('newVideoUrl').value='';
  document.getElementById('newVideoDesc').value='';
  renderVideosAdmin();
  showToast('Vídeo adicionado!','success');
}

function renderMutesList(){
  const list=document.getElementById('mutesList');
  if(!list) return;
  const active=DB.users.filter(u=>u.muted);
  list.innerHTML=active.length?active.map(u=>`
    <div class="user-row">
      <div class="avatar">${u.username[0].toUpperCase()}</div>
      <div class="user-row-name">${u.username} ${roleBadge(u.role)} <span style="color:var(--warn);font-size:12px;">🔇 até ${u.muteUntil?new Date(u.muteUntil).toLocaleTimeString():'permanente'}</span></div>
      <button class="btn btn-success" style="font-size:12px;padding:5px 10px;" onclick="unmuteUser('${u.username}')">🔊 Desmutar</button>
    </div>`).join(''):'<p style="color:var(--text2);">Nenhum usuário silenciado.</p>';
}

/* ===== TOAST ===== */
function showToast(msg,type='info'){
  const c=document.getElementById('toastContainer');
  const t=document.createElement('div');
  t.className=`toast toast-${type}`;
  t.innerHTML=msg;
  c.appendChild(t);
  setTimeout(()=>t.remove(),4000);
}

/* ===== INIT ===== */
updateNavUser();
// Robot auto-appear in chat
setInterval(()=>{
  if(document.getElementById('chat-page')?.classList.contains('active')&&Math.random()<0.1){
    showRobotMsg(ROBOT_MESSAGES[Math.floor(Math.random()*ROBOT_MESSAGES.length)]);
  }
},30000);

// Add initial robot welcome to public messages
DB.messages.public.push({
  id:1,user:'🤖 Robô',role:'user',
  text:'Bem-vindo ao chat do FísicaLab! Mantenha o respeito. Palavras inadequadas são bloqueadas e os admins estão monitorando!',
  time:'Início',censored:false,original:''
});

console.log('%c⚡ FísicaLab carregado!','color:#00d4ff;font-size:16px;font-weight:bold;');
console.log('%cFundador Scripter: luis | Senha: 19112223','color:#f59e0b;font-size:12px;');
