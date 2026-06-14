/*
  Lógica principal del juego FlappyFacho.
  - Carga imágenes desde la carpeta sprites.
  - Controla el estado: inicio, jugando, game over.
  - Implementa gravedad, salto y generación de obstáculos infinitos.
  - Guarda el récord máximo en localStorage.
*/

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const overlay = document.getElementById('overlay');
const hudScore = document.getElementById('hudScore');
const hudBest = document.getElementById('hudBest');
const ovScore = document.getElementById('ovScore');
const ovBest = document.getElementById('ovBest');
const btnStart = document.getElementById('btnStart');
const splashWrap = document.getElementById('splashWrap');

const STORAGE_KEY = 'flappyfacho-best';

function assetUrl(name) {
  const gameScript = document.querySelector('script[src="js/game.js"]');
  return new URL(`../sprites/${name}`, gameScript.src).toString();
}

// Ajuste del canvas para pantallas móviles y escritorio.
function resizeCanvas() {
  const wrapper = document.getElementById('gameWrapper');
  const rect = wrapper.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const width = Math.max(320, Math.floor(rect.width));
  const height = Math.max(420, Math.floor(rect.height));

  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  state.w = width;
  state.h = height;
}

window.addEventListener('resize', resizeCanvas);

// Variables globales del juego.
const state = {
  w: 320,
  h: 480,
  gravity: 0.18,
  lift: -7.4,
  velocity: 0,
  birdX: 80,
  birdY: 180,
  birdRadius: 18,
  frame: 0,
  score: 0,
  best: Number(localStorage.getItem(STORAGE_KEY) || 0),
  obstacles: [],
  obstacleGap: 145,
  obstacleSpeed: 2.2,
  started: false,
  gameOver: false,
  gameStarted: false,
  splash: 0,
};

window.__gameState = state;

const assets = {
  sky: new Image(),
  ground: new Image(),
  clouds: new Image(),
  birdFly: new Image(),
  birdFlyUp: new Image(),
  birdFall: new Image(),
  obstacleBody: new Image(),
  obstacleHead: new Image(),
  splash: new Image(),
  boom: new Image(),
};

assets.sky.src = assetUrl('sky.webp');
assets.ground.src = assetUrl('ground.webp');
assets.clouds.src = assetUrl('clouds.webp');
assets.birdFly.src = assetUrl('fly.webp');
assets.birdFlyUp.src = assetUrl('flyup.webp');
assets.birdFall.src = assetUrl('fall.webp');
assets.obstacleBody.src = assetUrl('obstacleBody.webp');
assets.obstacleHead.src = assetUrl('obstacleHead.webp');
assets.splash.src = assetUrl('splash.webp');
assets.boom.src = assetUrl('boom.webp');

function updateScoreUI() {
  hudScore.textContent = String(state.score);
  hudBest.textContent = String(state.best);
  ovScore.textContent = String(state.score);
  ovBest.textContent = String(state.best);
}

function resetGame() {
  state.velocity = 0;
  state.birdY = state.h * 0.35;
  state.score = 0;
  state.obstacles = [];
  state.frame = 0;
  state.started = false;
  state.gameOver = false;
  state.gameStarted = false;
  state.splash = 0;
  overlay.classList.remove('hidden');
  splashWrap.style.display = 'block';
  btnStart.textContent = '▶ EMPEZAR';
  updateScoreUI();
}

function spawnObstacle() {
  const minHeight = 60;
  const maxHeight = state.h * 0.45;
  const topHeight = minHeight + Math.random() * (maxHeight - minHeight);
  const gap = state.obstacleGap;
  const bottomHeight = state.h - 110 - topHeight - gap;

  state.obstacles.push({
    x: state.w + 40,
    topHeight,
    gap,
    bottomHeight,
    passed: false,
  });
}

function jump() {
  if (state.gameOver) return;
  state.velocity = state.lift;
  state.started = true;
  state.gameStarted = true;
  overlay.classList.add('hidden');
  splashWrap.style.display = 'none';
}

function startGame() {
  resetGame();
  jump();
  spawnObstacle();
}

function handleJump() {
  if (state.gameOver) {
    startGame();
    return;
  }

  if (!state.started) {
    startGame();
    return;
  }

  jump();
}

let lastTime = 0;

function update(time) {
  if (!lastTime) lastTime = time;
  const dt = Math.min(2, (time - lastTime) / 16.67);
  lastTime = time;

  if (!state.started || state.gameOver) {
    // En la pantalla inicial, el personaje vibra suavemente.
    state.frame += 0.7;
    state.splash = Math.sin(state.frame * 0.08) * 2;
    draw();
    return;
  }

  state.frame += 1 * dt;
  state.velocity += state.gravity * dt;
  state.birdY += state.velocity * dt;

  // Movimiento de obstáculos.
  for (const obs of state.obstacles) {
    obs.x -= (state.obstacleSpeed + state.score * 0.02) * dt;

    if (!obs.passed && obs.x + 40 < state.birdX) {
      obs.passed = true;
      state.score += 1;
      if (state.score > state.best) {
        state.best = state.score;
        localStorage.setItem(STORAGE_KEY, String(state.best));
      }
      updateScoreUI();
    }
  }

  // Eliminar obstáculos fuera de pantalla.
  state.obstacles = state.obstacles.filter((obs) => obs.x + 70 > -10);

  // Generar nuevos obstáculos cada 90 frames.
  if (state.frame % 90 === 0) {
    spawnObstacle();
  }

  // Colisión con suelo y techo.
  if (state.birdY + state.birdRadius >= state.h - 42 || state.birdY - state.birdRadius <= 0) {
    endGame();
    return;
  }

  // Colisión con obstáculos.
  for (const obs of state.obstacles) {
    const birdLeft = state.birdX - state.birdRadius;
    const birdRight = state.birdX + state.birdRadius;
    const birdTop = state.birdY - state.birdRadius;
    const birdBottom = state.birdY + state.birdRadius;

    const topRect = { x: obs.x, y: 0, width: 44, height: obs.topHeight };
    const bottomRect = {
      x: obs.x,
      y: obs.topHeight + obs.gap,
      width: 44,
      height: state.h - 110 - obs.topHeight - obs.gap,
    };

    if (
      birdRight > topRect.x && birdLeft < topRect.x + topRect.width &&
      birdBottom > topRect.y && birdTop < topRect.y + topRect.height
    ) {
      endGame();
      return;
    }

    if (
      birdRight > bottomRect.x && birdLeft < bottomRect.x + bottomRect.width &&
      birdBottom > bottomRect.y && birdTop < bottomRect.y + bottomRect.height
    ) {
      endGame();
      return;
    }
  }

  draw();
}

function endGame() {
  state.gameOver = true;
  state.started = false;
  updateScoreUI();
  btnStart.textContent = '▶ JUGAR DE NUEVO';
  overlay.classList.remove('hidden');
}

function drawBackground() {
  ctx.clearRect(0, 0, state.w, state.h);
  ctx.drawImage(assets.sky, 0, 0, state.w, state.h * 0.65);
  ctx.drawImage(assets.clouds, 0, 10, state.w, 120);
}

function drawGround() {
  const groundY = state.h - 52;
  ctx.drawImage(assets.ground, 0, groundY, state.w, 52);
}

function drawBird() {
  const wingFrame = Math.floor(state.frame / 6) % 2 === 0 ? assets.birdFly : assets.birdFlyUp;
  const birdImage = state.velocity < 0 ? wingFrame : assets.birdFall;
  ctx.save();
  ctx.translate(state.birdX, state.birdY + state.splash);
  ctx.rotate(Math.min(0.35, Math.max(-0.35, state.velocity * 0.03)));
  ctx.drawImage(birdImage, -18, -18, 36, 36);
  ctx.restore();
}

function drawObstacles() {
  for (const obs of state.obstacles) {
    // Tubo superior.
    ctx.drawImage(assets.obstacleBody, obs.x, 0, 44, obs.topHeight);
    ctx.drawImage(assets.obstacleHead, obs.x - 4, obs.topHeight - 18, 52, 30);

    // Tubo inferior.
    const bottomY = obs.topHeight + obs.gap;
    ctx.drawImage(assets.obstacleBody, obs.x, bottomY, 44, obs.bottomHeight);
    ctx.drawImage(assets.obstacleHead, obs.x - 4, bottomY + obs.bottomHeight - 12, 52, 30);
  }
}

function drawOverlayText() {
  if (!state.started && !state.gameOver) {
    ctx.drawImage(assets.splash, state.w / 2 - 60, 80, 120, 120);
  }
}

function draw() {
  drawBackground();
  drawObstacles();
  drawBird();
  drawGround();
  drawOverlayText();
}

function loop(time) {
  update(time);
  requestAnimationFrame(loop);
}

btnStart.addEventListener('click', () => {
  handleJump();
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.code === 'ArrowUp') {
    e.preventDefault();
    handleJump();
  }
});

canvas.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  handleJump();
});

window.addEventListener('pointerdown', (event) => {
  if (event.target === canvas || event.target === document.body) {
    event.preventDefault();
    handleJump();
  }
});

resizeCanvas();
updateScoreUI();
resetGame();
loop();
