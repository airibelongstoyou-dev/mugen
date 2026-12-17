const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
ctx.imageSmoothingEnabled = false;

// ==========================================
// 1. SESUAIKAN JUMLAH FILE & FPS DI TIAP FOLDER
// ==========================================
const ANIMASI_GOKU = {
  idle:        { folder: "sprites/goku/idle",      jumlah: 2, fps: 4 },
  run:         { folder: "sprites/goku/run",       jumlah: 3, fps: 10 },
  punch:       { folder: "sprites/goku/punch",     jumlah: 2, fps: 12 },
  block:       { folder: "sprites/goku/block",     jumlah: 1, fps: 6 },
  charge:      { folder: "sprites/goku/charge",    jumlah: 2, fps: 8 },
  hurt:        { folder: "sprites/goku/hurt",      jumlah: 1, fps: 6 },
  jump:        { folder: "sprites/goku/jump",      jumlah: 2, fps: 8 },
  transform:   { folder: "sprites/goku/transform", jumlah: 3, fps: 8 },
  "skill1,2":  { folder: "sprites/goku/skill1,2",  jumlah: 3, fps: 10 }
};

const gokuSprites = {};
for (const [state, info] of Object.entries(ANIMASI_GOKU)) {
  gokuSprites[state] = [];
  for (let i = 0; i < info.jumlah; i++) {
    const img = new Image();
    const namaFile = String(i).padStart(2, "0") + ".png";
    // encodeURIComponent memastikan folder bernama "skill1,2" terbaca aman di web/APK
    img.src = `sprites/goku/${encodeURIComponent(state)}/${namaFile}`;
    gokuSprites[state].push(img);
  }
}

// ==========================================
// 2. DATA PEMAIN & MUSUH
// ==========================================
const TANAH_Y = 236;
const player = {
  x: 150, y: TANAH_Y, vy: 0, w: 64, h: 64,
  hp: 100, ki: 50, speed: 4, dir: 1,
  charging: false, punching: false, blocking: false,
  hurting: false, transforming: false, skilling: false,
  isSSJ: false, onGround: true,
  state: "idle", frameIndex: 0, timerAnimasi: 0
};

const enemy = {
  x: 600, y: TANAH_Y, w: 64, h: 64,
  hp: 100, speed: 2.2, punching: false, cooldown: 0
};

let beams = [];
let gameOverText = "";
let waktuTerakhir = 0;
const keys = { left: false, right: false };

function bindBtn(id, onDown, onUp) {
  const el = document.getElementById(id);
  el.addEventListener("touchstart", (e) => { e.preventDefault(); onDown(); });
  el.addEventListener("touchend", (e) => { e.preventDefault(); if (onUp) onUp(); });
  el.addEventListener("mousedown", onDown);
  el.addEventListener("mouseup", () => { if (onUp) onUp(); });
}

bindBtn("btnLeft", () => { keys.left = true; player.dir = -1; }, () => keys.left = false);
bindBtn("btnRight", () => { keys.right = true; player.dir = 1; }, () => keys.right = false);
bindBtn("btnCharge", () => player.charging = true, () => player.charging = false);
bindBtn("btnBlock", () => player.blocking = true, () => player.blocking = false);

bindBtn("btnJump", () => {
  if (player.onGround) {
    player.vy = -12;
    player.onGround = false;
  }
});

bindBtn("btnPunch", () => {
  if (gameOverText) return resetGame();
  player.punching = true;
  setTimeout(() => player.punching = false, 200);
  if (Math.abs(player.x - enemy.x) < 75 && enemy.hp > 0) {
    enemy.hp = Math.max(0, enemy.hp - (player.isSSJ ? 15 : 10));
  }
});

bindBtn("btnTransform", () => {
  if (player.ki >= 50 && !player.transforming) {
    player.ki -= 50;
    player.transforming = true;
    setTimeout(() => {
      player.transforming = false;
      player.isSSJ = !player.isSSJ;
    }, 500);
  }
});

bindBtn("btnBeam", () => {
  if (gameOverText) return resetGame();
  if (player.ki >= 30 && !player.skilling) {
    player.ki -= 30;
    player.skilling = true;
    setTimeout(() => player.skilling = false, 350);
    const startX = player.dir === 1 ? player.x + 50 : player.x - 40;
    beams.push({ x: startX, y: player.y + 22, w: 55, h: 20, speed: 11 * player.dir });
  }
});

function resetGame() {
  player.x = 150; player.y = TANAH_Y; player.hp = 100; player.ki = 50; player.isSSJ = false;
  enemy.x = 600; enemy.hp = 100;
  beams = []; gameOverText = "";
}

// ==========================================
// 3. LOGIKA ANIMASI 9 FOLDER
// ==========================================
function updateAnimasi(deltaDetik) {
  let stateBaru = "idle";
  if (player.hurting) stateBaru = "hurt";
  else if (player.transforming) stateBaru = "transform";
  else if (player.skilling) stateBaru = "skill1,2";
  else if (player.punching) stateBaru = "punch";
  else if (player.blocking) stateBaru = "block";
  else if (player.charging) stateBaru = "charge";
  else if (!player.onGround) stateBaru = "jump";
  else if (keys.left || keys.right) stateBaru = "run";

  if (stateBaru !== player.state) {
    player.state = stateBaru;
    player.frameIndex = 0;
    player.timerAnimasi = 0;
  }

  const info = ANIMASI_GOKU[player.state];
  const jedaPerFrame = 1 / info.fps;

  player.timerAnimasi += deltaDetik;
  if (player.timerAnimasi >= jedaPerFrame) {
    player.timerAnimasi = 0;
    player.frameIndex = (player.frameIndex + 1) % info.jumlah;
  }
}

function update(deltaDetik) {
  if (gameOverText) return;

  // Gerak Kiri/Kanan (tidak bisa jalan saat block/charge)
  if (!player.blocking && !player.charging) {
    if (keys.left && player.x > 10) player.x -= player.speed;
    if (keys.right && player.x < canvas.width - 70) player.x += player.speed;
  }

  // Gravitasi Lompat
  player.y += player.vy;
  if (player.y < TANAH_Y) {
    player.vy += 0.6;
  } else {
    player.y = TANAH_Y;
    player.vy = 0;
    player.onGround = true;
  }

  if (player.charging && player.ki < 100) {
    player.ki = Math.min(100, player.ki + 0.8);
  }

  updateAnimasi(deltaDetik);

  // AI Musuh
  if (enemy.hp > 0 && player.hp > 0) {
    const dist = player.x - enemy.x;
    if (Math.abs(dist) > 65) {
      enemy.x += Math.sign(dist) * enemy.speed;
    } else if (enemy.cooldown <= 0) {
      enemy.punching = true;
      enemy.cooldown = 60;
      const damage = player.blocking ? 2 : 8; // Damage berkurang jika tangkis
      player.hp = Math.max(0, player.hp - damage);
      if (!player.blocking) {
        player.hurting = true;
        setTimeout(() => player.hurting = false, 200);
      }
      setTimeout(() => enemy.punching = false, 150);
    }
    if (enemy.cooldown > 0) enemy.cooldown--;
  }

  // Gerak Skill
  beams.forEach((b, i) => {
    b.x += b.speed;
    if (b.x + b.w > enemy.x && b.x < enemy.x + enemy.w && enemy.hp > 0) {
      enemy.hp = Math.max(0, enemy.hp - (player.isSSJ ? 35 : 25));
      beams.splice(i, 1);
    } else if (b.x < -100 || b.x > canvas.width + 100) {
      beams.splice(i, 1);
    }
  });

  if (enemy.hp <= 0) gameOverText = "KAMU MENANG! (Tekan PUKUL untuk main lagi)";
  if (player.hp <= 0) gameOverText = "KAMU KALAH! (Tekan PUKUL untuk ulang)";
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Aura Charge atau Aura SSJ
  if (player.charging || player.isSSJ) {
    ctx.fillStyle = player.isSSJ ? "rgba(255, 235, 59, 0.35)" : "rgba(0, 229, 255, 0.4)";
    ctx.fillRect(player.x - 8, player.y - 8, player.w + 16, player.h + 12);
  }

  const daftarGambar = gokuSprites[player.state];
  const imgAktif = daftarGambar[player.frameIndex];

  ctx.save();
  if (player.dir === -1) {
    ctx.translate(player.x + player.w, player.y);
    ctx.scale(-1, 1);
    if (imgAktif && imgAktif.complete && imgAktif.naturalWidth !== 0) {
      ctx.drawImage(imgAktif, 0, 0, player.w, player.h);
    } else {
      ctx.fillStyle = player.isSSJ ? "#ffeb3b" : "#ff6f00";
      ctx.fillRect(0, 0, player.w, player.h);
    }
  } else {
    if (imgAktif && imgAktif.complete && imgAktif.naturalWidth !== 0) {
      ctx.drawImage(imgAktif, player.x, player.y, player.w, player.h);
    } else {
      ctx.fillStyle = player.isSSJ ? "#ffeb3b" : "#ff6f00";
      ctx.fillRect(player.x, player.y, player.w, player.h);
    }
  }
  ctx.restore();

  // Musuh
  if (enemy.hp > 0) {
    ctx.fillStyle = "#8e24aa";
    ctx.fillRect(enemy.x, enemy.y, enemy.w, enemy.h);
  }

  // Jurus & HUD
  ctx.fillStyle = player.isSSJ ? "#ffeb3b" : "#00e5ff";
  beams.forEach(b => ctx.fillRect(b.x, b.y, b.w, b.h));

  ctx.fillStyle = "red"; ctx.fillRect(20, 20, 200, 16);
  ctx.fillStyle = "#00e676"; ctx.fillRect(20, 20, player.hp * 2, 16);

  ctx.fillStyle = "#333"; ctx.fillRect(20, 42, 150, 10);
  ctx.fillStyle = "#00e5ff"; ctx.fillRect(20, 42, player.ki * 1.5, 10);

  ctx.fillStyle = "red"; ctx.fillRect(580, 20, 200, 16);
  ctx.fillStyle = "#00e676"; ctx.fillRect(580, 20, enemy.hp * 2, 16);

  if (gameOverText) {
    ctx.fillStyle = "rgba(0,0,0,0.7)";
    ctx.fillRect(150, 150, 500, 70);
    ctx.fillStyle = "#ffeb3b";
    ctx.font = "bold 18px monospace";
    ctx.textAlign = "center";
    ctx.fillText(gameOverText, 400, 192);
    ctx.textAlign = "left";
  }
}

function loop(waktuSekarang) {
  const deltaDetik = (waktuSekarang - waktuTerakhir) / 1000 || 0;
  waktuTerakhir = waktuSekarang;
  update(deltaDetik);
  draw();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
