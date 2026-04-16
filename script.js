// ============================================================
// AVA AND ALEX — CHAPTERS 1 & 2
// Engine: Pure HTML5 Canvas | Desktop Web
// Polished emotional experience
// ============================================================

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

window.addEventListener('keyup', e => { keys[e.key] = false; keys[e.code] = false; });
window.addEventListener('keydown', e => {
    keys[e.key] = true; keys[e.code] = true;
    if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        Scene.onInteract();
    }
});

// -------------------------
// AUDIO SYSTEM
// -------------------------
const Audio_ = {
    ctx: null, started: false,
    init() {
        try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); }
        catch(e) {}
    },
    startDrone() {
        if (this.started || !this.ctx) return;
        this.started = true;
        if (this.ctx.state === 'suspended') this.ctx.resume();
        // Deep ambient drone — two detuned sines + filtered noise
        const o1 = this.ctx.createOscillator();
        const o2 = this.ctx.createOscillator();
        const o3 = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        o1.type = 'sine'; o1.frequency.value = 82;
        o2.type = 'sine'; o2.frequency.value = 123.5;
        o3.type = 'triangle'; o3.frequency.value = 165;
        gain.gain.value = 0;
        gain.gain.setTargetAtTime(0.025, this.ctx.currentTime, 4);
        [o1,o2,o3].forEach(o => { o.connect(gain); o.start(); });
        gain.connect(this.ctx.destination);
        // Slow drift
        o1.frequency.setTargetAtTime(80, this.ctx.currentTime + 10, 15);
        o2.frequency.setTargetAtTime(126, this.ctx.currentTime + 12, 18);
    },
    playSFX(type) {
        if (!this.ctx || !this.started) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.connect(g); g.connect(this.ctx.destination);
        switch(type) {
            case 'interact':
                osc.type = 'sine'; osc.frequency.value = 440;
                g.gain.setValueAtTime(0.06, this.ctx.currentTime);
                g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.12);
                osc.start(); osc.stop(this.ctx.currentTime + 0.12);
                break;
            case 'hold': // warm tone for hand-holding
                osc.type = 'sine'; osc.frequency.value = 330;
                g.gain.setValueAtTime(0.05, this.ctx.currentTime);
                g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.5);
                osc.frequency.setTargetAtTime(440, this.ctx.currentTime, 0.2);
                osc.start(); osc.stop(this.ctx.currentTime + 0.5);
                // Second harmonic
                const o2 = this.ctx.createOscillator();
                const g2 = this.ctx.createGain();
                o2.connect(g2); g2.connect(this.ctx.destination);
                o2.type = 'sine'; o2.frequency.value = 550;
                g2.gain.setValueAtTime(0.025, this.ctx.currentTime + 0.05);
                g2.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.4);
                o2.start(this.ctx.currentTime + 0.05); o2.stop(this.ctx.currentTime + 0.4);
                break;
        }
    }
};
Audio_.init();

// -------------------------
// SEEDED HASH (consistent tile details)
// -------------------------
function tileHash(r, c) { return ((r * 73856093) ^ (c * 19349663)) & 0x7fffffff; }

// -------------------------
// MAP — Dark clearing (Ch1) + Fog path (Ch2)
// -------------------------
const TileMap = {
    cols: 40, rows: 60, tileSize: 32, grid: [],

    init() {
        for (let r = 0; r < this.rows; r++) {
            const row = [];
            for (let c = 0; c < this.cols; c++) {
                // Chapter 1 area (rows 15-40) — dark clearing
                const dist = Math.hypot(r - 20, c - 20);
                if (r >= 15) {
                    if (dist < 4) row.push(1);       // dirt clearing
                    else if (dist < 7) row.push(0);  // grass ring
                    else if (dist < 9 && Math.random() < 0.15) row.push(3); // scattered fog
                    else if (dist < 9) row.push(0);  // grass
                    else row.push(2);                 // dark forest
                }
                // Chapter 2 area (rows 0-14) — fog path
                else {
                    const pathDist = Math.abs(c - 20);
                    if (pathDist <= 2) row.push(4);       // fog path (stone)
                    else if (pathDist <= 4) row.push(5);  // fog grass
                    else if (pathDist <= 6) row.push(3);  // fog patch
                    else row.push(6);                     // dense fog forest
                }
            }
            this.grid.push(row);
        }
        // Carve path connecting clearing to fog path
        for (let r = 12; r < 20; r++) {
            this.grid[r][20] = r < 15 ? 4 : 1;
            this.grid[r][19] = r < 15 ? 4 : 1;
        }
    },

    draw(ctx, cam) {
        const sC = Math.max(0, Math.floor(cam.x / 32));
        const eC = Math.min(this.cols, Math.ceil((cam.x + canvas.width) / 32));
        const sR = Math.max(0, Math.floor(cam.y / 32));
        const eR = Math.min(this.rows, Math.ceil((cam.y + canvas.height) / 32));
        const t = Engine.time || 0;

        for (let r = sR; r < eR; r++) {
            for (let c = sC; c < eC; c++) {
                const tile = this.grid[r][c];
                const vx = Math.floor(c * 32 - cam.x);
                const vy = Math.floor(r * 32 - cam.y);
                const h = tileHash(r, c);

                switch (tile) {
                    case 0: // Grass
                        ctx.fillStyle = '#1a2b24'; ctx.fillRect(vx, vy, 32, 32);
                        ctx.fillStyle = (h%7 < 2) ? '#162420' : '#1e302a';
                        ctx.fillRect(vx+(h%8), vy+(h%6), 16, 16);
                        ctx.fillStyle = '#243d32';
                        if (h%5===0) { ctx.fillRect(vx+6,vy+10,1,5); ctx.fillRect(vx+8,vy+8,1,6); ctx.fillRect(vx+10,vy+11,1,4); }
                        if (h%5===1) { ctx.fillRect(vx+18,vy+14,1,5); ctx.fillRect(vx+20,vy+12,1,6); }
                        if (h%5===2) { ctx.fillRect(vx+24,vy+6,1,4); ctx.fillRect(vx+26,vy+8,1,5); }
                        if (h%23===0) { ctx.fillStyle='#5a4a6a'; ctx.fillRect(vx+14,vy+18,2,2); }
                        if (h%11===0) { ctx.fillStyle='#2a3630'; ctx.fillRect(vx+4,vy+26,3,2); }
                        break;

                    case 1: // Dirt clearing
                        ctx.fillStyle = '#2e2420'; ctx.fillRect(vx, vy, 32, 32);
                        ctx.fillStyle = '#281e1a';
                        ctx.fillRect(vx+(h%12), vy+(h%10), 10, 8);
                        ctx.fillStyle = '#342a24';
                        ctx.fillRect(vx+((h>>4)%10)+4, vy+((h>>3)%8)+6, 12, 10);
                        ctx.fillStyle = '#3e3430';
                        if (h%7===0) { ctx.fillRect(vx+8,vy+12,3,2); ctx.fillRect(vx+20,vy+22,2,2); }
                        ctx.fillStyle = '#1e1814';
                        if (h%13===0) { ctx.fillRect(vx+10,vy+16,8,1); ctx.fillRect(vx+16,vy+16,1,6); }
                        break;

                    case 2: // Dark forest
                        ctx.fillStyle = '#060810'; ctx.fillRect(vx, vy, 32, 32);
                        ctx.fillStyle = '#0a0c14';
                        ctx.fillRect(vx+(h%6), vy+(h%8), 18, 14);
                        ctx.fillStyle = '#0c1018';
                        if (h%4===0) ctx.fillRect(vx+10,vy+20,4,2);
                        ctx.fillStyle = '#101420';
                        if (h%6===0) { ctx.fillRect(vx,vy+24,12,2); ctx.fillRect(vx+10,vy+22,2,4); }
                        ctx.fillStyle = '#040608';
                        ctx.beginPath(); ctx.arc(vx+16+(h%6-3), vy+12, 12+(h%4), 0, Math.PI*2); ctx.fill();
                        break;

                    case 3: // Fog patch
                        ctx.fillStyle = '#181e26'; ctx.fillRect(vx, vy, 32, 32);
                        ctx.fillStyle = '#1c2230';
                        ctx.fillRect(vx+(h%8), vy+(h%6), 16, 16);
                        const fa = 0.03 + Math.sin((r+c)*0.5 + t*0.6) * 0.02;
                        ctx.fillStyle = `rgba(140,155,180,${fa})`;
                        ctx.fillRect(vx, vy, 32, 32);
                        break;

                    case 4: // Fog path (stone)
                        ctx.fillStyle = '#2a2e34'; ctx.fillRect(vx, vy, 32, 32);
                        ctx.fillStyle = '#343840';
                        ctx.fillRect(vx+(h%6)+2, vy+(h%4)+2, 12, 10);
                        ctx.fillRect(vx+((h>>3)%6)+14, vy+((h>>2)%4)+14, 10, 8);
                        ctx.fillStyle = '#1e2228';
                        if (h%5===0) { ctx.fillRect(vx+8,vy+14,10,1); }
                        if (h%7===0) { ctx.fillRect(vx+4,vy+24,6,1); }
                        // Moss on stones
                        ctx.fillStyle = '#1e3028';
                        if (h%9===0) { ctx.fillRect(vx+16,vy+12,4,2); }
                        break;

                    case 5: // Fog grass
                        ctx.fillStyle = '#1e2a28'; ctx.fillRect(vx, vy, 32, 32);
                        ctx.fillStyle = '#223430';
                        ctx.fillRect(vx+(h%10), vy+(h%8), 14, 12);
                        ctx.fillStyle = '#2a4038';
                        if (h%4===0) { ctx.fillRect(vx+8,vy+6,1,6); ctx.fillRect(vx+12,vy+8,1,5); }
                        if (h%6===0) { ctx.fillRect(vx+22,vy+18,1,4); ctx.fillRect(vx+24,vy+16,1,5); }
                        // Small fog
                        const fg = 0.02 + Math.sin((r+c)*0.7+t*0.5)*0.015;
                        ctx.fillStyle = `rgba(120,140,160,${fg})`;
                        ctx.fillRect(vx, vy, 32, 32);
                        break;

                    case 6: // Dense fog forest
                        ctx.fillStyle = '#0a0e16'; ctx.fillRect(vx, vy, 32, 32);
                        ctx.fillStyle = '#0e1220';
                        ctx.fillRect(vx+(h%8), vy+(h%6), 16, 14);
                        // Fog overlay
                        const ff = 0.04 + Math.sin((r*1.3+c*0.9)+t*0.4)*0.025;
                        ctx.fillStyle = `rgba(100,115,140,${ff})`;
                        ctx.fillRect(vx, vy, 32, 32);
                        // Dark trunks
                        ctx.fillStyle = '#080a12';
                        ctx.fillRect(vx+14+(h%6), vy, 4, 32);
                        break;
                }
            }
        }
    }
};
TileMap.init();

// -------------------------
// WORLD OBJECTS — sparse, dark, intimate
// -------------------------
const WorldObjects = {
    objects: [],

    init() {
        // ---- Chapter 1: Trees ringing the clearing ----
        const treeSpots = [
            [16,17],[24,17],[15,20],[25,20],[16,23],[24,23],
            [17,15],[23,15],[14,19],[26,19],[17,25],[23,25],
            [13,17],[27,17],[13,23],[27,23],[19,14],[21,14],
            [15,26],[25,26],[18,27],[22,27]
        ];
        treeSpots.forEach(([c,r]) => {
            this.objects.push({ type: 'tree', x: c*32, y: r*32, variant: (c*7+r*11)%3 });
        });
        // Ch1 Rocks
        [[18,18],[22,22],[21,19],[19,21]].forEach(([c,r]) => {
            this.objects.push({ type: 'rock', x: c*32+8, y: r*32+12, size: 0.5+((c*r)%3)*0.2 });
        });
        // Ch1 Light spots
        this.objects.push({ type: 'light', x: 20*32, y: 20*32, radius: 70 });
        this.objects.push({ type: 'light', x: 19*32, y: 18*32, radius: 45 });

        // ---- Chapter 2: Fog path objects ----
        // Fog trees along the path edges
        const fogTreeSpots = [
            [16,3],[24,3],[15,6],[25,6],[16,9],[24,9],
            [17,1],[23,1],[14,5],[26,5],[17,8],[23,8],
            [15,11],[25,11],[27,7],[13,7],[14,2],[26,2],
            [16,13],[24,13]
        ];
        fogTreeSpots.forEach(([c,r]) => {
            this.objects.push({ type: 'fog_tree', x: c*32, y: r*32, variant: (c*3+r*7)%3 });
        });
        // Fog rocks
        [[18,4],[22,7],[19,10],[21,2]].forEach(([c,r]) => {
            this.objects.push({ type: 'rock', x: c*32+8, y: r*32+12, size: 0.4+((c+r)%3)*0.15 });
        });
        // Fog light spots (slightly brighter than ch1)
        this.objects.push({ type: 'light', x: 20*32, y: 6*32, radius: 80 });
        this.objects.push({ type: 'light', x: 19*32, y: 10*32, radius: 55 });
        this.objects.push({ type: 'light', x: 21*32, y: 3*32, radius: 50 });
    },

    drawLights(ctx, cam, time) {
        this.objects.filter(o => o.type === 'light').forEach(o => {
            const sx = Math.floor(o.x - cam.x);
            const sy = Math.floor(o.y - cam.y);
            if (sx < -120 || sx > canvas.width+120 || sy < -120 || sy > canvas.height+120) return;
            const pulse = 0.5 + Math.sin(time*0.8 + o.x*0.02) * 0.12;
            const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, o.radius);
            grad.addColorStop(0, `rgba(255,240,210,${0.04*pulse})`);
            grad.addColorStop(1, 'rgba(255,220,160,0)');
            ctx.fillStyle = grad;
            ctx.fillRect(sx-o.radius, sy-o.radius, o.radius*2, o.radius*2);
        });
    },

    getYSortable() { return this.objects.filter(o => o.type !== 'light'); },

    drawObject(ctx, obj, sx, sy, time) {
        const sway = Math.sin(time*0.8 + (obj.x||0)*0.01) * 2;
        switch(obj.type) {
            case 'tree':
                ctx.fillStyle = 'rgba(0,0,0,0.35)';
                ctx.beginPath(); ctx.ellipse(sx,sy+14,14,5,0,0,Math.PI*2); ctx.fill();
                ctx.fillStyle = '#14100c';
                ctx.fillRect(sx-4,sy-12,8,26);
                ctx.fillStyle = '#100c08';
                ctx.fillRect(sx-3,sy-8,2,18); ctx.fillRect(sx+2,sy-6,2,14);
                ctx.fillRect(sx-8,sy-6,6,2); ctx.fillRect(sx+3,sy-10,7,2);
                ctx.fillStyle = '#0c1a12';
                ctx.beginPath(); ctx.arc(sx+sway,sy-20,16,0,Math.PI*2); ctx.fill();
                ctx.fillStyle = '#0e2016';
                ctx.beginPath(); ctx.arc(sx-5+sway,sy-16,12,0,Math.PI*2); ctx.fill();
                ctx.fillStyle = '#10241a';
                ctx.beginPath(); ctx.arc(sx+6+sway,sy-14,10,0,Math.PI*2); ctx.fill();
                ctx.fillStyle = 'rgba(100,140,120,0.12)';
                ctx.fillRect(sx-2+sway,sy-24,2,2); ctx.fillRect(sx+4+sway,sy-18,2,2);
                break;

            case 'fog_tree': // Lighter, mistier trees for fog path
                ctx.fillStyle = 'rgba(0,0,0,0.2)';
                ctx.beginPath(); ctx.ellipse(sx,sy+14,12,4,0,0,Math.PI*2); ctx.fill();
                ctx.fillStyle = '#1a1814';
                ctx.fillRect(sx-3,sy-10,6,24);
                ctx.fillStyle = '#14120e';
                ctx.fillRect(sx-2,sy-6,2,16); ctx.fillRect(sx+1,sy-4,2,12);
                ctx.fillRect(sx-6,sy-4,5,2); ctx.fillRect(sx+2,sy-8,6,2);
                ctx.fillStyle = '#182e28';
                ctx.beginPath(); ctx.arc(sx+sway,sy-18,14,0,Math.PI*2); ctx.fill();
                ctx.fillStyle = '#1c3830';
                ctx.beginPath(); ctx.arc(sx-4+sway,sy-14,10,0,Math.PI*2); ctx.fill();
                ctx.fillStyle = '#20403a';
                ctx.beginPath(); ctx.arc(sx+5+sway,sy-12,8,0,Math.PI*2); ctx.fill();
                // Fog wisps clinging to trees
                ctx.fillStyle = `rgba(130,145,170,${0.06 + Math.sin(time*0.6+obj.x*0.03)*0.03})`;
                ctx.beginPath(); ctx.arc(sx+sway*0.5,sy-6,18,0,Math.PI*2); ctx.fill();
                break;

            case 'rock':
                const sz = obj.size || 1;
                ctx.fillStyle = 'rgba(0,0,0,0.25)';
                ctx.beginPath(); ctx.ellipse(sx,sy+6*sz,8*sz,3*sz,0,0,Math.PI*2); ctx.fill();
                ctx.fillStyle = '#2a2826'; ctx.fillRect(sx-7*sz,sy-4*sz,14*sz,10*sz);
                ctx.fillStyle = '#343230'; ctx.fillRect(sx-5*sz,sy-6*sz,10*sz,8*sz);
                ctx.fillStyle = '#3e3c38'; ctx.fillRect(sx-4*sz,sy-5*sz,6*sz,2);
                ctx.fillStyle = '#1e2e22'; ctx.fillRect(sx-3*sz,sy+2*sz,4*sz,2);
                break;
        }
    },

    // Fog overlay for Chapter 2 area
    drawFog(ctx, cam, time) {
        if (Scene.chapter < 2) return;
        ctx.save();
        const fogAlpha = Scene.chapter >= 2 ? 0.10 : 0;
        ctx.globalAlpha = fogAlpha;
        for (let i = 0; i < 10; i++) {
            const fx = 300 + Math.sin(time*0.15 + i*1.7) * 400 - cam.x * 0.3;
            const fy = 80 + Math.cos(time*0.12 + i*2.1) * 250 - cam.y * 0.3;
            const size = 90 + Math.sin(i*2.7)*30;
            const grad = ctx.createRadialGradient(fx,fy,0,fx,fy,size);
            grad.addColorStop(0, 'rgba(130,145,170,0.2)');
            grad.addColorStop(1, 'rgba(130,145,170,0)');
            ctx.fillStyle = grad;
            ctx.fillRect(fx-size, fy-size, size*2, size*2);
        }
        ctx.restore();
    }
};
WorldObjects.init();

// -------------------------
// CAMERA (with emotional zoom)
// -------------------------
const Camera = {
    x: 20*32, y: 20*32,
    shakeAmount: 0, shakeDecay: 4,
    zoom: 1.0, targetZoom: 1.0,
    shake(amt) { this.shakeAmount = Math.max(this.shakeAmount, amt); },
    update(targetX, targetY, dt) {
        this.zoom += (this.targetZoom - this.zoom) * dt * 1.5;
        this.x += (targetX - canvas.width/(2*this.zoom) - this.x) * dt * 4.0;
        this.y += (targetY - canvas.height/(2*this.zoom) - this.y) * dt * 4.0;
        if (this.shakeAmount > 0.1) {
            this.x += (Math.random()-0.5) * this.shakeAmount;
            this.y += (Math.random()-0.5) * this.shakeAmount;
            this.shakeAmount -= this.shakeDecay * dt * this.shakeAmount;
        } else this.shakeAmount = 0;
    }
};

// -------------------------
// SPRITE (pixel character)
// -------------------------
function drawSprite(char, color, ctx, cam) {
    const sx = Math.floor(char.x - cam.x);
    const sy = Math.floor(char.y - cam.y);
    ctx.save();
    ctx.globalAlpha = char.alpha;
    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath(); ctx.ellipse(sx,sy+12,10,4,0,0,Math.PI*2); ctx.fill();
    const breath = Math.sin((Engine.time||0)*2.5 + char.x*0.01);
    // Body
    ctx.fillStyle = color; ctx.fillRect(sx-8,sy-6+breath,16,14);
    ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(sx-8,sy+4+breath,16,4);
    // Face
    ctx.fillStyle = '#fce5cd'; ctx.fillRect(sx-7,sy-18+breath,14,12);
    // Cheeks
    ctx.fillStyle = 'rgba(200,140,140,0.12)';
    ctx.fillRect(sx-6,sy-12+breath,4,3); ctx.fillRect(sx+2,sy-12+breath,4,3);
    // Hair
    ctx.fillStyle = color;
    ctx.fillRect(sx-8,sy-20+breath,16,6);
    ctx.fillRect(sx-8,sy-14+breath,3,4); ctx.fillRect(sx+5,sy-14+breath,3,4);
    ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(sx-4,sy-19+breath,6,2);
    // Eyes
    ctx.fillStyle = '#111';
    ctx.fillRect(sx-4,sy-13+breath,2,3); ctx.fillRect(sx+2,sy-13+breath,2,3);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(sx-4,sy-13+breath,1,1); ctx.fillRect(sx+2,sy-13+breath,1,1);
    // Boots
    ctx.fillStyle = '#1a1a20';
    ctx.fillRect(sx-6,sy+8,4,4); ctx.fillRect(sx+2,sy+8,4,4);
    ctx.fillStyle = '#111118';
    ctx.fillRect(sx-6,sy+11,4,1); ctx.fillRect(sx+2,sy+11,4,1);
    ctx.restore();
}

// -------------------------
// PLAYER (AVA)
// -------------------------
const Player = {
    x: 20*32, y: 22*32, vx: 0, vy: 0, alpha: 1,
    color: '#a0a3d4',
    maxSpeed: 38, accel: 220, friction: 4.8,

    update(dt) {
        let ix = 0, iy = 0;
        if (keys.ArrowLeft||keys.KeyA||keys.a) ix -= 1;
        if (keys.ArrowRight||keys.KeyD||keys.d) ix += 1;
        if (keys.ArrowUp||keys.KeyW||keys.w) iy -= 1;
        if (keys.ArrowDown||keys.KeyS||keys.s) iy += 1;
        if (Math.hypot(ix,iy)>1) { const l=Math.hypot(ix,iy); ix/=l; iy/=l; }

        this.vx += ix * this.accel * dt;
        this.vy += iy * this.accel * dt;
        this.vx -= this.vx * this.friction * dt;
        this.vy -= this.vy * this.friction * dt;
        const spd = Math.hypot(this.vx, this.vy);
        if (spd > this.maxSpeed) {
            this.vx = (this.vx/spd)*this.maxSpeed;
            this.vy = (this.vy/spd)*this.maxSpeed;
        }
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        // Keep within map
        const lim = TileMap.cols * 32;
        this.x = Math.max(32, Math.min(lim-32, this.x));
        this.y = Math.max(32, Math.min(lim-32, this.y));

        // Track if player has moved
        if (Math.abs(this.vx) > 3 || Math.abs(this.vy) > 3) {
            Scene.playerMoved = true;
            Scene.moveTime += dt;
        }
        // Track stopped state for ch2
        Scene.playerStopped = Math.hypot(this.vx, this.vy) < 2;
        if (Scene.playerStopped) Scene.stoppedTime += dt;
        else Scene.stoppedTime = 0;
    },
    draw(ctx, cam) { drawSprite(this, this.color, ctx, cam); }
};

// -------------------------
// ALEX (NPC)
// -------------------------
const Alex = {
    active: false, x: 0, y: 0, alpha: 0,
    color: '#7b9ebd',
    glowRadius: 0, glowAlpha: 0,

    spawn(x, y) {
        this.active = true;
        this.x = x; this.y = y;
        this.alpha = 0;
    },

    update(dt) {
        if (!this.active) return;
        // Fade in slowly
        if (this.alpha < 1) this.alpha = Math.min(1, this.alpha + dt * 0.3);

        // Glow grows as alpha increases
        this.glowRadius = 50 * this.alpha;
        this.glowAlpha = 0.06 * this.alpha;

        // Proximity glow boost when Ava is near
        const dist = Math.hypot(Player.x - this.x, Player.y - this.y);
        if (dist < 60) {
            this.glowAlpha = 0.06 + (1 - dist/60) * 0.06;
            this.glowRadius = 50 + (1 - dist/60) * 25;
        }

        // Walk toward Ava slowly, but keep distance
        const targetDist = 38;
        const dx = Player.x - this.x;
        const dy = Player.y - this.y;
        if (dist > targetDist + 8) {
            const spd = dt * 1.2;
            this.x += dx * spd;
            this.y += dy * spd;
        } else if (dist < targetDist * 0.5) {
            this.x -= dx * dt * 0.2;
            this.y -= dy * dt * 0.2;
        }
    },

    drawGlow(ctx, cam) {
        if (!this.active || this.alpha < 0.1) return;
        const sx = Math.floor(this.x - cam.x);
        const sy = Math.floor(this.y - cam.y);
        const r = this.glowRadius;
        const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
        grad.addColorStop(0, `rgba(140,170,220,${this.glowAlpha})`);
        grad.addColorStop(0.5, `rgba(120,150,200,${this.glowAlpha * 0.3})`);
        grad.addColorStop(1, 'rgba(100,130,180,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(sx-r, sy-r, r*2, r*2);
    },

    draw(ctx, cam) {
        if (this.active && this.alpha > 0) drawSprite(this, this.color, ctx, cam);
    }
};

// -------------------------
// DIALOGUE SYSTEM — Bottom screen, readable
// -------------------------
const Dialogue = {
    queue: [], speaker: '', currentLine: '', displayedText: '',
    timer: 0, charIdx: 0, alpha: 0, active: false,
    linePause: 0, boxAlpha: 0,

    show(speaker, line) {
        if (this.active) { this.queue.push({ speaker, line }); return; }
        this._start(speaker, line);
    },

    _start(speaker, line) {
        this.speaker = speaker;
        this.currentLine = line;
        this.displayedText = '';
        this.charIdx = 0; this.timer = 0;
        this.active = true; this.alpha = 1;
        this.linePause = 0; this.boxAlpha = 0;
    },

    update(dt) {
        if (!this.active) {
            if (this.queue.length > 0) {
                const n = this.queue.shift();
                this._start(n.speaker, n.line);
            }
            return;
        }
        this.boxAlpha = Math.min(1, this.boxAlpha + dt * 4);
        if (this.alpha < 1) {
            this.alpha = Math.max(0, this.alpha - dt * 2);
            if (this.alpha <= 0) this.active = false;
            return;
        }
        // Typing
        if (this.charIdx < this.currentLine.length) {
            this.timer += dt;
            const ch = this.currentLine[this.charIdx];
            const speed = ch === '…' ? 0.18 : ch === '.' || ch === ',' ? 0.1 : 0.04;
            if (this.timer > speed) {
                this.charIdx++;
                this.displayedText = this.currentLine.substring(0, this.charIdx);
                this.timer = 0;
            }
        } else {
            this.linePause += dt;
            if (this.linePause > 3.5) this.alpha = 0.99;
        }
    },

    _wrapText(ctx, text, maxW) {
        const result = [];
        text.split('\n').forEach(line => {
            const words = line.split(' ');
            let current = '';
            words.forEach(word => {
                const test = current ? current + ' ' + word : word;
                if (ctx.measureText(test).width > maxW && current) {
                    result.push(current); current = word;
                } else { current = test; }
            });
            if (current) result.push(current);
        });
        return result;
    },

    draw(ctx) {
        if (!this.active || this.alpha <= 0) return;
        ctx.save();
        const alpha = Math.min(this.alpha, 1) * this.boxAlpha;
        const isAva = this.speaker === 'ava';
        const name = isAva ? 'Ava' : 'Alex';
        const nameClr = isAva ? '#a0a3d4' : '#7b9ebd';

        const boxW = 340;
        const pad = 14;
        ctx.font = isAva ? 'italic 11px monospace' : '11px monospace';
        const lines = this._wrapText(ctx, this.displayedText, boxW - pad*2);
        const lineH = 16;
        const boxH = Math.max(44, lines.length * lineH + 36);
        const boxX = (canvas.width - boxW) / 2;
        const boxY = canvas.height - boxH - 24;

        // Background
        ctx.globalAlpha = alpha;
        ctx.fillStyle = 'rgba(4, 4, 14, 0.85)';
        ctx.fillRect(boxX+2, boxY, boxW-4, boxH);
        ctx.fillRect(boxX, boxY+2, boxW, boxH-4);
        ctx.fillRect(boxX+1, boxY+1, boxW-2, boxH-2);
        // Border
        ctx.strokeStyle = `rgba(80, 90, 120, ${alpha * 0.35})`;
        ctx.lineWidth = 1;
        ctx.strokeRect(boxX+1, boxY+1, boxW-2, boxH-2);
        // Top accent
        ctx.fillStyle = nameClr;
        ctx.globalAlpha = alpha * 0.25;
        ctx.fillRect(boxX+2, boxY+1, boxW-4, 1);

        // Name
        ctx.globalAlpha = alpha;
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'left';
        ctx.fillStyle = nameClr;
        ctx.fillText(name, boxX+pad, boxY+18);

        // Text
        ctx.font = isAva ? 'italic 11px monospace' : '11px monospace';
        ctx.fillStyle = `rgba(230, 235, 248, ${alpha})`;
        lines.forEach((line, i) => {
            ctx.fillText(line, boxX+pad, boxY+34 + i*lineH);
        });

        ctx.restore();
    }
};

// -------------------------
// PARTICLES — soft, floating, atmospheric
// -------------------------
const Particles = {
    items: [],
    init() {
        for (let i = 0; i < 45; i++) {
            this.items.push({
                x: Math.random()*2000 - 200, y: Math.random()*2000 - 200,
                vx: (Math.random()-0.5)*2.5, vy: (Math.random()-0.5)*2.5,
                sz: Math.random()*1.2+0.3, alph: Math.random()*0.25+0.03,
                ph: Math.random()*Math.PI*2
            });
        }
    },
    update(dt) {
        this.items.forEach(p => {
            p.x += p.vx*dt; p.y += p.vy*dt; p.ph += dt*1.2;
            const b = 200;
            if (p.x < Camera.x-b) p.x += canvas.width+2*b;
            if (p.x > Camera.x+canvas.width+b) p.x -= canvas.width+2*b;
            if (p.y < Camera.y-b) p.y += canvas.height+2*b;
            if (p.y > Camera.y+canvas.height+b) p.y -= canvas.height+2*b;
        });
    },
    draw(ctx, cam) {
        this.items.forEach(p => {
            const sx = Math.floor(p.x - cam.x);
            const sy = Math.floor(p.y - cam.y);
            if (sx < -3 || sx > canvas.width+3 || sy < -3 || sy > canvas.height+3) return;
            const pulse = (Math.sin(p.ph)+1.2)/2.2;
            ctx.fillStyle = `rgba(160,175,200,${p.alph * pulse})`;
            ctx.fillRect(sx, sy, p.sz, p.sz);
        });
    }
};
Particles.init();

// -------------------------
// SCENE — Chapter state machine
// -------------------------
const Scene = {
    chapter: 1,
    phase: 0,
    timer: 0,
    playerMoved: false,
    moveTime: 0,
    playerStopped: false,
    stoppedTime: 0,
    blackOverlay: 1,
    interacted: false,
    ended: false,
    endTimer: 0,
    transitioning: false,
    transitionTimer: 0,

    // Proximity tracking
    nearAlex: false,
    nearAlexTime: 0,
    proximityLight: 0,

    // Chapter 2 state
    holdingHands: false,
    handGlow: 0,
    ch2StopTriggered: false,
    ch2Interacted: false,

    onInteract() {
        Audio_.startDrone();
        if (this.chapter === 1 && this.phase === 6 && !this.interacted) {
            this.interacted = true;
            Audio_.playSFX('interact');
        }
        if (this.chapter === 2) {
            // Hold hands interaction
            if (this.phase === 5 && !this.ch2Interacted) {
                const dist = Math.hypot(Player.x - Alex.x, Player.y - Alex.y);
                if (dist < 55) {
                    this.ch2Interacted = true;
                    this.holdingHands = true;
                    Audio_.playSFX('hold');
                    Camera.targetZoom = 1.15;
                }
            }
        }
    },

    startChapter2() {
        this.chapter = 2;
        this.phase = 0;
        this.timer = 0;
        this.ended = false;
        this.endTimer = 0;
        this.transitioning = false;
        this.blackOverlay = 1;
        this.ch2StopTriggered = false;
        this.ch2Interacted = false;
        this.holdingHands = false;
        this.handGlow = 0;
        // Move player to fog path entrance
        Player.x = 20*32;
        Player.y = 14*32;
        Player.vx = 0;
        Player.vy = 0;
        Player.maxSpeed = 42;
        // Alex follows
        Alex.x = Player.x + 35;
        Alex.y = Player.y + 5;
        Alex.alpha = 1;
        Alex.active = true;
        // More particles for fog
        for (let i = 0; i < 25; i++) {
            Particles.items.push({
                x: Player.x + (Math.random()-0.5)*600,
                y: Player.y + (Math.random()-0.5)*600,
                vx: (Math.random()-0.5)*1.5, vy: (Math.random()-0.5)*1.5,
                sz: Math.random()*1.4+0.4, alph: Math.random()*0.3+0.05,
                ph: Math.random()*Math.PI*2
            });
        }
    },

    update(dt) {
        this.timer += dt;

        // Fade in from black
        if (this.blackOverlay > 0) {
            this.blackOverlay = Math.max(0, this.blackOverlay - dt * 0.35);
        }

        // Track proximity to Alex
        if (Alex.active && Alex.alpha >= 0.8) {
            const dist = Math.hypot(Player.x - Alex.x, Player.y - Alex.y);
            this.nearAlex = dist < 55;
            if (this.nearAlex) this.nearAlexTime += dt;
        }

        // Proximity light
        const targetLight = this.nearAlex ? 0.08 : 0;
        this.proximityLight += (targetLight - this.proximityLight) * dt * 2;

        // Holding hands glow
        if (this.holdingHands) {
            this.handGlow = Math.min(1, this.handGlow + dt * 0.8);
        } else {
            this.handGlow = Math.max(0, this.handGlow - dt * 0.5);
        }

        // Transition between chapters
        if (this.transitioning) {
            this.transitionTimer += dt;
            if (this.transitionTimer > 6) {
                this.startChapter2();
            }
            return;
        }

        // End screen (only for final chapter)
        if (this.ended) {
            this.endTimer += dt;
            return;
        }

        if (this.chapter === 1) this._updateChapter1(dt);
        else if (this.chapter === 2) this._updateChapter2(dt);
    },

    // ---- CHAPTER 1 ----
    _updateChapter1(dt) {
        switch(this.phase) {
            case 0:
                if (this.timer > 3) {
                    Dialogue.show('ava', '...');
                    this.phase = 1; this.timer = 0;
                }
                break;
            case 1:
                if (!Dialogue.active && this.timer > 2) {
                    Dialogue.show('ava', "Why does it feel like everything is… too much.");
                    this.phase = 2; this.timer = 0;
                }
                break;
            case 2:
                if (this.playerMoved && this.moveTime > 2 && !Dialogue.active && this.timer > 3) {
                    Dialogue.show('ava', "I don't even know where to go anymore.");
                    this.phase = 3; this.timer = 0;
                }
                break;
            case 3:
                if (!Dialogue.active && this.timer > 3) {
                    Alex.spawn(Player.x + 55, Player.y - 10);
                    this.phase = 3.5; this.timer = 0;
                }
                break;
            case 3.5:
                if (Alex.alpha >= 0.9 && this.timer > 2) {
                    Dialogue.show('alex', "I found you.");
                    this.phase = 3.6; this.timer = 0;
                }
                break;
            case 3.6:
                if (!Dialogue.active && this.timer > 2.5) {
                    Dialogue.show('alex', "You went quiet again.");
                    this.phase = 4; this.timer = 0;
                }
                break;
            case 4:
                if (!Dialogue.active && this.nearAlex && this.nearAlexTime > 1.5) {
                    Dialogue.show('ava', "I didn't want you to see me like this.");
                    this.phase = 4.5; this.timer = 0;
                }
                break;
            case 4.5:
                if (!Dialogue.active && this.timer > 2.5) {
                    Dialogue.show('alex', "Then don't hide.");
                    this.phase = 5; this.timer = 0;
                }
                break;
            case 5:
                if (!Dialogue.active && this.timer > 2) {
                    Dialogue.show('ava', "I feel… useless.");
                    this.phase = 5.5; this.timer = 0;
                }
                break;
            case 5.5:
                if (!Dialogue.active && this.timer > 3) {
                    Dialogue.show('alex', "You're still here.");
                    this.phase = 6; this.timer = 0;
                }
                break;
            case 6:
                if (this.interacted && !Dialogue.active) {
                    Dialogue.show('alex', "That matters more than you think.");
                    this.phase = 7; this.timer = 0;
                }
                break;
            case 7:
                if (!Dialogue.active && this.timer > 4) {
                    // Transition to chapter 2 instead of ending
                    this.transitioning = true;
                    this.transitionTimer = 0;
                }
                break;
        }
    },

    // ---- CHAPTER 2: Don't Walk Alone ----
    _updateChapter2(dt) {
        switch(this.phase) {
            case 0: // Opening beat
                if (this.timer > 3) {
                    Dialogue.show('alex', "You don't have to keep moving\nif you don't want to.");
                    this.phase = 1; this.timer = 0;
                }
                break;

            case 1: // Wait — if player stops, trigger phase 2
                if (!Dialogue.active && this.timer > 2) {
                    this.phase = 2; this.timer = 0;
                }
                break;

            case 2: // Check if player stops
                if (this.playerStopped && this.stoppedTime > 2 && !this.ch2StopTriggered) {
                    this.ch2StopTriggered = true;
                    Dialogue.show('alex', "We can stay here too.");
                    this.phase = 3; this.timer = 0;
                }
                // If player keeps walking, skip after time
                if (this.timer > 8 && !this.ch2StopTriggered) {
                    this.phase = 3; this.timer = 0;
                }
                break;

            case 3: // Ava's response
                if (!Dialogue.active && this.timer > 2.5) {
                    Dialogue.show('ava', "If I stop… I feel worse.");
                    this.phase = 4; this.timer = 0;
                }
                break;

            case 4: // Alex walks with her
                if (!Dialogue.active && this.timer > 2.5) {
                    Dialogue.show('alex', "Then I'll walk with you.");
                    this.phase = 5; this.timer = 0;
                }
                break;

            case 5: // Prompt for hand holding
                if (!Dialogue.active && this.timer > 2) {
                    // Wait for interaction near Alex
                }
                if (this.ch2Interacted) {
                    this.phase = 6; this.timer = 0;
                }
                break;

            case 6: // Post hand-hold dialogue
                if (this.timer > 2) {
                    Dialogue.show('ava', "Why are you still here?");
                    this.phase = 6.5; this.timer = 0;
                }
                break;

            case 6.5: // Alex's answer
                if (!Dialogue.active && this.timer > 3) {
                    Dialogue.show('alex', "Because you are.");
                    this.phase = 7; this.timer = 0;
                }
                break;

            case 7: // Final line
                if (!Dialogue.active && this.timer > 3) {
                    Dialogue.show('alex', "Don't disappear on me…\nnot tonight.");
                    this.phase = 8; this.timer = 0;
                }
                break;

            case 8: // End of chapter 2
                if (!Dialogue.active && this.timer > 4) {
                    this.ended = true;
                    this.endTimer = 0;
                }
                break;
        }
    },

    drawOverlays(ctx) {
        // Black fade-in
        if (this.blackOverlay > 0.01) {
            ctx.save();
            ctx.globalAlpha = this.blackOverlay;
            ctx.fillStyle = '#020308';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.restore();
        }

        // Proximity warmth
        if (this.proximityLight > 0.005) {
            ctx.save();
            ctx.globalAlpha = this.proximityLight;
            ctx.fillStyle = '#ffe8d0';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.restore();
        }

        // Hand-hold glow between characters
        if (this.handGlow > 0.01) {
            ctx.save();
            ctx.globalAlpha = this.handGlow * 0.15;
            const mx = (Player.x + Alex.x) / 2 - Camera.x;
            const my = (Player.y + Alex.y) / 2 - Camera.y;
            const gr = ctx.createRadialGradient(mx, my, 0, mx, my, 50);
            gr.addColorStop(0, 'rgba(180,200,255,0.5)');
            gr.addColorStop(0.5, 'rgba(160,185,240,0.2)');
            gr.addColorStop(1, 'rgba(140,170,220,0)');
            ctx.fillStyle = gr;
            ctx.fillRect(mx-50, my-50, 100, 100);
            // Subtle screen warmth
            ctx.globalAlpha = this.handGlow * 0.04;
            ctx.fillStyle = '#c8d8ff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.restore();
        }

        // Interaction prompt (ch1 phase 6 or ch2 phase 5)
        const showPrompt = (this.chapter === 1 && this.phase === 6 && !this.interacted && !Dialogue.active)
            || (this.chapter === 2 && this.phase === 5 && !this.ch2Interacted && !Dialogue.active && this.nearAlex);
        if (showPrompt) {
            ctx.save();
            ctx.globalAlpha = 0.4 + Math.sin(Engine.time * 2) * 0.15;
            ctx.font = '9px monospace'; ctx.textAlign = 'center';
            ctx.fillStyle = '#a0b0cc';
            const promptText = this.chapter === 2 ? '[SPACE] — hold hands' : '[SPACE]';
            ctx.fillText(promptText, canvas.width/2, canvas.height - 50);
            ctx.restore();
        }

        // Chapter transition
        if (this.transitioning) {
            ctx.save();
            const a = Math.min(1, this.transitionTimer * 0.3);
            ctx.globalAlpha = a;
            ctx.fillStyle = '#020308';
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            if (this.transitionTimer > 2 && this.transitionTimer < 5.5) {
                ctx.globalAlpha = Math.min(0.7, (this.transitionTimer - 2) * 0.3);
                ctx.font = '12px monospace'; ctx.textAlign = 'center';
                ctx.fillStyle = '#7888a8';
                ctx.fillText("Chapter 2 — Don't Walk Alone", canvas.width/2, canvas.height/2);
            }
            ctx.restore();
        }

        // End screen
        if (this.ended) {
            ctx.save();
            const a = Math.min(1, this.endTimer * 0.25);
            ctx.globalAlpha = a;
            ctx.fillStyle = '#020308';
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            if (this.endTimer > 3) {
                ctx.globalAlpha = Math.min(0.8, (this.endTimer - 3) * 0.3);
                ctx.font = '12px monospace'; ctx.textAlign = 'center';
                ctx.fillStyle = '#7888a8';
                const title = this.chapter === 1
                    ? "Chapter 1 — The Silent Room"
                    : "Chapter 2 — Don't Walk Alone";
                ctx.fillText(title, canvas.width/2, canvas.height/2 - 10);
            }
            if (this.endTimer > 5.5) {
                ctx.globalAlpha = Math.min(0.5, (this.endTimer - 5.5) * 0.2);
                ctx.font = '9px monospace';
                ctx.fillStyle = '#5a6880';
                ctx.fillText("To be continued...", canvas.width/2, canvas.height/2 + 18);
            }
            ctx.restore();
        }
    }
};

// -------------------------
// ENGINE
// -------------------------
const Engine = {
    time: 0, lastTime: 0,

    init() {
        const start = () => {
            Audio_.startDrone();
            window.removeEventListener('keydown', start);
            window.removeEventListener('click', start);
        };
        window.addEventListener('keydown', start);
        window.addEventListener('click', start);
        requestAnimationFrame(t => this.loop(t));
    },

    update(dt) {
        this.time += dt;
        Scene.update(dt);
        if (!Scene.ended && !Scene.transitioning) {
            Player.update(dt);
            Camera.update(Player.x, Player.y, dt);
        }
        // Chapter 2: Alex follows more closely when holding hands
        if (Scene.chapter === 2 && Scene.holdingHands) {
            const hDist = 18;
            const dx = Player.x - Alex.x;
            const dy = Player.y - Alex.y;
            const dist = Math.hypot(dx, dy);
            if (dist > hDist + 3) {
                Alex.x += dx * dt * 3;
                Alex.y += dy * dt * 3;
            }
            // Reset zoom when not near
            Camera.targetZoom = 1.15;
        } else if (Scene.chapter === 2) {
            Camera.targetZoom = 1.0;
        }
        Alex.update(dt);
        Dialogue.update(dt);
        Particles.update(dt);
    },

    draw() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Dark base — slightly brighter for chapter 2
        const baseBright = Scene.chapter >= 2 ? 'rgba(6,8,18,0.94)' : 'rgba(4,5,12,0.96)';
        ctx.fillStyle = baseBright;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Apply camera zoom
        ctx.save();
        if (Camera.zoom !== 1) {
            ctx.translate(canvas.width/2, canvas.height/2);
            ctx.scale(Camera.zoom, Camera.zoom);
            ctx.translate(-canvas.width/2, -canvas.height/2);
        }

        // 1. Tiles
        TileMap.draw(ctx, Camera);

        // 2. Light pools
        WorldObjects.drawLights(ctx, Camera, this.time);

        // 3. Player light
        const px = Math.floor(Player.x - Camera.x);
        const py = Math.floor(Player.y - Camera.y);
        const plr = Scene.chapter >= 2 ? 85 : 70;
        const plGrad = ctx.createRadialGradient(px,py,0,px,py,plr);
        plGrad.addColorStop(0, 'rgba(255,240,210,0.07)');
        plGrad.addColorStop(0.5, 'rgba(255,230,200,0.025)');
        plGrad.addColorStop(1, 'rgba(255,220,180,0)');
        ctx.fillStyle = plGrad;
        ctx.fillRect(px-plr,py-plr,plr*2,plr*2);

        // 4. Alex glow
        Alex.drawGlow(ctx, Camera);

        // 5. Y-sorted entities + objects
        const ents = [];
        ents.push({ y: Player.y, draw: () => Player.draw(ctx, Camera) });
        if (Alex.active && Alex.alpha > 0) {
            ents.push({ y: Alex.y, draw: () => Alex.draw(ctx, Camera) });
        }
        WorldObjects.getYSortable().forEach(o => {
            ents.push({ y: o.y, draw: () => {
                const sx = Math.floor(o.x - Camera.x);
                const sy = Math.floor(o.y - Camera.y);
                if (sx < -50 || sx > canvas.width+50 || sy < -50 || sy > canvas.height+50) return;
                WorldObjects.drawObject(ctx, o, sx, sy, this.time);
            }});
        });
        ents.sort((a,b) => a.y - b.y).forEach(e => e.draw());

        // 6. Fog (ch2)
        WorldObjects.drawFog(ctx, Camera, this.time);

        // 7. Particles
        Particles.draw(ctx, Camera);

        ctx.restore(); // end zoom

        // 8. Edge vignette
        ctx.save();
        ctx.globalAlpha = Scene.chapter >= 2 ? 0.55 : 0.65;
        const vig = ctx.createRadialGradient(canvas.width/2, canvas.height/2, canvas.width*0.28,
                                              canvas.width/2, canvas.height/2, canvas.width*0.72);
        vig.addColorStop(0, 'rgba(0,0,0,0)');
        vig.addColorStop(1, 'rgba(2,3,8,0.75)');
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.restore();

        // 9. Dialogue
        Dialogue.draw(ctx);

        // 10. Scene overlays
        Scene.drawOverlays(ctx);

        // 11. Chapter indicator
        if (!Scene.transitioning && !Scene.ended) {
            ctx.save(); ctx.globalAlpha = 0.15;
            ctx.font = '7px monospace'; ctx.textAlign = 'left'; ctx.fillStyle = '#607090';
            ctx.fillText('Chapter ' + Scene.chapter, 8, canvas.height - 8);
            ctx.restore();
        }
    },

    loop(timestamp) {
        if (!this.lastTime) this.lastTime = timestamp;
        const dt = (timestamp - this.lastTime) / 1000;
        this.lastTime = timestamp;
        this.update(Math.min(dt, 0.05));
        this.draw();
        requestAnimationFrame(t => this.loop(t));
    }
};

Engine.init();
