const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const scoreLabel = document.getElementById("score");
const startScreen = document.getElementById("start-screen");
const endScreen = document.getElementById("end-screen");
const startButton = document.getElementById("start-button");
const replayButton = document.getElementById("replay-button");
const music = document.getElementById("background-music");
const musicButton = document.getElementById("music-button");
let musicEnabled = false;

async function setMusicEnabled(enabled) {
  musicEnabled = enabled;
  musicButton.textContent = enabled ? "♫ MUSIC ON" : "♫ MUSIC OFF";
  musicButton.setAttribute("aria-pressed", String(enabled));
  if (enabled) {
    try { await music.play(); }
    catch (error) {
      musicEnabled = false;
      musicButton.textContent = "♫ MUSIC OFF";
      musicButton.setAttribute("aria-pressed", "false");
      alert("Please add your soundtrack as assets/winx-theme.mp3, then try again.");
    }
  } else {
    music.pause();
  }
}
musicButton.addEventListener("click", () => setMusicEnabled(!musicEnabled));


const W = canvas.width, H = canvas.height;
const groundY = 435;
let state = "ready";
let score = 0;
let frame = 0;
let speed = 5;
let obstacles = [];
let stars = [];
let particles = [];
let clouds = [{x:120,y:95},{x:440,y:145},{x:780,y:85}];
let endingTimer = 0;

const bloom = { x:145, y:groundY-92, w:62, h:92, vy:0, jumping:false, runFrame:0 };
const pixel = (x,y,w,h,color) => { ctx.fillStyle=color; ctx.fillRect(Math.round(x),Math.round(y),w,h); };

function drawBackground() {
  const sky = ctx.createLinearGradient(0,0,0,H);
  sky.addColorStop(0,"#83d9ff"); sky.addColorStop(1,"#f7c9ec");
  ctx.fillStyle=sky; ctx.fillRect(0,0,W,H);
  // distant candy-colored hills
  pixel(0,350,W,90,"#a8dfbb");
  ctx.fillStyle="#8fcfae";
  ctx.beginPath(); ctx.moveTo(0,370); ctx.quadraticCurveTo(180,250,360,370);
  ctx.quadraticCurveTo(570,260,760,365); ctx.quadraticCurveTo(870,300,960,360);
  ctx.lineTo(960,460); ctx.lineTo(0,460); ctx.fill();
  // clouds
  clouds.forEach(c => {
    pixel(c.x,c.y,58,17,"#fff"); pixel(c.x+12,c.y-12,34,17,"#fff");
    pixel(c.x+24,c.y-20,22,12,"#fff");
    if(state==="playing") c.x -= 0.45;
    if(c.x < -90) c.x = W+40;
  });
  // tiny background sparkles
  for(let i=0;i<12;i++){
    const x=(i*97+frame*.35)%W, y=45+(i*53)%235;
    pixel(x,y,4,4,"#fff6b8");
  }
  pixel(0,groundY,W,H-groundY,"#8e65b9");
  pixel(0,groundY,W,9,"#b6f0be");
  for(let x=0;x<W;x+=48) pixel(x,groundY+23,24,5,"#a981cf");
}

function drawBloom() {
  const x=bloom.x, y=bloom.y;
  // blue fairy wings, fluttering a little
  const flutter = Math.sin(frame*.22)*3;
  pixel(x-18,y+25,18,27,"#a8e9ff"); pixel(x-23,y+15+flutter,13,18,"#e9fbff");
  pixel(x+59,y+25,18,27,"#a8e9ff"); pixel(x+68,y+15-flutter,13,18,"#e9fbff");
  // long orange-red hair
  pixel(x+13,y+2,38,27,"#f05b35"); pixel(x+8,y+15,12,48,"#d94735");
  pixel(x+43,y+18,12,56,"#d94735"); pixel(x+47,y+55,12,22,"#f05b35");
  // face
  pixel(x+19,y+13,28,27,"#ffd4b5"); pixel(x+15,y+17,5,17,"#ffd4b5");
  pixel(x+41,y+20,4,4,"#5a3155"); pixel(x+25,y+20,4,4,"#5a3155");
  pixel(x+31,y+30,7,3,"#ed8292");
  // blue outfit
  pixel(x+17,y+41,34,28,"#328bdc"); pixel(x+11,y+47,10,20,"#246cbd");
  pixel(x+47,y+47,10,20,"#246cbd"); pixel(x+19,y+67,13,18,"#f7a4c9");
  pixel(x+38,y+67,13,18,"#f7a4c9");
  // boots / legs
  const step = state==="playing" && !bloom.jumping ? Math.sin(frame*.55)*5 : 0;
  pixel(x+20,y+80,10,12+step,"#7442a7"); pixel(x+40,y+80,10,12-step,"#7442a7");
  pixel(x+15,y+89+step,17,5,"#ffd66e"); pixel(x+38,y+89-step,17,5,"#ffd66e");
  // headband and tiny crown-like sparkle
  pixel(x+16,y+11,31,4,"#ffcf65"); pixel(x+28,y-3,7,7,"#fff18a");
}

function drawObstacle(o) {
  // glowing purple crystal
  pixel(o.x+10,o.y,20,12,"#f2a6ff");
  pixel(o.x+4,o.y+12,32,29,"#a45ad6");
  pixel(o.x+10,o.y+18,8,18,"#e9b8ff");
  pixel(o.x+4,o.y+41,32,8,"#7542ad");
  pixel(o.x+14,o.y+7,5,5,"#fff");
}

function drawStar(s) {
  const pulse = Math.sin(frame*.15+s.x)*2;
  ctx.fillStyle="#ffe66d";
  ctx.beginPath();
  const cx=s.x+12, cy=s.y+12, r=12+pulse;
  for(let i=0;i<10;i++){
    const a=-Math.PI/2+i*Math.PI/5, rr=i%2===0?r:r*.45;
    const px=cx+Math.cos(a)*rr, py=cy+Math.sin(a)*rr;
    if(i===0) ctx.moveTo(px,py); else ctx.lineTo(px,py);
  }
  ctx.closePath(); ctx.fill();
  pixel(cx-2,cy-6,4,4,"#fff8c9");
}

function jump() {
  if(state==="playing" && !bloom.jumping) {
    bloom.vy=-15.5; bloom.jumping=true;
  }
}
function spawnThings() {
  if(frame%105===0) obstacles.push({x:W+20,y:groundY-48,w:40,h:48});
  if(frame%145===35) stars.push({x:W+20,y:groundY-130-Math.random()*55,w:24,h:24});
}
function addBurst(x,y,color="#ffe78a") {
  for(let i=0;i<4;i++) particles.push({x,y,vx:(Math.random()-.5)*5,vy:(Math.random()-.8)*5,life:35,color});
}
function overlaps(a,b) {
  return a.x+13 < b.x+b.w && a.x+a.w-10 > b.x &&
         a.y+10 < b.y+b.h && a.y+a.h > b.y;
}

function startGame() {
  if (musicEnabled) music.play().catch(() => {});
  state="playing"; score=0; frame=0; speed=5; obstacles=[]; stars=[]; particles=[];
  bloom.y=groundY-bloom.h; bloom.vy=0; bloom.jumping=false;
  scoreLabel.textContent=score;
  startScreen.classList.add("hidden"); endScreen.classList.add("hidden");
}
function finishGame() {
  state="ending"; endingTimer=0; obstacles=[]; stars=[];
  addBurst(W/2,220,"#fff0a6");
}

function drawEnding() {
  // magical twilight backdrop
  const g=ctx.createLinearGradient(0,0,0,H);
  g.addColorStop(0,"#34266e"); g.addColorStop(.65,"#9b5cae"); g.addColorStop(1,"#f59bc5");
  ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
  for(let i=0;i<45;i++){
    const x=(i*137+Math.sin(frame*.03+i)*12)%W;
    const y=(i*71+frame*.45)%H;
    pixel(x,y,3+(i%3),3+(i%3),"#fff2ae");
  }
  // confetti
  for(let i=0;i<22;i++){
    pixel((i*53+frame*1.3)%W,(i*31+frame*2.2)%H,7,10,["#ffdf70","#ff8fc5","#b5f5ff"][i%3]);
  }
  // Bloom stands centered, facing forward
  const oldX=bloom.x, oldY=bloom.y;
  bloom.x= W/2-31; bloom.y=groundY-110;
  drawBloom();
  bloom.x=oldX; bloom.y=oldY;
  ctx.textAlign="center";
  ctx.font="bold 38px Nunito, sans-serif";
  ctx.fillStyle="#fff"; ctx.shadowColor="#ff8bc7"; ctx.shadowBlur=18;
  ctx.fillText("HAPPY BIRTHDAY!",W/2,115);
  ctx.shadowBlur=0;
  ctx.font="bold 19px Nunito, sans-serif";
  ctx.fillStyle="#fff7ff";
  ctx.fillText("May your world always sparkle with magic ✨",W/2,151);
}

function loop() {
  frame++;
  if(state==="ending") {
    drawEnding();
    endingTimer++;
    particles.forEach(p=>{p.x+=p.vx;p.y+=p.vy;p.vy+=.08;p.life--;pixel(p.x,p.y,5,5,p.color);});
    particles=particles.filter(p=>p.life>0);
    if(endingTimer>65) endScreen.classList.remove("hidden");
    requestAnimationFrame(loop); return;
  }
  drawBackground();
  if(state==="playing") {
    spawnThings();
    bloom.vy+=.75; bloom.y+=bloom.vy;
    if(bloom.y>=groundY-bloom.h){bloom.y=groundY-bloom.h;bloom.vy=0;bloom.jumping=false;}
    bloom.runFrame++;
    obstacles.forEach(o=>o.x-=speed);
    stars.forEach(s=>s.x-=speed);
    obstacles=obstacles.filter(o=>o.x>-60);
    stars=stars.filter(s=>s.x>-40);
    obstacles.forEach(o=>{
      drawObstacle(o);
      if(overlaps(bloom,o)) finishGame();
    });
    stars.forEach((s,i)=>{
      drawStar(s);
      if(overlaps(bloom,s)){score++;scoreLabel.textContent=score;addBurst(s.x,s.y);s.x=-100;}
    });
    speed=Math.min(8,speed+.0008);
    // finish after roughly 35 seconds; collected stars are a bonus
    if(frame>2100) finishGame();
  } else {
    obstacles=[]; stars=[];
  }
  drawBloom();
  particles.forEach(p=>{p.x+=p.vx;p.y+=p.vy;p.vy+=.1;p.life--;pixel(p.x,p.y,4,4,p.color);});
  particles=particles.filter(p=>p.life>0);
  requestAnimationFrame(loop);
}
startButton.addEventListener("click",startGame);
replayButton.addEventListener("click",startGame);
window.addEventListener("keydown",e=>{
  if(["Space","ArrowUp","ArrowDown"].includes(e.code)) e.preventDefault();
  if(e.code==="Space"||e.code==="ArrowUp") jump();
  if(e.code==="Enter"&&state==="ready") startGame();
});
canvas.addEventListener("pointerdown",()=>jump());
loop();