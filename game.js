// ============================================================
// RETRO SHOOTER — 2D Top-Down Arcade Shooter
// ============================================================

const COLORS = {
    bg: '#1a1a2e',
    grid: '#22223a',
    player: '#e63946',
    playerOutline: '#ff6b6b',
    bullet: '#f4a261',
    bulletGlow: '#e9c46a',
    grunt: '#2a9d8f',
    tank: '#6a4c93',
    dasher: '#e76f51',
    splitter: '#57cc99',
    miniGrunt: '#80ed99',
    hpBar: '#e63946',
    hpBarBg: '#333',
    text: '#edf2f4',
    textDim: '#8d99ae',
    muzzleFlash: '#ffffcc',
    particleHit: '#f4a261',
    particleDeath: '#ff6b6b',
    warning: '#e6394688',
};

const FONT = "'Press Start 2P', 'Courier New', monospace";

// ============================================================
// InputManager
// ============================================================
class InputManager {
    constructor(canvas) {
        this.keys = new Set();
        this.mouse = { x: 0, y: 0, down: false, clicked: false };
        this._canvas = canvas;

        window.addEventListener('keydown', e => {
            this.keys.add(e.key);
            e.preventDefault();
        });
        window.addEventListener('keyup', e => {
            this.keys.delete(e.key);
        });
        canvas.addEventListener('mousemove', e => {
            const rect = canvas.getBoundingClientRect();
            this.mouse.x = (e.clientX - rect.left) * (canvas.width / rect.width);
            this.mouse.y = (e.clientY - rect.top) * (canvas.height / rect.height);
        });
        canvas.addEventListener('mousedown', e => {
            if (e.button === 0) {
                this.mouse.down = true;
                this.mouse.clicked = true;
            }
        });
        canvas.addEventListener('mouseup', e => {
            if (e.button === 0) this.mouse.down = false;
        });
        canvas.addEventListener('contextmenu', e => e.preventDefault());
    }

    isDown(key) {
        return this.keys.has(key);
    }

    consumeClick() {
        if (this.mouse.clicked) {
            this.mouse.clicked = false;
            return true;
        }
        return false;
    }

    endFrame() {
        this.mouse.clicked = false;
    }
}

// ============================================================
// Player
// ============================================================
class Player {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.r = 16;
        this.speed = 220;
        this.angle = 0;
        this.hp = 100;
        this.maxHp = 100;
        this.fireCooldown = 0;
        this.fireRate = 0.15;
        this.invincible = 0;
        this.gunLength = 22;
    }

    update(dt, input, w, h) {
        let dx = 0, dy = 0;
        if (input.isDown('ArrowLeft') || input.isDown('a')) dx -= 1;
        if (input.isDown('ArrowRight') || input.isDown('d')) dx += 1;
        if (input.isDown('ArrowUp') || input.isDown('w')) dy -= 1;
        if (input.isDown('ArrowDown') || input.isDown('s')) dy += 1;

        if (dx !== 0 || dy !== 0) {
            const len = Math.sqrt(dx * dx + dy * dy);
            dx /= len; dy /= len;
        }

        this.x += dx * this.speed * dt;
        this.y += dy * this.speed * dt;

        // clamp to bounds
        this.x = Math.max(this.r, Math.min(w - this.r, this.x));
        this.y = Math.max(this.r, Math.min(h - this.r, this.y));

        // face mouse
        this.angle = Math.atan2(input.mouse.y - this.y, input.mouse.x - this.x);

        if (this.fireCooldown > 0) this.fireCooldown -= dt;
        if (this.invincible > 0) this.invincible -= dt;
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);

        // body
        const alpha = (this.invincible > 0 && Math.floor(this.invincible * 10) % 2) ? 0.4 : 1;
        ctx.globalAlpha = alpha;

        ctx.beginPath();
        ctx.arc(0, 0, this.r, 0, Math.PI * 2);
        ctx.fillStyle = COLORS.player;
        ctx.fill();
        ctx.strokeStyle = COLORS.playerOutline;
        ctx.lineWidth = 2;
        ctx.stroke();

        // eyes (two small dots)
        const eyeOff = 5;
        const eyeR = 2.5;
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(Math.cos(this.angle - 0.4) * eyeOff, Math.sin(this.angle - 0.4) * eyeOff, eyeR, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(Math.cos(this.angle + 0.4) * eyeOff, Math.sin(this.angle + 0.4) * eyeOff, eyeR, 0, Math.PI * 2);
        ctx.fill();

        // gun barrel
        ctx.rotate(this.angle);
        ctx.fillStyle = '#aaa';
        ctx.fillRect(this.r - 4, -3, this.gunLength, 6);
        ctx.strokeStyle = '#888';
        ctx.lineWidth = 1;
        ctx.strokeRect(this.r - 4, -3, this.gunLength, 6);

        ctx.globalAlpha = 1;
        ctx.restore();
    }

    getGunTip() {
        const tipDist = this.r + this.gunLength - 4;
        return {
            x: this.x + Math.cos(this.angle) * tipDist,
            y: this.y + Math.sin(this.angle) * tipDist,
        };
    }

    takeDamage(amount) {
        if (this.invincible > 0) return;
        this.hp -= amount;
        this.invincible = 0.5;
    }
}

// ============================================================
// Bullet
// ============================================================
class Bullet {
    constructor(x, y, angle) {
        this.x = x;
        this.y = y;
        this.r = 4;
        this.speed = 600;
        this.vx = Math.cos(angle) * this.speed;
        this.vy = Math.sin(angle) * this.speed;
        this.alive = true;
        this.life = 0;
    }

    update(dt, w, h) {
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.life += dt;
        if (this.x < -10 || this.x > w + 10 || this.y < -10 || this.y > h + 10) {
            this.alive = false;
        }
    }

    draw(ctx) {
        // glow
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.r + 3, 0, Math.PI * 2);
        ctx.fillStyle = COLORS.bulletGlow + '44';
        ctx.fill();
        // core
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
        ctx.fillStyle = COLORS.bullet;
        ctx.fill();
    }
}

// ============================================================
// Enemy
// ============================================================
const ENEMY_TYPES = {
    grunt: { hp: 3, speed: 100, r: 12, color: COLORS.grunt, points: 10, damage: 10, sides: 4 },
    tank: { hp: 12, speed: 50, r: 20, color: COLORS.tank, points: 30, damage: 15, sides: 8 },
    dasher: { hp: 5, speed: 80, r: 11, color: COLORS.dasher, points: 20, damage: 12, sides: 3 },
    splitter: { hp: 6, speed: 70, r: 15, color: COLORS.splitter, points: 25, damage: 10, sides: 6 },
    miniGrunt: { hp: 1, speed: 130, r: 8, color: COLORS.miniGrunt, points: 5, damage: 5, sides: 4 },
};

class Enemy {
    constructor(x, y, type) {
        const cfg = ENEMY_TYPES[type];
        this.x = x;
        this.y = y;
        this.type = type;
        this.r = cfg.r;
        this.hp = cfg.hp;
        this.maxHp = cfg.hp;
        this.speed = cfg.speed;
        this.color = cfg.color;
        this.points = cfg.points;
        this.damage = cfg.damage;
        this.sides = cfg.sides;
        this.alive = true;
        this.angle = 0;
        this.hitFlash = 0;

        // dasher specific
        this.dashTimer = 0;
        this.dashCooldown = 2 + Math.random() * 2;
        this.isDashing = false;
        this.dashVx = 0;
        this.dashVy = 0;
    }

    update(dt, playerX, playerY) {
        const dx = playerX - this.x;
        const dy = playerY - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        this.angle += dt * 1.5;
        if (this.hitFlash > 0) this.hitFlash -= dt;

        if (this.type === 'dasher') {
            this.dashTimer += dt;
            if (this.isDashing) {
                this.x += this.dashVx * dt;
                this.y += this.dashVy * dt;
                if (this.dashTimer > 0.3) {
                    this.isDashing = false;
                    this.dashTimer = 0;
                }
                return;
            }
            if (this.dashTimer >= this.dashCooldown) {
                this.isDashing = true;
                this.dashTimer = 0;
                const dashSpeed = 500;
                this.dashVx = (dx / dist) * dashSpeed;
                this.dashVy = (dy / dist) * dashSpeed;
                return;
            }
        }

        this.x += (dx / dist) * this.speed * dt;
        this.y += (dy / dist) * this.speed * dt;
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle);

        ctx.beginPath();
        for (let i = 0; i < this.sides; i++) {
            const a = (Math.PI * 2 / this.sides) * i - Math.PI / 2;
            const px = Math.cos(a) * this.r;
            const py = Math.sin(a) * this.r;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = this.hitFlash > 0 ? '#fff' : this.color;
        ctx.fill();
        ctx.strokeStyle = '#fff3';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.restore();

        // hp bar (if damaged)
        if (this.hp < this.maxHp) {
            const barW = this.r * 2;
            const barH = 3;
            const barX = this.x - barW / 2;
            const barY = this.y - this.r - 8;
            ctx.fillStyle = COLORS.hpBarBg;
            ctx.fillRect(barX, barY, barW, barH);
            ctx.fillStyle = COLORS.hpBar;
            ctx.fillRect(barX, barY, barW * (this.hp / this.maxHp), barH);
        }
    }

    takeDamage(amount) {
        this.hp -= amount;
        this.hitFlash = 0.1;
        if (this.hp <= 0) this.alive = false;
    }
}

// ============================================================
// Particle
// ============================================================
class Particle {
    constructor(x, y, color, speed, life) {
        this.x = x;
        this.y = y;
        const angle = Math.random() * Math.PI * 2;
        const s = speed * (0.5 + Math.random() * 0.5);
        this.vx = Math.cos(angle) * s;
        this.vy = Math.sin(angle) * s;
        this.life = life;
        this.maxLife = life;
        this.r = 2 + Math.random() * 3;
        this.color = color;
        this.alive = true;
    }

    update(dt) {
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.vx *= 0.98;
        this.vy *= 0.98;
        this.life -= dt;
        if (this.life <= 0) this.alive = false;
    }

    draw(ctx) {
        const t = this.life / this.maxLife;
        ctx.globalAlpha = t;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.r * t, 0, Math.PI * 2);
        ctx.fillStyle = this.color;
        ctx.fill();
        ctx.globalAlpha = 1;
    }
}

// ============================================================
// HUD
// ============================================================
class HUD {
    draw(ctx, w, h, player, score, level, state) {
        ctx.font = `14px ${FONT}`;

        // Score — top left
        ctx.fillStyle = COLORS.text;
        ctx.textAlign = 'left';
        ctx.fillText(`SCORE: ${score}`, 20, 35);

        // Level — top center
        ctx.textAlign = 'center';
        ctx.fillText(`LEVEL ${level}`, w / 2, 35);

        // Health bar — top right
        const barW = 160;
        const barH = 16;
        const barX = w - barW - 20;
        const barY = 22;
        ctx.fillStyle = COLORS.hpBarBg;
        ctx.fillRect(barX, barY, barW, barH);
        const hpRatio = Math.max(0, player.hp / player.maxHp);
        const hpColor = hpRatio > 0.5 ? '#2a9d8f' : hpRatio > 0.25 ? '#e9c46a' : '#e63946';
        ctx.fillStyle = hpColor;
        ctx.fillRect(barX, barY, barW * hpRatio, barH);
        ctx.strokeStyle = COLORS.textDim;
        ctx.lineWidth = 1;
        ctx.strokeRect(barX, barY, barW, barH);

        ctx.font = `9px ${FONT}`;
        ctx.fillStyle = COLORS.text;
        ctx.textAlign = 'right';
        ctx.fillText(`${Math.max(0, Math.ceil(player.hp))} HP`, w - 28, 35);
    }
}

// ============================================================
// EnemySpawner
// ============================================================
const LEVEL_CONFIGS = [
    { // level 1
        waves: [
            { type: 'grunt', count: 5, delay: 1.2 },
        ],
    },
    { // level 2
        waves: [
            { type: 'grunt', count: 6, delay: 1.0 },
            { type: 'dasher', count: 3, delay: 1.5 },
        ],
    },
    { // level 3
        waves: [
            { type: 'grunt', count: 8, delay: 0.8 },
            { type: 'tank', count: 2, delay: 2.5 },
            { type: 'dasher', count: 4, delay: 1.2 },
        ],
    },
    { // level 4
        waves: [
            { type: 'grunt', count: 10, delay: 0.7 },
            { type: 'splitter', count: 4, delay: 1.5 },
            { type: 'tank', count: 3, delay: 2.0 },
            { type: 'dasher', count: 5, delay: 1.0 },
        ],
    },
    { // level 5
        waves: [
            { type: 'grunt', count: 12, delay: 0.5 },
            { type: 'splitter', count: 6, delay: 1.2 },
            { type: 'tank', count: 5, delay: 1.5 },
            { type: 'dasher', count: 8, delay: 0.8 },
        ],
    },
];

class EnemySpawner {
    constructor() {
        this.reset(1);
    }

    reset(level) {
        this.level = level;
        this.waveQueue = [];
        this.totalToSpawn = 0;
        this.totalSpawned = 0;
        this.timer = 0;
        this.done = false;
        this.warnings = []; // {x, y, timer}

        const cfg = this._getConfig(level);
        for (const wave of cfg.waves) {
            for (let i = 0; i < wave.count; i++) {
                this.waveQueue.push({ type: wave.type, delay: wave.delay });
                this.totalToSpawn++;
            }
        }
        // Shuffle spawn order for variety
        for (let i = this.waveQueue.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [this.waveQueue[i], this.waveQueue[j]] = [this.waveQueue[j], this.waveQueue[i]];
        }
    }

    _getConfig(level) {
        if (level <= LEVEL_CONFIGS.length) return LEVEL_CONFIGS[level - 1];
        // procedural scaling
        const scale = 1 + (level - LEVEL_CONFIGS.length) * 0.3;
        return {
            waves: [
                { type: 'grunt', count: Math.floor(12 * scale), delay: Math.max(0.3, 0.5 / scale) },
                { type: 'splitter', count: Math.floor(6 * scale), delay: Math.max(0.5, 1.2 / scale) },
                { type: 'tank', count: Math.floor(5 * scale), delay: Math.max(0.8, 1.5 / scale) },
                { type: 'dasher', count: Math.floor(8 * scale), delay: Math.max(0.4, 0.8 / scale) },
            ],
        };
    }

    update(dt, w, h, enemies) {
        if (this.waveQueue.length === 0) {
            this.done = true;
            return;
        }

        this.timer += dt;
        const next = this.waveQueue[0];
        if (this.timer >= next.delay) {
            this.timer = 0;
            this.waveQueue.shift();
            this.totalSpawned++;

            // spawn from random edge
            const edge = Math.floor(Math.random() * 4);
            let sx, sy;
            const margin = 30;
            switch (edge) {
                case 0: sx = Math.random() * w; sy = -margin; break;
                case 1: sx = w + margin; sy = Math.random() * h; break;
                case 2: sx = Math.random() * w; sy = h + margin; break;
                case 3: sx = -margin; sy = Math.random() * h; break;
            }
            enemies.push(new Enemy(sx, sy, next.type));

            // add warning indicator
            this.warnings.push({ x: Math.max(10, Math.min(w - 10, sx)), y: Math.max(10, Math.min(h - 10, sy)), timer: 0.5 });
        }

        // update warnings
        for (let i = this.warnings.length - 1; i >= 0; i--) {
            this.warnings[i].timer -= dt;
            if (this.warnings[i].timer <= 0) this.warnings.splice(i, 1);
        }
    }

    drawWarnings(ctx) {
        for (const w of this.warnings) {
            ctx.save();
            ctx.translate(w.x, w.y);
            const s = 8 + Math.sin(w.timer * 20) * 3;
            ctx.beginPath();
            ctx.moveTo(0, -s);
            ctx.lineTo(s * 0.7, s * 0.5);
            ctx.lineTo(-s * 0.7, s * 0.5);
            ctx.closePath();
            ctx.fillStyle = COLORS.warning;
            ctx.fill();
            ctx.strokeStyle = '#e63946';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.restore();
        }
    }
}

// ============================================================
// Game (Main)
// ============================================================
const STATE = {
    MENU: 'MENU',
    PLAYING: 'PLAYING',
    LEVEL_TRANSITION: 'LEVEL_TRANSITION',
    GAME_OVER: 'GAME_OVER',
};

class Game {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.input = new InputManager(this.canvas);
        this.hud = new HUD();
        this.spawner = new EnemySpawner();

        this.state = STATE.MENU;
        this.score = 0;
        this.level = 1;
        this.transitionTimer = 0;
        this.screenShake = 0;
        this.muzzleFlash = 0;

        this.player = new Player(0, 0);
        this.bullets = [];
        this.enemies = [];
        this.particles = [];

        this.lastTime = 0;
        this._resize();
        window.addEventListener('resize', () => this._resize());

        requestAnimationFrame(t => this._loop(t));
    }

    _resize() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
        this.w = this.canvas.width;
        this.h = this.canvas.height;
    }

    _loop(time) {
        const dt = Math.min((time - this.lastTime) / 1000, 0.05);
        this.lastTime = time;

        this._update(dt);
        this._draw();
        this.input.endFrame();
        requestAnimationFrame(t => this._loop(t));
    }

    _update(dt) {
        switch (this.state) {
            case STATE.MENU:
                if (this.input.consumeClick() || this.input.isDown('Enter') || this.input.isDown(' ')) {
                    this._startGame();
                }
                break;

            case STATE.PLAYING:
                this._updatePlaying(dt);
                break;

            case STATE.LEVEL_TRANSITION:
                this.transitionTimer -= dt;
                if (this.transitionTimer <= 0) {
                    this.level++;
                    this._startLevel();
                }
                break;

            case STATE.GAME_OVER:
                if (this.input.consumeClick() || this.input.isDown('Enter') || this.input.isDown(' ')) {
                    this.state = STATE.MENU;
                }
                break;
        }
    }

    _startGame() {
        this.state = STATE.PLAYING;
        this.score = 0;
        this.level = 1;
        this.player = new Player(this.w / 2, this.h / 2);
        this.bullets = [];
        this.enemies = [];
        this.particles = [];
        this._startLevel();
    }

    _startLevel() {
        this.state = STATE.PLAYING;
        this.spawner.reset(this.level);
        // partial health restore
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + 30);
    }

    _updatePlaying(dt) {
        const { player, input, bullets, enemies, particles, spawner } = this;

        player.update(dt, input, this.w, this.h);

        // shooting
        if (input.mouse.down && player.fireCooldown <= 0) {
            player.fireCooldown = player.fireRate;
            const tip = player.getGunTip();
            bullets.push(new Bullet(tip.x, tip.y, player.angle));
            this.muzzleFlash = 0.06;
            // muzzle particles
            for (let i = 0; i < 3; i++) {
                particles.push(new Particle(tip.x, tip.y, COLORS.muzzleFlash, 100, 0.15));
            }
        }

        if (this.muzzleFlash > 0) this.muzzleFlash -= dt;
        if (this.screenShake > 0) this.screenShake -= dt;

        // update bullets
        for (let i = bullets.length - 1; i >= 0; i--) {
            bullets[i].update(dt, this.w, this.h);
            if (!bullets[i].alive) bullets.splice(i, 1);
        }

        // spawner
        spawner.update(dt, this.w, this.h, enemies);

        // update enemies
        for (const e of enemies) {
            e.update(dt, player.x, player.y);
        }

        // collision: bullet → enemy
        for (let bi = bullets.length - 1; bi >= 0; bi--) {
            const b = bullets[bi];
            for (let ei = enemies.length - 1; ei >= 0; ei--) {
                const e = enemies[ei];
                const dx = b.x - e.x;
                const dy = b.y - e.y;
                if (dx * dx + dy * dy < (b.r + e.r) * (b.r + e.r)) {
                    e.takeDamage(1);
                    b.alive = false;
                    // hit particles
                    for (let p = 0; p < 4; p++) {
                        particles.push(new Particle(b.x, b.y, COLORS.particleHit, 120, 0.3));
                    }
                    if (!e.alive) {
                        this.score += e.points;
                        // death burst
                        for (let p = 0; p < 12; p++) {
                            particles.push(new Particle(e.x, e.y, e.color, 200, 0.5));
                        }
                        // splitter spawns mini-grunts
                        if (e.type === 'splitter') {
                            for (let s = 0; s < 2; s++) {
                                const offset = (s === 0 ? -1 : 1) * 20;
                                enemies.push(new Enemy(e.x + offset, e.y + offset, 'miniGrunt'));
                            }
                        }
                        enemies.splice(ei, 1);
                    }
                    bullets.splice(bi, 1);
                    break;
                }
            }
        }

        // collision: enemy → player
        for (const e of enemies) {
            const dx = player.x - e.x;
            const dy = player.y - e.y;
            if (dx * dx + dy * dy < (player.r + e.r) * (player.r + e.r)) {
                player.takeDamage(e.damage);
                this.screenShake = 0.15;
                // knockback particles
                for (let p = 0; p < 6; p++) {
                    particles.push(new Particle(player.x, player.y, COLORS.particleDeath, 150, 0.3));
                }
                // push enemy away
                const dist = Math.sqrt(dx * dx + dy * dy) || 1;
                e.x -= (dx / dist) * 40;
                e.y -= (dy / dist) * 40;
            }
        }

        // update particles
        for (let i = particles.length - 1; i >= 0; i--) {
            particles[i].update(dt);
            if (!particles[i].alive) particles.splice(i, 1);
        }

        // check death
        if (player.hp <= 0) {
            this.state = STATE.GAME_OVER;
            // big death explosion
            for (let p = 0; p < 30; p++) {
                particles.push(new Particle(player.x, player.y, COLORS.player, 300, 0.8));
            }
        }

        // check level complete
        if (spawner.done && enemies.length === 0) {
            this.transitionTimer = 2;
            this.state = STATE.LEVEL_TRANSITION;
        }
    }

    _draw() {
        const { ctx, w, h } = this;

        ctx.save();

        // screen shake
        if (this.screenShake > 0) {
            const intensity = this.screenShake * 40;
            ctx.translate(
                (Math.random() - 0.5) * intensity,
                (Math.random() - 0.5) * intensity
            );
        }

        // background
        ctx.fillStyle = COLORS.bg;
        ctx.fillRect(-10, -10, w + 20, h + 20);

        // grid
        this._drawGrid(ctx, w, h);

        switch (this.state) {
            case STATE.MENU:
                this._drawMenu(ctx, w, h);
                break;

            case STATE.PLAYING:
                this._drawGame(ctx, w, h);
                break;

            case STATE.LEVEL_TRANSITION:
                this._drawGame(ctx, w, h);
                this._drawTransition(ctx, w, h);
                break;

            case STATE.GAME_OVER:
                this._drawGame(ctx, w, h);
                this._drawGameOver(ctx, w, h);
                break;
        }

        ctx.restore();
    }

    _drawGrid(ctx, w, h) {
        const spacing = 50;
        ctx.strokeStyle = COLORS.grid;
        ctx.lineWidth = 0.5;
        for (let x = 0; x < w; x += spacing) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, h);
            ctx.stroke();
        }
        for (let y = 0; y < h; y += spacing) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(w, y);
            ctx.stroke();
        }
    }

    _drawGame(ctx, w, h) {
        // spawn warnings
        this.spawner.drawWarnings(ctx);

        // bullets
        for (const b of this.bullets) b.draw(ctx);

        // enemies
        for (const e of this.enemies) e.draw(ctx);

        // player
        this.player.draw(ctx);

        // muzzle flash
        if (this.muzzleFlash > 0) {
            const tip = this.player.getGunTip();
            const flashR = 10 + Math.random() * 5;
            ctx.beginPath();
            ctx.arc(tip.x, tip.y, flashR, 0, Math.PI * 2);
            ctx.fillStyle = COLORS.muzzleFlash;
            ctx.globalAlpha = this.muzzleFlash / 0.06;
            ctx.fill();
            ctx.globalAlpha = 1;
        }

        // particles
        for (const p of this.particles) p.draw(ctx);

        // HUD
        this.hud.draw(ctx, w, h, this.player, this.score, this.level, this.state);
    }

    _drawMenu(ctx, w, h) {
        // overlay
        ctx.fillStyle = '#0008';
        ctx.fillRect(0, 0, w, h);

        ctx.textAlign = 'center';

        // Title
        ctx.font = `36px ${FONT}`;
        ctx.fillStyle = COLORS.player;
        ctx.fillText('RETRO SHOOTER', w / 2, h / 2 - 80);

        // Subtitle
        ctx.font = `12px ${FONT}`;
        ctx.fillStyle = COLORS.textDim;
        ctx.fillText('A TOP-DOWN ARCADE SHOOTER', w / 2, h / 2 - 40);

        // Controls
        ctx.font = `10px ${FONT}`;
        ctx.fillStyle = COLORS.text;
        ctx.fillText('ARROW KEYS / WASD — MOVE', w / 2, h / 2 + 20);
        ctx.fillText('MOUSE — AIM & SHOOT', w / 2, h / 2 + 50);

        // Start
        const blink = Math.floor(Date.now() / 500) % 2;
        if (blink) {
            ctx.font = `14px ${FONT}`;
            ctx.fillStyle = COLORS.bullet;
            ctx.fillText('CLICK OR PRESS ENTER TO START', w / 2, h / 2 + 110);
        }
    }

    _drawTransition(ctx, w, h) {
        ctx.fillStyle = '#000a';
        ctx.fillRect(0, 0, w, h);

        ctx.textAlign = 'center';
        ctx.font = `24px ${FONT}`;
        ctx.fillStyle = COLORS.text;
        ctx.fillText(`LEVEL ${this.level} COMPLETE!`, w / 2, h / 2 - 20);

        ctx.font = `12px ${FONT}`;
        ctx.fillStyle = COLORS.textDim;
        ctx.fillText(`GET READY FOR LEVEL ${this.level + 1}`, w / 2, h / 2 + 30);
    }

    _drawGameOver(ctx, w, h) {
        ctx.fillStyle = '#000c';
        ctx.fillRect(0, 0, w, h);

        ctx.textAlign = 'center';
        ctx.font = `32px ${FONT}`;
        ctx.fillStyle = COLORS.player;
        ctx.fillText('GAME OVER', w / 2, h / 2 - 40);

        ctx.font = `16px ${FONT}`;
        ctx.fillStyle = COLORS.text;
        ctx.fillText(`SCORE: ${this.score}`, w / 2, h / 2 + 20);

        ctx.font = `12px ${FONT}`;
        ctx.fillStyle = COLORS.textDim;
        ctx.fillText(`REACHED LEVEL ${this.level}`, w / 2, h / 2 + 55);

        const blink = Math.floor(Date.now() / 500) % 2;
        if (blink) {
            ctx.font = `11px ${FONT}`;
            ctx.fillStyle = COLORS.bullet;
            ctx.fillText('CLICK OR PRESS ENTER TO CONTINUE', w / 2, h / 2 + 100);
        }
    }
}

// ============================================================
// Boot
// ============================================================
new Game();
