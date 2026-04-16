const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const keys = {};

function resize() {
    canvas.width = 640;
    canvas.height = 360;
    ctx.imageSmoothingEnabled = false;
}
window.addEventListener('resize', resize);
resize();

window.addEventListener('keyup', (e) => {
    keys[e.key] = false;
    keys[e.code] = false;
});
window.addEventListener('keydown', (e) => {
    keys[e.key] = true;
    keys[e.code] = true;
    if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (typeof GameEngine !== 'undefined') GameEngine.attemptInteraction();
    }
});

// -------------------------
// MAP TILE SYSTEM (EXPANDED)
// -------------------------
const TileMap = {
    cols: 60, rows: 60, tileSize: 32, grid: [],
    // Tile IDs: 0=grass, 1=dirt, 2=dark_forest, 3=fog, 4=garden_grass, 5=garden_flower, 6=stone_path

    init: function() {
        for (let r = 0; r < this.rows; r++) {
            let row = [];
            for (let c = 0; c < this.cols; c++) {
                row.push(this.generateTile(r, c));
            }
            this.grid.push(row);
        }
        // Carve main path from start (30,30) north to garden (30,8)
        for (let r = 6; r <= 35; r++) {
            this.grid[r][30] = r < 15 ? 6 : 1;
            this.grid[r][29] = r < 15 ? 6 : 1;
            if (r > 20 && r < 35) {
                this.grid[r][31] = 1;
            }
        }
        // Winding fog-zone path curves
        for (let r = 15; r <= 25; r++) {
            const wobble = Math.floor(Math.sin(r * 0.6) * 3);
            this.grid[r][30 + wobble] = 1;
            this.grid[r][29 + wobble] = 1;
        }
    },

    generateTile: function(r, c) {
        const startDist = Math.hypot(r - 30, c - 30);
        const gardenDist = Math.hypot(r - 8, c - 30);
        const fogCenter = Math.hypot(r - 20, c - 30);

        // Zone 4: Broken Garden (destination, top)
        if (gardenDist < 7) {
            if (gardenDist < 3) return 4; // garden grass
            if (Math.random() < 0.15) return 5; // flowers
            return 4;
        }
        // Zone 3: Fog path (middle band)
        if (r > 14 && r < 26 && fogCenter < 10) {
            if (Math.random() < 0.3) return 3; // fog tile
            return 0;
        }
        // Zone 1: Dark starting area (center-bottom)
        if (startDist < 6) {
            if (startDist < 3) return 1;
            return 0;
        }
        // Zone 2: Surrounding forest
        if (startDist < 12) {
            return (Math.random() < 0.2 && startDist > 9) ? 2 : 0;
        }
        return 2; // deep forest default
    },

    draw: function(ctx, cam) {
        const startC = Math.max(0, Math.floor(cam.x / this.tileSize));
        const endC   = Math.min(this.cols, Math.ceil((cam.x + canvas.width) / this.tileSize));
        const startR = Math.max(0, Math.floor(cam.y / this.tileSize));
        const endR   = Math.min(this.rows, Math.ceil((cam.y + canvas.height) / this.tileSize));

        for (let r = startR; r < endR; r++) {
            for (let c = startC; c < endC; c++) {
                const tile = this.grid[r][c];
                const vx = Math.floor(c * this.tileSize - cam.x);
                const vy = Math.floor(r * this.tileSize - cam.y);

                switch(tile) {
                    case 0: // Grass
                        ctx.fillStyle = '#1c2826'; ctx.fillRect(vx, vy, 32, 32);
                        ctx.fillStyle = '#16201e';
                        if ((r*7+c*11)%4===0) { ctx.fillRect(vx+8,vy+10,2,4); ctx.fillRect(vx+12,vy+8,2,6); }
                        if ((r*7+c*11)%4===1) { ctx.fillRect(vx+20,vy+16,2,4); }
                        break;
                    case 1: // Dirt path
                        ctx.fillStyle = '#2c2522'; ctx.fillRect(vx, vy, 32, 32);
                        ctx.fillStyle = '#211c19';
                        if ((r*11+c*17)%3===0) ctx.fillRect(vx+10,vy+10,4,2);
                        break;
                    case 2: // Dark forest
                        ctx.fillStyle = '#080a0e'; ctx.fillRect(vx, vy, 32, 32);
                        ctx.fillStyle = '#050709'; ctx.beginPath(); ctx.arc(vx+16,vy+12,14,0,Math.PI*2); ctx.fill();
                        break;
                    case 3: // Fog tile
                        ctx.fillStyle = '#1a1e24'; ctx.fillRect(vx, vy, 32, 32);
                        ctx.fillStyle = `rgba(160,170,190,${0.04 + Math.sin((r+c)*0.5 + (GameEngine.globalTime||0))*0.02})`;
                        ctx.fillRect(vx, vy, 32, 32);
                        break;
                    case 4: // Garden grass
                        ctx.fillStyle = '#1e3028'; ctx.fillRect(vx, vy, 32, 32);
                        ctx.fillStyle = '#264a36';
                        if ((r*3+c*7)%5===0) { ctx.fillRect(vx+6,vy+14,3,5); ctx.fillRect(vx+18,vy+10,3,6); }
                        break;
                    case 5: // Garden flowers
                        ctx.fillStyle = '#1e3028'; ctx.fillRect(vx, vy, 32, 32);
                        const flowerColors = ['#c47a8a','#8a7ac4','#7ac4a0','#c4b87a'];
                        const fc = flowerColors[(r*3+c*7)%4];
                        ctx.fillStyle = '#2a5e3a'; ctx.fillRect(vx+14,vy+16,3,10);
                        ctx.fillStyle = fc; ctx.beginPath(); ctx.arc(vx+15,vy+14,4,0,Math.PI*2); ctx.fill();
                        break;
                    case 6: // Stone path
                        ctx.fillStyle = '#3a3832'; ctx.fillRect(vx, vy, 32, 32);
                        ctx.fillStyle = '#4a4840'; ctx.fillRect(vx+2,vy+2,12,12);
                        ctx.fillRect(vx+16,vy+18,14,12);
                        ctx.fillStyle = '#333028'; ctx.fillRect(vx+14,vy+0,2,32);
                        break;
                }
            }
        }
    }
};
TileMap.init();

// -------------------------
// WORLD OBJECTS
// -------------------------
const WorldObjects = {
    objects: [],

    init: function() {
        // Trees scattered around
        this.objects.push({ type:'tree', x:28*32, y:28*32 });
        this.objects.push({ type:'tree', x:33*32, y:27*32 });
        this.objects.push({ type:'tree', x:26*32, y:32*32 });
        this.objects.push({ type:'tree', x:34*32, y:33*32 });
        this.objects.push({ type:'tree', x:25*32, y:18*32 });
        this.objects.push({ type:'tree', x:35*32, y:17*32 });
        this.objects.push({ type:'tree', x:27*32, y:12*32 });
        this.objects.push({ type:'tree', x:33*32, y:11*32 });
        // Benches
        this.objects.push({ type:'bench', x:32*32, y:29*32, interacted: false,
            message: "A familiar bench. You've sat here before." });
        this.objects.push({ type:'bench', x:28*32, y:10*32, interacted: false,
            message: "Someone left flowers on this bench." });
        // Light spots
        this.objects.push({ type:'light', x:30*32, y:22*32, radius: 60 });
        this.objects.push({ type:'light', x:29*32, y:15*32, radius: 70 });
        this.objects.push({ type:'light', x:30*32, y:9*32, radius: 80 });
    },

    draw: function(ctx, cam, time) {
        this.objects.forEach(obj => {
            const sx = Math.floor(obj.x - cam.x);
            const sy = Math.floor(obj.y - cam.y);
            if (sx < -80 || sx > canvas.width+80 || sy < -80 || sy > canvas.height+80) return;

            if (obj.type === 'tree') {
                // Trunk
                ctx.fillStyle = '#1a1410';
                ctx.fillRect(sx-3, sy-8, 6, 20);
                // Canopy sway
                const sway = Math.sin(time * 0.8 + obj.x * 0.01) * 2;
                ctx.fillStyle = '#0e1e14';
                ctx.beginPath(); ctx.arc(sx + sway, sy - 18, 14, 0, Math.PI*2); ctx.fill();
                ctx.fillStyle = '#132a1a';
                ctx.beginPath(); ctx.arc(sx - 4 + sway, sy - 14, 10, 0, Math.PI*2); ctx.fill();
                // Shadow
                ctx.fillStyle = 'rgba(0,0,0,0.3)';
                ctx.beginPath(); ctx.ellipse(sx, sy+12, 12, 4, 0, 0, Math.PI*2); ctx.fill();
            }
            else if (obj.type === 'bench') {
                // Seat
                ctx.fillStyle = '#3d2e22';
                ctx.fillRect(sx-12, sy-2, 24, 6);
                // Legs
                ctx.fillStyle = '#2a1e16';
                ctx.fillRect(sx-10, sy+4, 3, 6);
                ctx.fillRect(sx+7, sy+4, 3, 6);
                // Back rest
                ctx.fillRect(sx-12, sy-6, 2, 8);
                ctx.fillRect(sx+10, sy-6, 2, 8);
                ctx.fillRect(sx-12, sy-6, 24, 2);
                // Prompt
                if (!obj.interacted) {
                    const dist = Math.hypot(Player.x - obj.x, Player.y - obj.y);
                    if (dist < 50) {
                        ctx.save();
                        ctx.globalAlpha = 0.6;
                        ctx.fillStyle = '#fff';
                        ctx.font = '7px monospace'; ctx.textAlign = 'center';
                        ctx.fillText('[SPACE]', sx, sy - 14);
                        ctx.restore();
                    }
                }
            }
            else if (obj.type === 'light') {
                const pulse = 0.5 + Math.sin(time * 1.2 + obj.x * 0.02) * 0.15;
                const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, obj.radius);
                grad.addColorStop(0, `rgba(255, 240, 200, ${0.08 * pulse})`);
                grad.addColorStop(0.5, `rgba(255, 220, 160, ${0.03 * pulse})`);
                grad.addColorStop(1, 'rgba(255, 220, 160, 0)');
                ctx.fillStyle = grad;
                ctx.fillRect(sx - obj.radius, sy - obj.radius, obj.radius*2, obj.radius*2);
            }
        });
    },

    getYSortable: function() {
        return this.objects.filter(o => o.type === 'tree' || o.type === 'bench');
    }
};
WorldObjects.init();

// -------------------------
// CAMERA SYSTEM
// -------------------------
const Camera = {
    x: 30 * 32, y: 30 * 32,
    shakeAmount: 0, shakeDecay: 4,
    shake: function(amount) { this.shakeAmount = Math.max(this.shakeAmount, amount); },
    update: function(targetX, targetY, dt) {
        this.x += (targetX - canvas.width / 2 - this.x) * (dt * 8.0);
        this.y += (targetY - canvas.height / 2 - this.y) * (dt * 8.0);
        if (this.shakeAmount > 0.1) {
            this.x += (Math.random() - 0.5) * this.shakeAmount;
            this.y += (Math.random() - 0.5) * this.shakeAmount;
            this.shakeAmount -= this.shakeDecay * dt * this.shakeAmount;
        } else {
            this.shakeAmount = 0;
        }
    }
};

// -------------------------
// SPRITE GENERATOR
// -------------------------
function drawSprite(char, color, ctx, cam) {
    const screenX = Math.floor(char.x - cam.x);
    const screenY = Math.floor(char.y - cam.y);

    ctx.save();
    ctx.globalAlpha = char.alpha;

    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath(); ctx.ellipse(screenX, screenY+12, 10, 4, 0, 0, Math.PI*2); ctx.fill();

    const breath = Math.sin((GameEngine.globalTime || 0) * 2.5 + char.x * 0.01) * 1;

    ctx.fillStyle = color; ctx.fillRect(screenX-8, screenY-6+breath, 16, 14);
    ctx.fillStyle = '#fce5cd'; ctx.fillRect(screenX-7, screenY-18+breath, 14, 12);
    ctx.fillStyle = color;
    ctx.fillRect(screenX-8, screenY-20+breath, 16, 6);
    ctx.fillRect(screenX-8, screenY-14+breath, 3, 4);
    ctx.fillRect(screenX+5, screenY-14+breath, 3, 4);
    ctx.fillStyle = '#111';
    ctx.fillRect(screenX-4, screenY-13+breath, 2, 3);
    ctx.fillRect(screenX+2, screenY-13+breath, 2, 3);
    ctx.fillStyle = '#222';
    ctx.fillRect(screenX-6, screenY+8, 4, 4);
    ctx.fillRect(screenX+2, screenY+8, 4, 4);

    ctx.restore();
}

// -------------------------
// OBJECTIVE SYSTEM
// -------------------------
const Objectives = {
    current: 0,
    list: [
        { text: "Walk with Alex",            trigger: 'walk_time' },
        { text: "Find the first memory fragment", trigger: 'fragment' },
        { text: "Clear the negative thoughts",    trigger: 'clear_thoughts' },
        { text: "Reach the quiet garden",         trigger: 'reach_garden' },
        { text: "",                               trigger: 'done' }
    ],
    walkTimer: 0,
    alpha: 1,
    fadeTimer: 0,
    transitioning: false,

    advance: function() {
        if (this.current < this.list.length - 1) {
            this.transitioning = true;
            this.fadeTimer = 0;
        }
    },

    update: function(dt) {
        if (this.transitioning) {
            this.fadeTimer += dt;
            if (this.fadeTimer < 0.5) {
                this.alpha = 1 - this.fadeTimer * 2;
            } else if (this.fadeTimer < 0.7) {
                if (this.alpha < 0.01) { this.current++; }
                this.alpha = 0;
            } else {
                this.alpha = Math.min(1, (this.fadeTimer - 0.7) * 2);
                if (this.alpha >= 1) { this.transitioning = false; this.alpha = 1; }
            }
        }

        // Auto-trigger: walk with Alex
        if (this.current === 0 && NPC.active && NPC.phase === 'follow') {
            const speed = Math.hypot(Player.vx, Player.vy);
            if (speed > 10) this.walkTimer += dt;
            if (this.walkTimer > 8) this.advance();
        }
    },

    draw: function(ctx) {
        const obj = this.list[this.current];
        if (!obj || !obj.text) return;
        ctx.save();
        ctx.globalAlpha = this.alpha * 0.85;
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        const w = ctx.measureText(obj.text).width;
        ctx.fillRect(canvas.width/2 - w/2 - 10, 8, w + 20, 16);
        ctx.fillStyle = '#d0d8e8';
        ctx.fillText(obj.text, canvas.width/2, 20);
        ctx.restore();
    }
};

// -------------------------
// MEMORY FRAGMENTS
// -------------------------
const Fragments = {
    items: [
        { x: 28*32, y: 24*32, msg: "I am not what they said.",    collected: false, glowPhase: 0 },
        { x: 32*32, y: 18*32, msg: "I am trying.",                collected: false, glowPhase: Math.PI*0.6 },
        { x: 30*32, y: 11*32, msg: "I deserve kindness.",         collected: false, glowPhase: Math.PI*1.2 }
    ],
    collectCount: 0,
    showMessage: null,
    msgTimer: 0,
    burstParticles: [],

    update: function(dt) {
        // Collection check
        this.items.forEach(f => {
            if (f.collected) return;
            f.glowPhase += dt * 2.5;
            const dist = Math.hypot(Player.x - f.x, Player.y - f.y);
            if (dist < 28) {
                f.collected = true;
                this.collectCount++;
                this.showMessage = f.msg;
                this.msgTimer = 0;
                // Burst particles
                for (let i = 0; i < 15; i++) {
                    const angle = Math.random() * Math.PI * 2;
                    const spd = 30 + Math.random() * 60;
                    this.burstParticles.push({
                        x: f.x, y: f.y,
                        vx: Math.cos(angle) * spd, vy: Math.sin(angle) * spd,
                        life: 1.0, color: `hsl(${200 + Math.random()*60}, 70%, 75%)`
                    });
                }
                // Advance objective
                if (Objectives.current === 1) Objectives.advance();
                // Emotional moment after first fragment
                if (this.collectCount === 1) {
                    setTimeout(() => {
                        AlexAI.forceLine("You're still here… that matters.");
                    }, 2000);
                }
            }
        });

        // Message display timer
        if (this.showMessage) {
            this.msgTimer += dt;
            if (this.msgTimer > 4) this.showMessage = null;
        }

        // Burst particles update
        this.burstParticles.forEach(p => {
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vx *= 0.96; p.vy *= 0.96;
            p.life -= dt * 0.8;
        });
        this.burstParticles = this.burstParticles.filter(p => p.life > 0);
    },

    draw: function(ctx, cam, time) {
        // Draw uncollected fragments
        this.items.forEach(f => {
            if (f.collected) return;
            const sx = Math.floor(f.x - cam.x);
            const sy = Math.floor(f.y - cam.y);
            if (sx < -40 || sx > canvas.width+40 || sy < -40 || sy > canvas.height+40) return;

            const pulse = 0.6 + Math.sin(f.glowPhase) * 0.4;
            // Outer glow
            const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, 30);
            grad.addColorStop(0, `rgba(180, 220, 255, ${0.15 * pulse})`);
            grad.addColorStop(1, 'rgba(180, 220, 255, 0)');
            ctx.fillStyle = grad;
            ctx.fillRect(sx-30, sy-30, 60, 60);
            // Core crystal
            ctx.save();
            ctx.translate(sx, sy);
            ctx.rotate(time * 0.8 + f.glowPhase);
            ctx.fillStyle = `rgba(200, 230, 255, ${0.7 + pulse * 0.3})`;
            ctx.fillRect(-4, -6, 8, 12);
            ctx.fillStyle = `rgba(230, 245, 255, ${0.9})`;
            ctx.fillRect(-2, -4, 4, 8);
            ctx.restore();
            // Pickup prompt
            const dist = Math.hypot(Player.x - f.x, Player.y - f.y);
            if (dist < 50) {
                ctx.save(); ctx.globalAlpha = 0.5;
                ctx.fillStyle = '#fff'; ctx.font = '7px monospace'; ctx.textAlign = 'center';
                ctx.fillText('walk closer', sx, sy + 22);
                ctx.restore();
            }
        });

        // Draw burst particles
        this.burstParticles.forEach(p => {
            const sx = Math.floor(p.x - cam.x);
            const sy = Math.floor(p.y - cam.y);
            ctx.save();
            ctx.globalAlpha = p.life;
            ctx.fillStyle = p.color;
            ctx.fillRect(sx-1, sy-1, 3, 3);
            ctx.restore();
        });

        // Draw collection message
        if (this.showMessage) {
            ctx.save();
            const msgAlpha = this.msgTimer < 0.5 ? this.msgTimer * 2 :
                             this.msgTimer > 3.2 ? Math.max(0, 1 - (this.msgTimer - 3.2) * 2) : 1;
            ctx.globalAlpha = msgAlpha;
            ctx.font = 'bold 12px monospace'; ctx.textAlign = 'center';
            ctx.fillStyle = 'rgba(0,0,0,0.5)';
            const w = ctx.measureText(this.showMessage).width;
            ctx.fillRect(canvas.width/2-w/2-12, canvas.height/2+40, w+24, 22);
            ctx.fillStyle = '#d0e8ff';
            ctx.fillText(this.showMessage, canvas.width/2, canvas.height/2+55);
            // Counter
            ctx.font = '8px monospace';
            ctx.fillStyle = 'rgba(200,220,255,0.6)';
            ctx.fillText(`${this.collectCount}/3 memories`, canvas.width/2, canvas.height/2+70);
            ctx.restore();
        }
    }
};

// -------------------------
// NEGATIVE THOUGHT SYSTEM
// -------------------------
const NegativeThoughts = {
    thoughts: [],
    words: ["useless", "not enough", "failure", "worthless", "give up", "broken"],
    cleared: 0,
    totalSpawned: 0,
    maxActive: 5,
    spawnTimer: 0,
    active: false,

    activate: function() { this.active = true; },

    update: function(dt) {
        if (!this.active) return;

        // Spawning
        this.spawnTimer += dt;
        if (this.spawnTimer > 4 && this.thoughts.length < this.maxActive && this.totalSpawned < 8) {
            this.spawnTimer = 0;
            const angle = Math.random() * Math.PI * 2;
            const dist = 150 + Math.random() * 100;
            this.thoughts.push({
                x: Player.x + Math.cos(angle) * dist,
                y: Player.y + Math.sin(angle) * dist,
                word: this.words[this.totalSpawned % this.words.length],
                alpha: 0, fadeIn: true, dying: false, life: 1
            });
            this.totalSpawned++;
        }

        // Movement & collision
        this.thoughts.forEach(t => {
            if (t.dying) {
                t.life -= dt * 2;
                t.alpha = Math.max(0, t.life);
                return;
            }

            if (t.fadeIn) {
                t.alpha += dt * 0.8;
                if (t.alpha >= 0.8) { t.alpha = 0.8; t.fadeIn = false; }
            }

            // Drift toward player slowly
            const dx = Player.x - t.x;
            const dy = Player.y - t.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 5) {
                t.x += (dx / dist) * 15 * dt;
                t.y += (dy / dist) * 15 * dt;
            }

            // Player contact
            if (dist < 20) {
                t.dying = true;
                this.cleared++;
                Camera.shake(6);
                AlexAI.forceLine("Those aren't yours… let them go.");
                // Check if all cleared
                if (this.cleared >= this.totalSpawned && this.totalSpawned >= 5) {
                    if (Objectives.current === 2) Objectives.advance();
                }
            }
        });

        this.thoughts = this.thoughts.filter(t => t.alpha > 0 || !t.dying || t.life > 0);
    },

    draw: function(ctx, cam, time) {
        this.thoughts.forEach(t => {
            if (t.alpha <= 0) return;
            const sx = Math.floor(t.x - cam.x);
            const sy = Math.floor(t.y - cam.y);
            if (sx < -60 || sx > canvas.width+60 || sy < -40 || sy > canvas.height+40) return;

            ctx.save();
            ctx.globalAlpha = t.alpha;
            const wobble = Math.sin(time * 2 + t.x * 0.1) * 3;
            // Dark aura
            const grad = ctx.createRadialGradient(sx, sy + wobble, 0, sx, sy + wobble, 25);
            grad.addColorStop(0, 'rgba(60, 0, 30, 0.3)');
            grad.addColorStop(1, 'rgba(60, 0, 30, 0)');
            ctx.fillStyle = grad;
            ctx.fillRect(sx-25, sy-25+wobble, 50, 50);
            // Text
            ctx.font = 'italic 8px monospace';
            ctx.textAlign = 'center';
            ctx.fillStyle = `rgba(200, 80, 100, ${t.alpha})`;
            ctx.fillText(t.word, sx, sy + wobble);
            ctx.restore();
        });
    }
};

// -------------------------
// ALEX AI (UPGRADED)
// -------------------------
const AlexAI = {
    contextTimer: 0,
    lastContext: '',
    cooldown: 0,
    forcedLine: null,
    forcedTimer: 0,

    forceLine: function(line) {
        this.forcedLine = line;
        this.forcedTimer = 0;
        DialogueSystem.showLine(line);
    },

    update: function(dt) {
        if (!NPC.active || NPC.alpha < 1) return;
        this.cooldown -= dt;
        
        // Forced dialogue display
        if (this.forcedLine) {
            this.forcedTimer += dt;
            if (this.forcedTimer > 4) {
                DialogueSystem.fadeOut(dt);
                if (!DialogueSystem.active) this.forcedLine = null;
            }
            return;
        }

        if (this.cooldown > 0 || DialogueSystem.active) return;

        // Context detection
        let context = 'idle';
        const playerSpeed = Math.hypot(Player.vx, Player.vy);

        // Near fragment?
        Fragments.items.forEach(f => {
            if (!f.collected && Math.hypot(Player.x - f.x, Player.y - f.y) < 80) {
                context = 'near_fragment';
            }
        });

        // Near negative thoughts?
        NegativeThoughts.thoughts.forEach(t => {
            if (!t.dying && Math.hypot(Player.x - t.x, Player.y - t.y) < 80) {
                context = 'near_negative';
            }
        });

        // Near garden?
        if (Math.hypot(Player.x - 30*32, Player.y - 8*32) < 100) {
            context = 'near_garden';
        }

        // Idle check
        if (playerSpeed < 3 && context === 'idle') {
            this.contextTimer += dt;
            if (this.contextTimer > 12) {
                context = 'long_idle';
            }
        } else {
            this.contextTimer = 0;
        }

        if (context === this.lastContext && context !== 'long_idle') return;

        const lines = {
            'near_fragment': "Try picking that up.",
            'near_negative': "Ignore them. Stay with me.",
            'near_garden': "I'm not going anywhere.",
            'long_idle': "You don't have to rush."
        };

        if (lines[context]) {
            this.forceLine(lines[context]);
            this.cooldown = 15;
            this.lastContext = context;
            if (context === 'long_idle') this.contextTimer = 0;
        }
    }
};

// -------------------------
// PLAYER SYSTEM (AVA)
// -------------------------
const Player = {
    x: 30 * 32, y: 30 * 32, vx: 0, vy: 0, alpha: 1,
    color: '#a0a3d4', accel: 450, maxSpeed: 70, friction: 6,
    totalDistanceMoved: 0,

    update: function(dt) {
        let inputX = 0, inputY = 0;
        if (keys.ArrowLeft || keys.KeyA || keys.a) inputX -= 1;
        if (keys.ArrowRight || keys.KeyD || keys.d) inputX += 1;
        if (keys.ArrowUp || keys.KeyW || keys.w) inputY -= 1;
        if (keys.ArrowDown || keys.KeyS || keys.s) inputY += 1;
        if (Math.hypot(inputX, inputY) > 1) {
            const len = Math.hypot(inputX, inputY);
            inputX /= len; inputY /= len;
        }

        this.vx += inputX * this.accel * dt;
        this.vy += inputY * this.accel * dt;
        this.vx -= this.vx * this.friction * dt;
        this.vy -= this.vy * this.friction * dt;

        const speed = Math.hypot(this.vx, this.vy);
        if (speed > this.maxSpeed) {
            this.vx = (this.vx / speed) * this.maxSpeed;
            this.vy = (this.vy / speed) * this.maxSpeed;
        }

        const prevX = this.x, prevY = this.y;
        this.x += this.vx * dt;
        this.y += this.vy * dt;

        const limitBound = TileMap.cols * TileMap.tileSize;
        this.x = Math.max(32, Math.min(limitBound - 32, this.x));
        this.y = Math.max(32, Math.min(limitBound - 32, this.y));
        this.totalDistanceMoved += Math.hypot(this.x - prevX, this.y - prevY);
    },
    draw: function(ctx, cam) { drawSprite(this, this.color, ctx, cam); }
};

// -------------------------
// DIALOGUE SYSTEM
// -------------------------
const DialogueSystem = {
    currentLine: "", displayedText: "", timer: 0, charIdx: 0, alpha: 0, active: false,

    showLine: function(line) {
        this.currentLine = line; this.displayedText = ""; this.charIdx = 0;
        this.timer = 0; this.active = true; this.alpha = 1;
    },
    fadeOut: function(dt) {
        if (this.alpha > 0) this.alpha = Math.max(0, this.alpha - dt * 2.5);
        if (this.alpha === 0) this.active = false;
    },
    isFullyTyped: function() { return this.displayedText === this.currentLine; },
    update: function(dt) {
        if (!this.active || this.alpha < 1) return;
        if (this.charIdx < this.currentLine.length) {
            this.timer += dt;
            if (this.timer > 0.04) {
                this.charIdx++;
                this.displayedText = this.currentLine.substring(0, this.charIdx);
                this.timer = 0;
            }
        }
    },
    draw: function(ctx, x, y, cam, tOffset) {
        if (!this.active && this.alpha <= 0) return;
        ctx.save();
        ctx.font = "bold 10px monospace"; ctx.textAlign = "center";
        const fOffset = Math.sin(tOffset * 1.5) * 3;
        const sx = Math.floor(x - cam.x);
        const sy = Math.floor(y - cam.y - 32 + fOffset);
        const width = ctx.measureText(this.displayedText).width;
        if (width > 0 && this.alpha > 0) {
            ctx.fillStyle = `rgba(0, 0, 0, ${this.alpha * 0.7})`;
            ctx.fillRect(sx - width/2 - 8, sy - 12, width + 16, 18);
            ctx.strokeStyle = `rgba(100, 110, 140, ${this.alpha * 0.4})`;
            ctx.strokeRect(sx - width/2 - 8, sy - 12, width + 16, 18);
        }
        ctx.fillStyle = `rgba(255, 255, 255, ${this.alpha})`;
        ctx.fillText(this.displayedText, sx, sy + 2);
        ctx.restore();
    }
};

// -------------------------
// NPC SYSTEM (ALEX)
// -------------------------
const NPC = {
    active: false, x: 0, y: 0, color: '#7b9ebd', alpha: 0,
    phase: 'waiting', phaseTimer: 0,

    update: function(dt, globalTime, targetPlay) {
        if (this.phase === 'waiting') {
            if (globalTime > 3) {
                this.active = true; this.phase = 'fade_in';
                this.x = targetPlay.x + 60; this.y = targetPlay.y - 40;
            }
            return;
        }

        if (this.phase === 'fade_in') {
            this.alpha += dt * 0.5;
            if (this.alpha >= 1) { this.alpha = 1; this.phase = 'follow'; }
        }

        // Keep polite distance (40px gap)
        const diffX = targetPlay.x - this.x;
        const diffY = targetPlay.y - this.y;
        const dist = Math.hypot(diffX, diffY);
        const targetDist = 40;
        if (dist > targetDist) {
            const moveSpeed = dt * 1.5;
            this.x += diffX * moveSpeed;
            this.y += diffY * moveSpeed;
        } else if (dist < targetDist * 0.6) {
            // Push away slightly if too close
            this.x -= diffX * dt * 0.5;
            this.y -= diffY * dt * 0.5;
        }
    },
    draw: function(ctx, cam) {
        if (this.active && this.alpha > 0) drawSprite(this, this.color, ctx, cam);
    }
};

// -------------------------
// GAME ENGINE
// -------------------------
const GameEngine = {
    particles: [], lastTime: 0, globalTime: 0,
    gardenReached: false,
    endScreenAlpha: 0,
    endTriggered: false,

    init: function() {
        for (let i = 0; i < 60; i++) this.particles.push({
            x: Math.random()*3000 - 500, y: Math.random()*3000 - 500,
            vx: (Math.random()-0.5)*4, vy: (Math.random()-0.5)*4,
            sz: Math.random()*1.0+0.5, alph: Math.random()*0.4+0.1,
            ph: Math.random()*Math.PI*2
        });
        requestAnimationFrame(t => this.loop(t));
    },

    attemptInteraction: function() {
        // NPC interaction
        const npcDist = Math.hypot(Player.x - NPC.x, Player.y - NPC.y);
        if (npcDist < 60 && NPC.active && NPC.alpha >= 1) {
            if (NPC.phase === 'follow' && !DialogueSystem.active) {
                AlexAI.forceLine("I'm glad we're walking together.");
            }
        }
        // Bench interaction
        WorldObjects.objects.forEach(obj => {
            if (obj.type !== 'bench' || obj.interacted) return;
            const d = Math.hypot(Player.x - obj.x, Player.y - obj.y);
            if (d < 45) {
                obj.interacted = true;
                DialogueSystem.showLine(obj.message);
            }
        });
    },

    update: function(dt) {
        this.globalTime += dt;
        Player.update(dt);
        Camera.update(Player.x, Player.y, dt);
        NPC.update(dt, this.globalTime, Player);
        DialogueSystem.update(dt);
        Objectives.update(dt);
        Fragments.update(dt);
        AlexAI.update(dt);

        // Activate negative thoughts after collecting first fragment
        if (Fragments.collectCount >= 1 && !NegativeThoughts.active && Objectives.current >= 2) {
            NegativeThoughts.activate();
        }
        NegativeThoughts.update(dt);

        // Garden reached check
        if (!this.gardenReached && Math.hypot(Player.x - 30*32, Player.y - 8*32) < 60) {
            if (Objectives.current === 3) {
                this.gardenReached = true;
                Objectives.advance();
                setTimeout(() => {
                    AlexAI.forceLine("I'm not going anywhere.");
                }, 1500);
                setTimeout(() => {
                    this.endTriggered = true;
                }, 6000);
            }
        }

        // End screen fade
        if (this.endTriggered) {
            this.endScreenAlpha = Math.min(1, this.endScreenAlpha + dt * 0.3);
        }

        // Particles
        this.particles.forEach(p => {
            p.x += p.vx * dt; p.y += p.vy * dt; p.ph += dt * 1.5;
            const b = 200;
            if (p.x < Camera.x - b) p.x += canvas.width + 2*b;
            if (p.x > Camera.x + canvas.width + b) p.x -= canvas.width + 2*b;
            if (p.y < Camera.y - b) p.y += canvas.height + 2*b;
            if (p.y > Camera.y + canvas.height + b) p.y -= canvas.height + 2*b;
        });
    },

    draw: function() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // 1. World Tiles
        TileMap.draw(ctx, Camera);

        // 2. Light spots (under entities)
        WorldObjects.objects.filter(o => o.type === 'light').forEach(o => {
            const sx = Math.floor(o.x - Camera.x);
            const sy = Math.floor(o.y - Camera.y);
            if (sx < -100 || sx > canvas.width+100 || sy < -100 || sy > canvas.height+100) return;
            const pulse = 0.5 + Math.sin(this.globalTime * 1.2 + o.x * 0.02) * 0.15;
            const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, o.radius);
            grad.addColorStop(0, `rgba(255, 240, 200, ${0.07 * pulse})`);
            grad.addColorStop(1, 'rgba(255, 220, 160, 0)');
            ctx.fillStyle = grad;
            ctx.fillRect(sx - o.radius, sy - o.radius, o.radius*2, o.radius*2);
        });

        // 3. Fragments (ground layer)
        Fragments.draw(ctx, Camera, this.globalTime);

        // 4. Y-Sorted Entities (player, npc, trees, benches)
        let ents = [];
        ents.push({ y: Player.y, draw: () => Player.draw(ctx, Camera) });
        if (NPC.active && NPC.alpha > 0) {
            ents.push({ y: NPC.y, draw: () => NPC.draw(ctx, Camera) });
        }
        WorldObjects.objects.filter(o => o.type === 'tree' || o.type === 'bench').forEach(o => {
            ents.push({
                y: o.y,
                draw: () => {
                    const sx = Math.floor(o.x - Camera.x);
                    const sy = Math.floor(o.y - Camera.y);
                    if (sx < -40 || sx > canvas.width+40 || sy < -40 || sy > canvas.height+40) return;
                    if (o.type === 'tree') {
                        ctx.fillStyle = '#1a1410'; ctx.fillRect(sx-3,sy-8,6,20);
                        const sway = Math.sin(this.globalTime*0.8 + o.x*0.01)*2;
                        ctx.fillStyle = '#0e1e14';
                        ctx.beginPath(); ctx.arc(sx+sway,sy-18,14,0,Math.PI*2); ctx.fill();
                        ctx.fillStyle = '#132a1a';
                        ctx.beginPath(); ctx.arc(sx-4+sway,sy-14,10,0,Math.PI*2); ctx.fill();
                        ctx.fillStyle = 'rgba(0,0,0,0.3)';
                        ctx.beginPath(); ctx.ellipse(sx,sy+12,12,4,0,0,Math.PI*2); ctx.fill();
                    } else if (o.type === 'bench') {
                        ctx.fillStyle = '#3d2e22'; ctx.fillRect(sx-12,sy-2,24,6);
                        ctx.fillStyle = '#2a1e16';
                        ctx.fillRect(sx-10,sy+4,3,6); ctx.fillRect(sx+7,sy+4,3,6);
                        ctx.fillRect(sx-12,sy-6,2,8); ctx.fillRect(sx+10,sy-6,2,8);
                        ctx.fillRect(sx-12,sy-6,24,2);
                        if (!o.interacted) {
                            const dist = Math.hypot(Player.x - o.x, Player.y - o.y);
                            if (dist < 50) {
                                ctx.save(); ctx.globalAlpha = 0.6;
                                ctx.fillStyle='#fff'; ctx.font='7px monospace'; ctx.textAlign='center';
                                ctx.fillText('[SPACE]', sx, sy-14);
                                ctx.restore();
                            }
                        }
                    }
                }
            });
        });
        ents.sort((a, b) => a.y - b.y).forEach(e => e.draw());

        // 5. Negative thoughts (over entities)
        NegativeThoughts.draw(ctx, Camera, this.globalTime);

        // 6. Particles overlay
        ctx.save();
        this.particles.forEach(p => {
            const sx = Math.floor(p.x - Camera.x);
            const sy = Math.floor(p.y - Camera.y);
            if (sx >= -5 && sx <= canvas.width+5 && sy >= -5 && sy <= canvas.height+5) {
                const pulse = (Math.sin(p.ph)+1.2)/2.2;
                ctx.fillStyle = `rgba(180, 200, 255, ${p.alph * pulse})`;
                ctx.fillRect(sx, sy, p.sz, p.sz);
            }
        });
        ctx.restore();

        // 7. Dialogue above NPC
        if (NPC.active && NPC.alpha > 0) {
            DialogueSystem.draw(ctx, NPC.x, NPC.y, Camera, this.globalTime);
        }

        // 8. HUD: Objectives + Fragment counter
        Objectives.draw(ctx);
        if (Fragments.collectCount > 0 && !Fragments.showMessage) {
            ctx.save();
            ctx.globalAlpha = 0.5;
            ctx.font = '8px monospace'; ctx.textAlign = 'right';
            ctx.fillStyle = '#a0b8d0';
            ctx.fillText(`memories: ${Fragments.collectCount}/3`, canvas.width - 12, 20);
            ctx.restore();
        }

        // 9. Interaction hint
        if (NPC.active && NPC.alpha >= 1) {
            const d = Math.hypot(Player.x - NPC.x, Player.y - NPC.y);
            if (d < 55 && !DialogueSystem.active) {
                ctx.save(); ctx.globalAlpha = 0.5;
                ctx.font = '7px monospace'; ctx.textAlign = 'center';
                ctx.fillStyle = '#fff';
                const sx = Math.floor(NPC.x - Camera.x);
                const sy = Math.floor(NPC.y - Camera.y);
                ctx.fillText('[SPACE] talk', sx, sy + 24);
                ctx.restore();
            }
        }

        // 10. End screen
        if (this.endScreenAlpha > 0) {
            ctx.save();
            ctx.globalAlpha = this.endScreenAlpha;
            ctx.fillStyle = '#020308';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            if (this.endScreenAlpha > 0.6) {
                ctx.globalAlpha = Math.min(1, (this.endScreenAlpha - 0.6) * 2.5);
                ctx.font = 'bold 16px monospace'; ctx.textAlign = 'center';
                ctx.fillStyle = '#8090b0';
                ctx.fillText("Ava's Quiet Garden", canvas.width/2, canvas.height/2 - 20);
                ctx.font = '10px monospace';
                ctx.fillStyle = '#506080';
                ctx.fillText("Chapter 1 Complete", canvas.width/2, canvas.height/2 + 10);
                ctx.font = '8px monospace';
                ctx.fillStyle = '#405060';
                ctx.fillText(`Memories found: ${Fragments.collectCount}/3`, canvas.width/2, canvas.height/2 + 35);
            }
            ctx.restore();
        }
    },

    loop: function(timestamp) {
        if (!this.lastTime) this.lastTime = timestamp;
        const dt = (timestamp - this.lastTime) / 1000;
        this.lastTime = timestamp;

        this.update(Math.min(dt, 0.05));
        this.draw();

        requestAnimationFrame(t => this.loop(t));
    }
};

GameEngine.init();
