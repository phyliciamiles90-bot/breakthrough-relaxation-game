const canvas = document.getElementById("wallCanvas");
const ctx = canvas.getContext("2d");
const game = document.getElementById("game");
const intro = document.getElementById("intro");
const releaseCopy = document.getElementById("releaseCopy");
const energyFill = document.getElementById("energyFill");
const energyValue = document.getElementById("energyValue");
const againButton = document.getElementById("againButton");
const soundButton = document.getElementById("soundButton");
const soundLabel = document.getElementById("soundLabel");

let width = 0;
let height = 0;
let dpr = 1;
let damage = 0;
let released = false;
let active = false;
let pointer = { x: 0, y: 0, px: 0, py: 0 };
let cracks = [];
let particles = [];
let ambient = [];
let muted = false;
let audioContext = null;

function resize() {
  const rect = game.getBoundingClientRect();
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  width = rect.width;
  height = rect.height;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  createAmbient();
}

function createAmbient() {
  ambient = Array.from({ length: 24 }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    r: 0.4 + Math.random() * 1.1,
    a: 0.04 + Math.random() * 0.12,
    speed: 0.05 + Math.random() * 0.12
  }));
}

function wallBounds() {
  const wallWidth = Math.min(width * 0.58, 760);
  const wallHeight = Math.min(height * 0.62, 430);
  return {
    x: (width - wallWidth) / 2,
    y: (height - wallHeight) / 2 - 16,
    w: wallWidth,
    h: wallHeight
  };
}

function roundedRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function drawWall() {
  if (released) return;

  const b = wallBounds();
  ctx.save();

  ctx.shadowColor = "rgba(0, 0, 0, 0.58)";
  ctx.shadowBlur = 38;
  ctx.shadowOffsetY = 18;
  roundedRect(ctx, b.x, b.y, b.w, b.h, 3);
  ctx.fillStyle = "#17181a";
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  roundedRect(ctx, b.x, b.y, b.w, b.h, 3);
  ctx.clip();

  const bricks = 7;
  const rows = 5;
  const bw = b.w / bricks;
  const bh = b.h / rows;
  for (let row = 0; row < rows; row++) {
    const offset = row % 2 ? -bw * 0.5 : 0;
    for (let col = -1; col < bricks + 1; col++) {
      const x = b.x + col * bw + offset;
      const y = b.y + row * bh;
      const shade = 20 + ((row * 7 + col * 3) % 8);
      ctx.fillStyle = `rgb(${shade}, ${shade + 1}, ${shade + 3})`;
      ctx.fillRect(x + 3, y + 3, bw - 6, bh - 6);
      ctx.strokeStyle = "rgba(60, 61, 65, 0.5)";
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 3, y + 3, bw - 6, bh - 6);
    }
  }

  const glow = ctx.createLinearGradient(b.x, 0, b.x + b.w, 0);
  glow.addColorStop(0, "rgba(228,168,124,0)");
  glow.addColorStop(0.5, "rgba(228,168,124,0.06)");
  glow.addColorStop(1, "rgba(228,168,124,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.restore();

  ctx.strokeStyle = "rgba(255,255,255,0.025)";
  ctx.lineWidth = 1;
  ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);

  cracks.forEach((crack) => drawCrack(crack));
}

function drawCrack(crack) {
  ctx.save();
  ctx.strokeStyle = `rgba(238, 188, 151, ${0.34 + crack.power * 0.4})`;
  ctx.lineWidth = 1.1 + crack.power * 1.5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(crack.x, crack.y);
  crack.points.forEach((point) => ctx.lineTo(point.x, point.y));
  ctx.stroke();

  crack.points.forEach((point, index) => {
    if (index % 3 !== 1 || point.branch === false) return;
    ctx.beginPath();
    ctx.moveTo(point.x, point.y);
    ctx.lineTo(point.x + (index % 2 ? -18 : 18), point.y - 22);
    ctx.stroke();
  });
  ctx.restore();
}

function drawAmbient(time) {
  ctx.save();
  ambient.forEach((dot) => {
    dot.y -= dot.speed;
    if (dot.y < -4) dot.y = height + 4;
    ctx.globalAlpha = dot.a;
    ctx.fillStyle = "#f1cbaa";
    ctx.beginPath();
    ctx.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
}

function drawParticles() {
  particles = particles.filter((p) => p.life > 0);
  particles.forEach((p) => {
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.035;
    p.vx *= 0.992;
    p.life -= p.decay;
    p.rotation += p.spin;

    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.55);
    ctx.restore();
  });
}

function render(time) {
  ctx.clearRect(0, 0, width, height);
  drawAmbient(time);
  drawWall();
  drawParticles();

  if (active) {
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const glow = ctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, 42);
    glow.addColorStop(0, "rgba(255, 220, 190, 0.22)");
    glow.addColorStop(0.35, "rgba(228, 168, 124, 0.08)");
    glow.addColorStop(1, "rgba(228, 168, 124, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  requestAnimationFrame(render);
}

function impact(x, y, force) {
  const b = wallBounds();
  if (x < b.x || x > b.x + b.w || y < b.y || y > b.y + b.h) return;

  damage = Math.min(100, damage + force);
  energyFill.style.width = `${damage}%`;
  energyValue.textContent = `${Math.round(damage)}%`;

  if (cracks.length < 12 || Math.random() > 0.74) {
    const pointCount = 3 + Math.floor(Math.random() * 4);
    const crack = { x, y, power: Math.min(1, force / 8), points: [] };
    let cx = x;
    let cy = y;
    for (let i = 0; i < pointCount; i++) {
      cx += (Math.random() - 0.5) * 58;
      cy += 12 + Math.random() * 30;
      crack.points.push({ x: cx, y: cy, branch: i > 0 });
    }
    cracks.push(crack);
  }

  const particleCount = 5 + Math.floor(force);
  for (let i = 0; i < particleCount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 1 + Math.random() * 4;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 1,
      size: 2 + Math.random() * 7,
      life: 0.55 + Math.random() * 0.45,
      decay: 0.012 + Math.random() * 0.018,
      rotation: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 0.18,
      color: Math.random() > 0.74 ? "#d69a72" : "#3a3a3d"
    });
  }

  playImpact(force);

  if (damage >= 100) {
    shatter();
  }
}

function pointerMove(event) {
  if (!active || released) return;
  const rect = canvas.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  const dx = x - pointer.px;
  const dy = y - pointer.py;
  const distance = Math.sqrt(dx * dx + dy * dy);

  pointer.px = x;
  pointer.py = y;
  pointer.x = x;
  pointer.y = y;

  if (distance > 4) {
    impact(x, y, Math.min(8, 1.5 + distance * 0.09));
  }
}

function shatter() {
  released = true;
  active = false;
  const b = wallBounds();
  for (let i = 0; i < 260; i++) {
    const side = i % 2 ? -1 : 1;
    const x = b.x + Math.random() * b.w;
    const y = b.y + Math.random() * b.h;
    particles.push({
      x, y,
      vx: side * (2 + Math.random() * 8),
      vy: -3 + Math.random() * 10,
      size: 4 + Math.random() * 12,
      life: 0.8 + Math.random() * 0.2,
      decay: 0.008 + Math.random() * 0.012,
      rotation: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 0.22,
      color: Math.random() > 0.82 ? "#b77d60" : `rgb(${45 + Math.floor(Math.random() * 20)}, ${45 + Math.floor(Math.random() * 20)}, ${48 + Math.floor(Math.random() * 20)})`
    });
  }

  intro.style.opacity = "0";
  setTimeout(() => releaseCopy.classList.add("visible"), 650);
  playShatter();
}

function resetGame() {
  damage = 0;
  released = false;
  cracks = [];
  particles = [];
  releaseCopy.classList.remove("visible");
  intro.classList.remove("started");
  intro.style.opacity = "";
  energyFill.style.width = "0";
  energyValue.textContent = "0%";
}

function ensureAudio() {
  if (!audioContext) {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioContext.state === "suspended") audioContext.resume();
}

function tone(frequency, duration, volume, delay = 0) {
  if (muted) return;
  ensureAudio();
  const start = audioContext.currentTime + delay;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
  oscillator.connect(gain);
  gain.connect(audioContext.destination);
  oscillator.start(start);
  oscillator.stop(start + duration);
}

function playImpact(force) {
  tone(95 + force * 7, 0.09, 0.018);
  if (Math.random() > 0.5) tone(180 + force * 4, 0.05, 0.008, 0.025);
}

function playShatter() {
  [110, 155, 220, 330].forEach((frequency, index) => {
    tone(frequency, 0.7, 0.035, index * 0.07);
  });
}

game.addEventListener("pointerdown", (event) => {
  if (released) return;
  active = true;
  intro.classList.add("started");
  const rect = canvas.getBoundingClientRect();
  pointer.x = pointer.px = event.clientX - rect.left;
  pointer.y = pointer.py = event.clientY - rect.top;
  game.setPointerCapture(event.pointerId);
  ensureAudio();
});

game.addEventListener("pointermove", pointerMove);

game.addEventListener("pointerup", (event) => {
  active = false;
  if (game.hasPointerCapture(event.pointerId)) {
    game.releasePointerCapture(event.pointerId);
  }
});

game.addEventListener("pointercancel", () => {
  active = false;
});

againButton.addEventListener("click", (event) => {
  event.stopPropagation();
  resetGame();
});

soundButton.addEventListener("click", () => {
  muted = !muted;
  soundButton.classList.toggle("muted", muted);
  soundLabel.textContent = muted ? "SOUND OFF" : "SOUND ON";
  soundButton.setAttribute("aria-label", muted ? "Turn sound on" : "Mute sound");
});

window.addEventListener("resize", resize);
resize();
requestAnimationFrame(render);
