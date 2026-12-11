const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// UI Elements
const cabinet = document.getElementById('cabinet');
const scoreEl = document.getElementById('score');
const highScoreEl = document.getElementById('high-score');
const ballsEl = document.getElementById('balls');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlaySub = document.getElementById('overlay-sub');
const btnMute = document.getElementById('btn-mute');

// Web Audio API Synthesizer (Odyssey² style square waves)
let audioCtx = null;
let isMuted = localStorage.getItem('thunderball_muted') === 'true';

function updateMuteUI() {
  btnMute.textContent = isMuted ? 'SOUND: OFF' : 'SOUND: ON';
  btnMute.classList.toggle('muted', isMuted);
}
updateMuteUI();

function toggleMute() {
  isMuted = !isMuted;
  localStorage.setItem('thunderball_muted', isMuted);
  updateMuteUI();
  if (!isMuted) {
    initAudio();
    playTone(520, 0.08, 'square', 780);
  }
}

btnMute.addEventListener('click', (e) => {
  e.stopPropagation();
  toggleMute();
});

function initAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
}

function playTone(freq, duration, type = 'square', slideTo = null) {
  if (isMuted || !audioCtx) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
  if (slideTo) {
    osc.frequency.exponentialRampToValueAtTime(slideTo, audioCtx.currentTime + duration);
  }
  gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

// Game State
let gameState = 'START'; // START, PLAYING, GAMEOVER
let score = 0;
let highScore = parseInt(localStorage.getItem('thunderball_high')) || 0;
let ballsLeft = 3;
highScoreEl.textContent = formatScore(highScore);

// Nudge & Tilt State
let nudgeCount = 0;
let nudgeCooldown = 0;
let tilted = false;
let statusBanner = '';
let statusBannerTimer = 0;

// Physics Constants
const GRAVITY = 0.22;
const FRICTION = 0.996;
const BALL_RADIUS = 8;

// Ball Object
let ball = {
  x: 452,
  y: 540,
  vx: 0,
  vy: 0,
  active: false,
  inLane: true
};

// Plunger
let plunger = {
  x: 440,
  y: 560,
  width: 24,
  height: 60,
  charge: 0,
  charging: false,
  maxCharge: 22
};

// Flippers
const leftFlipper = {
  x: 128,
  y: 548,
  length: 66,
  width: 13,
  restAngle: 0.56,
  activeAngle: -0.66,
  angle: 0.56,
  angularVel: 0,
  swingWindow: 0,
  pressed: false,
  side: 'left'
};

const rightFlipper = {
  x: 312,
  y: 548,
  length: 66,
  width: 13,
  restAngle: Math.PI - 0.56,
  activeAngle: Math.PI + 0.66,
  angle: Math.PI - 0.56,
  angularVel: 0,
  swingWindow: 0,
  pressed: false,
  side: 'right'
};

// Small passive post centered below the flippers
const centerPost = {
  x: 220,
  y: 586,
  r: 10,
  color: '#3a86ff'
};

// Odyssey² Blocky Playfield Elements
const bumpers = [
  { x: 220, y: 175, r: 24, points: 100, color: '#ff006e', flash: 0 },
  { x: 155, y: 240, r: 22, points: 100, color: '#00f5d4', flash: 0 },
  { x: 285, y: 240, r: 22, points: 100, color: '#00f5d4', flash: 0 },
  { x: 220, y: 305, r: 20, points: 250, color: '#ffde00', flash: 0 }
];

// Rollover Lanes at Top
const lanes = [
  { x: 140, y: 80, w: 30, h: 12, lit: false, points: 500 },
  { x: 205, y: 80, w: 30, h: 12, lit: false, points: 500 },
  { x: 270, y: 80, w: 30, h: 12, lit: false, points: 500 }
];

// Slingshots (Triangles above flippers)
const slingshots = [
  { x1: 75, y1: 412, x2: 112, y2: 492, x3: 75, y3: 492, flash: 0, cooldown: 0 },
  { x1: 365, y1: 412, x2: 328, y2: 492, x3: 365, y3: 492, flash: 0, cooldown: 0 }
];

// Static Walls (Playfield boundaries & shooter lane)
const walls = [
  { x1: 20, y1: 20, x2: 465, y2: 20 },
  { x1: 20, y1: 20, x2: 20, y2: 620 },
  { x1: 465, y1: 20, x2: 465, y2: 620 },
  { x1: 435, y1: 120, x2: 435, y2: 620 },
  { x1: 380, y1: 20, x2: 465, y2: 95 },
  { x1: 20, y1: 95, x2: 100, y2: 20 },
  { x1: 20, y1: 495, x2: 128, y2: 548 },
  { x1: 435, y1: 495, x2: 312, y2: 548 },
  { x1: 185, y1: 55, x2: 185, y2: 105 },
  { x1: 250, y1: 55, x2: 250, y2: 105 }
];

function formatScore(num) {
  return num.toString().padStart(5, '0');
}

function addScore(pts) {
  if (tilted) return;
  score += pts;
  scoreEl.textContent = formatScore(score);
  if (score > highScore) {
    highScore = score;
    highScoreEl.textContent = formatScore(highScore);
    localStorage.setItem('thunderball_high', highScore);
  }
}

function showBanner(text, frames = 55) {
  statusBanner = text;
  statusBannerTimer = frames;
}

function resetBall() {
  ball.x = 450;
  ball.y = 540;
  ball.vx = 0;
  ball.vy = 0;
  ball.inLane = true;
  plunger.charge = 0;
  nudgeCount = 0;
  tilted = false;
  statusBannerTimer = 0;
}

function startGame() {
  initAudio();
  score = 0;
  ballsLeft = 3;
  scoreEl.textContent = formatScore(score);
  ballsEl.textContent = ballsLeft;
  lanes.forEach(l => l.lit = false);
  resetBall();
  gameState = 'PLAYING';
  overlay.classList.add('hidden');
  playTone(220, 0.15, 'square', 660);
}

function releasePlunger() {
  if (gameState !== 'PLAYING') return;
  if (ball.inLane && ball.y > 480) {
    const power = Math.max(8, plunger.charge);
    ball.vy = -power;
    ball.vx = -0.6;
    playTone(150, 0.25, 'sawtooth', 520);
  }
  plunger.charging = false;
  plunger.charge = 0;
}

function nudgeTable() {
  if (gameState !== 'PLAYING' || tilted || nudgeCooldown > 0) return;
  initAudio();

  nudgeCount++;
  nudgeCooldown = 25;

  cabinet.classList.remove('nudged');
  void cabinet.offsetWidth;
  cabinet.classList.add('nudged');

  if (nudgeCount >= 3) {
    tilted = true;
    leftFlipper.pressed = false;
    rightFlipper.pressed = false;
    showBanner('TILT!', 140);
    playTone(130, 0.5, 'sawtooth', 55);
    return;
  }

  if (!ball.inLane) {
    const sidePush = (ball.x < 220 ? 1 : -1) * 1.6;
    ball.vx += sidePush;
    ball.vy -= 2.4;
  }

  showBanner(nudgeCount === 2 ? 'DANGER!' : 'NUDGE!', 45);
  playTone(160, 0.1, 'square', 240);
}

function pressFlipper(flipper) {
  if (tilted || gameState !== 'PLAYING') return;
  initAudio();
  if (!flipper.pressed) {
    flipper.swingWindow = 10;
    playTone(180, 0.06, 'square', 280);
  }
  flipper.pressed = true;
}

// Input Handling
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyS') {
    toggleMute();
    return;
  }
  if (e.code === 'KeyN' || e.code === 'ArrowUp') {
    nudgeTable();
    return;
  }
  if (e.code === 'Space') {
    if (gameState !== 'PLAYING') {
      startGame();
      return;
    }
    if (ball.inLane && !plunger.charging) {
      plunger.charging = true;
    }
  }
  if (e.code === 'ArrowDown') {
    if (gameState === 'PLAYING' && ball.inLane) {
      plunger.charging = true;
    }
  }
  if (e.code === 'KeyZ' || e.code === 'ArrowLeft') {
    pressFlipper(leftFlipper);
  }
  if (e.code === 'KeyM' || e.code === 'ArrowRight') {
    pressFlipper(rightFlipper);
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'Space' || e.code === 'ArrowDown') {
    if (plunger.charging) releasePlunger();
  }
  if (e.code === 'KeyZ' || e.code === 'ArrowLeft') {
    leftFlipper.pressed = false;
  }
  if (e.code === 'KeyM' || e.code === 'ArrowRight') {
    rightFlipper.pressed = false;
  }
});

// Touch / Button Controls
overlay.addEventListener('click', () => {
  if (gameState !== 'PLAYING') startGame();
});

const btnLeft = document.getElementById('btn-left');
const btnRight = document.getElementById('btn-right');
const btnNudge = document.getElementById('btn-nudge');
const btnLaunch = document.getElementById('btn-launch');

btnLeft.addEventListener('pointerdown', () => pressFlipper(leftFlipper));
btnLeft.addEventListener('pointerup', () => leftFlipper.pressed = false);
btnLeft.addEventListener('pointerleave', () => leftFlipper.pressed = false);

btnRight.addEventListener('pointerdown', () => pressFlipper(rightFlipper));
btnRight.addEventListener('pointerup', () => rightFlipper.pressed = false);
btnRight.addEventListener('pointerleave', () => rightFlipper.pressed = false);

btnNudge.addEventListener('pointerdown', () => {
  nudgeTable();
});

btnLaunch.addEventListener('pointerdown', () => {
  if (gameState !== 'PLAYING') startGame();
  else if (ball.inLane) plunger.charging = true;
});
btnLaunch.addEventListener('pointerup', () => {
  if (plunger.charging) releasePlunger();
});

// Geometry Helper: Closest point on line segment
function closestPointOnSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return { x: x1 + t * dx, y: y1 + t * dy };
}

function stepFlipperAngle(flipper, dtSteps) {
  const prevAngle = flipper.angle;
  const target = (!tilted && flipper.pressed) ? flipper.activeAngle : flipper.restAngle;
  const rate = (!tilted && flipper.pressed) ? 0.24 * dtSteps : 0.11 * dtSteps;

  if (Math.abs(target - flipper.angle) <= rate) {
    flipper.angle = target;
  } else {
    flipper.angle += Math.sign(target - flipper.angle) * rate;
  }

  flipper.angularVel = flipper.angle - prevAngle;
}

function resolveFlipperCollision(flipper) {
  const tipX = flipper.x + Math.cos(flipper.angle) * flipper.length;
  const tipY = flipper.y + Math.sin(flipper.angle) * flipper.length;
  const closest = closestPointOnSegment(ball.x, ball.y, flipper.x, flipper.y, tipX, tipY);

  const distX = ball.x - closest.x;
  const distY = ball.y - closest.y;
  const dist = Math.hypot(distX, distY);
  const minDist = BALL_RADIUS + flipper.width / 2;

  if (dist < minDist && dist > 0.0001) {
    const nx = distX / dist;
    const ny = distY / dist;

    ball.x = closest.x + nx * (minDist + 0.4);
    ball.y = closest.y + ny * (minDist + 0.4);

    const rx = closest.x - flipper.x;
    const ry = closest.y - flipper.y;
    const surfVx = -ry * flipper.angularVel * 4;
    const surfVy = rx * flipper.angularVel * 4;

    const relVx = ball.vx - surfVx;
    const relVy = ball.vy - surfVy;
    const relDot = relVx * nx + relVy * ny;

    if (relDot < 0) {
      const restitution = 0.72;
      ball.vx = relVx - (1 + restitution) * relDot * nx + surfVx * 0.45;
      ball.vy = relVy - (1 + restitution) * relDot * ny + surfVy * 0.45;
    }

    const reach = Math.min(1, Math.max(0.25, Math.hypot(rx, ry) / flipper.length));
    const isSwingingUp = !tilted && (flipper.swingWindow > 0 || (flipper.pressed && flipper.angularVel !== 0));

    if (isSwingingUp) {
      const shotSpeed = 13.5 + reach * 6.5;
      const crossX = flipper.side === 'left' ? 0.35 : -0.35;
      const aimX = nx * 0.55 + crossX * reach;
      const aimY = -0.92 - reach * 0.18;
      const aimLen = Math.hypot(aimX, aimY) || 1;

      ball.vx = (aimX / aimLen) * shotSpeed;
      ball.vy = (aimY / aimLen) * shotSpeed;

      flipper.swingWindow = 0;
      playTone(340 + reach * 160, 0.08, 'square', 560);
    }
  }
}

let lastPhysicsTick = 0;

function update() {
  if (gameState !== 'PLAYING') return;

  const now = performance.now();
  // Prevent physics from advancing faster than once every 15.5 ms (~60 Hz)
  if (now - lastPhysicsTick < 15.5) {
    return;
  }
  lastPhysicsTick = now;

  if (nudgeCooldown > 0) nudgeCooldown--;
  if (statusBannerTimer > 0 && !tilted) statusBannerTimer--;
  if (leftFlipper.swingWindow > 0) leftFlipper.swingWindow--;
  if (rightFlipper.swingWindow > 0) rightFlipper.swingWindow--;

  // Plunger charge
  if (plunger.charging && plunger.charge < plunger.maxCharge) {
    plunger.charge += 0.45;
  }

  // Sub-stepping for reliable collision detection
  const steps = 4;
  for (let s = 0; s < steps; s++) {
    stepFlipperAngle(leftFlipper, 1);
    stepFlipperAngle(rightFlipper, 1);

    if (!(ball.inLane && ball.y >= 540 - plunger.charge * 1.2 && Math.abs(ball.vy) < 0.5)) {
      ball.vy += GRAVITY / steps;
      ball.vx *= Math.pow(FRICTION, 1 / steps);
      ball.vy *= Math.pow(FRICTION, 1 / steps);
      ball.x += ball.vx / steps;
      ball.y += ball.vy / steps;
    } else {
      ball.y = 540 + plunger.charge * 1.5;
      ball.vy = 0;
    }

    if (ball.x < 425 && ball.y < 140) {
      ball.inLane = false;
    }

    if (!ball.inLane && ball.x > 425 && ball.y < 130) {
      ball.x = 425;
      ball.vx = -Math.abs(ball.vx) * 0.8;
    }

    // Wall Collisions
    walls.forEach(w => {
      const closest = closestPointOnSegment(ball.x, ball.y, w.x1, w.y1, w.x2, w.y2);
      const dx = ball.x - closest.x;
      const dy = ball.y - closest.y;
      const dist = Math.hypot(dx, dy);

      if (dist < BALL_RADIUS && dist > 0) {
        const nx = dx / dist;
        const ny = dy / dist;
        ball.x = closest.x + nx * BALL_RADIUS;
        ball.y = closest.y + ny * BALL_RADIUS;

        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 1.75 * dot * nx;
          ball.vy -= 1.75 * dot * ny;
        }
      }
    });

    // Flipper Collisions
    resolveFlipperCollision(leftFlipper);
    resolveFlipperCollision(rightFlipper);

    // Bumper Collisions
    bumpers.forEach(b => {
      const dx = ball.x - b.x;
      const dy = ball.y - b.y;
      const dist = Math.hypot(dx, dy);
      if (dist < BALL_RADIUS + b.r) {
        const nx = dx / dist;
        const ny = dy / dist;
        ball.x = b.x + nx * (BALL_RADIUS + b.r);
        ball.y = b.y + ny * (BALL_RADIUS + b.r);

        const bounceSpeed = tilted ? 4.5 : Math.max(7.5, Math.hypot(ball.vx, ball.vy) * 1.15);
        ball.vx = nx * bounceSpeed;
        ball.vy = ny * bounceSpeed;

        if (!tilted) {
          b.flash = 8;
          addScore(b.points);
          playTone(550, 0.09, 'square', 880);
        }
      }
    });

    // Passive Center Post Collision
    {
      const dx = ball.x - centerPost.x;
      const dy = ball.y - centerPost.y;
      const dist = Math.hypot(dx, dy);
      if (dist < BALL_RADIUS + centerPost.r && dist > 0.0001) {
        const nx = dx / dist;
        const ny = dy / dist;
        ball.x = centerPost.x + nx * (BALL_RADIUS + centerPost.r);
        ball.y = centerPost.y + ny * (BALL_RADIUS + centerPost.r);

        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx = (ball.vx - 1.55 * dot * nx) * 0.9;
          ball.vy = (ball.vy - 1.55 * dot * ny) * 0.9;
        }
      }
    }

    // Slingshot Collisions
    slingshots.forEach(sl => {
      const cx = (sl.x1 + sl.x2 + sl.x3) / 3;
      const cy = (sl.y1 + sl.y2 + sl.y3) / 3;

      const edges = [
        [sl.x1, sl.y1, sl.x2, sl.y2],
        [sl.x2, sl.y2, sl.x3, sl.y3],
        [sl.x3, sl.y3, sl.x1, sl.y1]
      ];

      edges.forEach((edge, idx) => {
        const closest = closestPointOnSegment(ball.x, ball.y, edge[0], edge[1], edge[2], edge[3]);
        const dx = ball.x - closest.x;
        const dy = ball.y - closest.y;
        const dist = Math.hypot(dx, dy);

        if (dist < BALL_RADIUS) {
          let nx, ny;
          if (dist > 0.0001) {
            nx = dx / dist;
            ny = dy / dist;
          } else {
            const awayX = closest.x - cx;
            const awayY = closest.y - cy;
            const awayLen = Math.hypot(awayX, awayY) || 1;
            nx = awayX / awayLen;
            ny = awayY / awayLen;
          }

          if ((closest.x + nx - cx) ** 2 + (closest.y + ny - cy) ** 2 <
            (closest.x - nx - cx) ** 2 + (closest.y - ny - cy) ** 2) {
            nx = -nx;
            ny = -ny;
          }

          ball.x = closest.x + nx * (BALL_RADIUS + 0.5);
          ball.y = closest.y + ny * (BALL_RADIUS + 0.5);

          const dot = ball.vx * nx + ball.vy * ny;
          if (dot < 0) {
            ball.vx -= 1.6 * dot * nx;
            ball.vy -= 1.6 * dot * ny;

            if (!tilted && idx === 0 && sl.cooldown <= 0) {
              const kick = 5.5;
              ball.vx += nx * kick;
              ball.vy = Math.min(ball.vy - 2.0, ny * kick);
              sl.cooldown = 10;
              sl.flash = 8;
              addScore(50);
              playTone(400, 0.07, 'sawtooth', 700);
            }
          }
        }
      });
    });
  }

  slingshots.forEach(sl => {
    if (sl.cooldown > 0) sl.cooldown--;
  });

  // Top Rollover Lanes
  if (!tilted) {
    lanes.forEach(lane => {
      if (
        ball.x > lane.x &&
        ball.x < lane.x + lane.w &&
        ball.y > lane.y &&
        ball.y < lane.y + lane.h
      ) {
        if (!lane.lit) {
          lane.lit = true;
          addScore(lane.points);
          playTone(700, 0.12, 'square', 1050);

          if (lanes.every(l => l.lit)) {
            addScore(2000);
            playTone(440, 0.4, 'square', 1320);
            setTimeout(() => lanes.forEach(l => l.lit = false), 600);
          }
        }
      }
    });
  }

  // Drain Check
  if (ball.y > canvas.height + 20) {
    ballsLeft--;
    ballsEl.textContent = ballsLeft;
    playTone(250, 0.45, 'sawtooth', 65);

    if (ballsLeft <= 0) {
      gameState = 'GAMEOVER';
      overlayTitle.textContent = 'GAME OVER';
      overlaySub.textContent = `FINAL SCORE: ${formatScore(score)} - TAP TO PLAY`;
      overlay.classList.remove('hidden');
    } else {
      resetBall();
    }
  }
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Subtle Odyssey² background grid
  ctx.strokeStyle = 'rgba(58, 134, 255, 0.12)';
  ctx.lineWidth = 1;
  for (let x = 20; x < canvas.width; x += 20) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }
  for (let y = 20; y < canvas.height; y += 20) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }

  // Draw Top Rollover Lanes
  lanes.forEach(lane => {
    ctx.fillStyle = lane.lit ? '#ffde00' : '#1d3557';
    ctx.fillRect(lane.x, lane.y, lane.w, lane.h);
    ctx.strokeStyle = '#00f5d4';
    ctx.lineWidth = 2;
    ctx.strokeRect(lane.x, lane.y, lane.w, lane.h);
  });

  // Draw Center Odyssey² Graphic Emblem
  ctx.fillStyle = 'rgba(255, 222, 0, 0.15)';
  ctx.font = 'bold 22px Courier New';
  ctx.textAlign = 'center';
  ctx.fillText('ODYSSEY²', 220, 385);
  ctx.fillText('THUNDERBALL', 220, 412);
  ctx.fillText('TRIBUTE', 220, 439);

  // Draw Nudge / Tilt Status Banner
  if (tilted || statusBannerTimer > 0) {
    ctx.fillStyle = tilted ? '#ff006e' : '#ff9f1c';
    ctx.font = 'bold 26px Courier New';
    ctx.textAlign = 'center';
    ctx.fillText(tilted ? 'TILT!' : statusBanner, 220, 348);
  }

  // Draw Walls
  ctx.strokeStyle = '#3a86ff';
  ctx.lineWidth = 6;
  ctx.lineCap = 'square';
  walls.forEach(w => {
    ctx.beginPath();
    ctx.moveTo(w.x1, w.y1);
    ctx.lineTo(w.x2, w.y2);
    ctx.stroke();
  });

  // Draw Slingshots
  slingshots.forEach(sl => {
    ctx.fillStyle = sl.flash > 0 ? '#ffffff' : '#ff006e';
    if (sl.flash > 0) sl.flash--;
    ctx.beginPath();
    ctx.moveTo(sl.x1, sl.y1);
    ctx.lineTo(sl.x2, sl.y2);
    ctx.lineTo(sl.x3, sl.y3);
    ctx.closePath();
    ctx.fill();
  });

  // Draw Bumpers
  bumpers.forEach(b => {
    ctx.fillStyle = b.flash > 0 ? '#ffffff' : b.color;
    if (b.flash > 0) b.flash--;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#000000';
    ctx.font = 'bold 11px Courier New';
    ctx.textAlign = 'center';
    ctx.fillText(b.points, b.x, b.y + 4);
  });

  // Draw Plunger
  const plungerOffset = plunger.charge * 1.5;
  ctx.fillStyle = '#ffde00';
  ctx.fillRect(plunger.x, plunger.y + plungerOffset, plunger.width, plunger.height - plungerOffset);
  ctx.fillStyle = '#d90429';
  ctx.fillRect(plunger.x - 2, plunger.y + plungerOffset, plunger.width + 4, 8);

  // Draw Flippers
  [leftFlipper, rightFlipper].forEach(f => {
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.angle);
    ctx.fillStyle = tilted ? '#555b6e' : '#00f5d4';
    ctx.fillRect(0, -f.width / 2, f.length, f.width);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, -f.width / 2, f.length, f.width);
    ctx.restore();
  });

  // Draw Passive Center Post
  ctx.fillStyle = centerPost.color;
  ctx.beginPath();
  ctx.arc(centerPost.x, centerPost.y, centerPost.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Draw Ball
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, BALL_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffde00';
  ctx.fillRect(ball.x - 3, ball.y - 3, 4, 4);
}

const FIXED_STEP_MS = 1000 / 60;
let lastFrameTime = performance.now();
let accumulator = 0;
let rafId = null;

function loop() {
  const currentTime = performance.now();
  // Cap elapsed frame time at 50 ms so switching tabs or backgrounding does not cause a speed burst
  const frameDelta = Math.min(currentTime - lastFrameTime, 50);
  lastFrameTime = currentTime;
  accumulator += frameDelta;

  while (accumulator >= FIXED_STEP_MS) {
    update();
    accumulator -= FIXED_STEP_MS;
  }

  draw();
  rafId = requestAnimationFrame(loop);
}

if (rafId !== null) {
  cancelAnimationFrame(rafId);
}
lastFrameTime = performance.now();
rafId = requestAnimationFrame(loop);
