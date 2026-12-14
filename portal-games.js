(() => {
  const canvas = document.querySelector("#gameCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const W = 960, H = 540;
  const keys = Object.create(null);
  let game = null, hud = () => {}, lastTime = 0, frame = 0;
  const pointer = { x: W / 2, y: H / 2, down: false, boost: false };
  const colors = { cyan: "#59f1ff", blue: "#428bff", violet: "#9b78ff", mint: "#74ffc7", pink: "#ff658a", gold: "#ffe36c", ink: "#07101d", grid: "#163447" };
  const rand = (min, max) => min + Math.random() * (max - min);
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const angleTo = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
  const vec = (x, y, angle, speed) => ({ x: x + Math.cos(angle) * speed, y: y + Math.sin(angle) * speed });

  function updatePointer(event) {
    const r = canvas.getBoundingClientRect();
    pointer.x = (event.clientX - r.left) * W / r.width;
    pointer.y = (event.clientY - r.top) * H / r.height;
  }
  canvas.addEventListener("pointermove", updatePointer);
  canvas.addEventListener("pointerdown", (event) => { canvas.focus(); updatePointer(event); pointer.down = true; if (game?.mode === "territory") claimCell(pointer.x, pointer.y); });
  window.addEventListener("pointerup", () => { pointer.down = false; });
  canvas.addEventListener("contextmenu", (event) => event.preventDefault());
  window.addEventListener("keydown", (event) => {
    if (canvas.hidden || /INPUT|TEXTAREA|SELECT/.test(event.target?.tagName || "")) return;
    keys[event.key.toLowerCase()] = true;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(event.key)) event.preventDefault();
  });
  window.addEventListener("keyup", (event) => { keys[event.key.toLowerCase()] = false; });

  function createEnemies(count, mode) {
    return Array.from({ length: count }, (_, i) => ({
      x: rand(80, W - 80), y: rand(80, H - 80), r: rand(13, 20), hp: 3,
      color: [colors.pink, colors.violet, colors.gold, colors.blue][i % 4],
      speed: rand(48, 80), turn: rand(-1, 1), shotClock: rand(0.4, 2), mode,
    }));
  }
  function createGame(id) {
    const base = { id, score: 0, status: "PLAYING", elapsed: 0, flash: 0, bullets: [], effects: [], food: [], bots: [], lastHud: -1 };
    if (id === "territorial") {
      const cols = 24, rows = 14, grid = Array(cols * rows).fill(0);
      const bases = [{ x: 2, y: 7, team: 1 }, { x: 21, y: 2, team: 2 }, { x: 21, y: 11, team: 3 }, { x: 12, y: 1, team: 4 }];
      for (const b of bases) grid[b.y * cols + b.x] = b.team;
      return { ...base, mode: "territory", cols, rows, grid, bases, botClock: 0, colors: ["", colors.cyan, colors.pink, colors.gold, colors.violet] };
    }
    if (id === "platform") {
      const platforms = [[0, 450, 360, 90], [420, 450, 250, 90], [725, 415, 175, 125], [990, 450, 300, 90], [1325, 390, 170, 150], [1545, 450, 300, 90], [1875, 410, 180, 130], [2110, 450, 430, 90], [2590, 390, 230, 150], [2865, 450, 520, 90], [570, 345, 95, 18], [1120, 335, 95, 18], [1690, 315, 100, 18], [2300, 320, 100, 18]];
      return { ...base, mode: "platform", worldX: 110, camera: 0, px: 110, py: 410, vx: 0, vy: 0, grounded: false, platforms, finish: 3180 };
    }
    if (id === "driveMad") {
      return { ...base, mode: "drive", worldX: 70, y: 397, vy: 0, speed: 0, angle: 0, camera: 0, grounded: true, obstacles: [520, 910, 1240, 1710, 2180, 2580, 2980], finish: 3440 };
    }
    if (id === "agar") {
      return { ...base, mode: "cells", player: { x: W * .35, y: H * .53, r: 17 }, bots: createEnemies(6, "cells"), food: makeFood(60) };
    }
    if (id === "slither") {
      return { ...base, mode: "snake", player: { x: W / 2, y: H / 2, angle: 0, length: 34, body: [] }, bots: createEnemies(4, "snake"), food: makeFood(48), boost: 0 };
    }
    return { ...base, mode: id === "smash" ? "kart" : id === "diep" ? "tank" : id === "shell" ? "egg" : "shooter", player: { x: W / 2, y: H / 2, vx: 0, vy: 0, r: 17, hp: 100, fire: 0, angle: 0 }, bots: createEnemies(5, id), food: makeFood(9), round: 1 };
  }
  function makeFood(count) { return Array.from({ length: count }, () => ({ x: rand(30, W - 30), y: rand(35, H - 35), r: rand(3, 6), value: 1 })); }
  function sendHud(extra = {}) {
    if (frame - game.lastHud < 10) return;
    game.lastHud = frame;
    hud({ score: Math.floor(game.score), status: game.status, bots: extra.bots ?? game.bots.length });
  }

  function background() {
    ctx.fillStyle = colors.ink; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "#133044"; ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y <= H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    ctx.fillStyle = "#80f5ff";
    for (let i = 0; i < 28; i++) { const x = (i * 149 + 17) % W, y = (i * 83 + 31) % H; ctx.globalAlpha = .22 + .18 * Math.sin(game.elapsed * 1.4 + i); ctx.fillRect(x, y, 2, 2); }
    ctx.globalAlpha = 1;
  }
  function glowCircle(x, y, r, color, fill = true) {
    ctx.save(); ctx.shadowBlur = 20; ctx.shadowColor = color; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = color; ctx.globalAlpha = .18; ctx.fill(); ctx.globalAlpha = 1; }
    ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
  }
  function drawLabel(text, x, y, color = colors.cyan, size = 12) {
    ctx.font = "700 " + size + "px ui-monospace, Menlo, monospace"; ctx.textAlign = "center"; ctx.fillStyle = color; ctx.fillText(text, x, y);
  }
  function drawBot(bot, label = "AI") {
    glowCircle(bot.x, bot.y, bot.r, bot.color);
    ctx.fillStyle = bot.color; ctx.globalAlpha = .88; ctx.beginPath(); ctx.arc(bot.x, bot.y, Math.max(3, bot.r * .45), 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
    if (bot.hp < 3) { ctx.fillStyle = "#152534"; ctx.fillRect(bot.x - 16, bot.y - bot.r - 10, 32, 4); ctx.fillStyle = colors.mint; ctx.fillRect(bot.x - 16, bot.y - bot.r - 10, 32 * Math.max(0, bot.hp) / 3, 4); }
    drawLabel(label, bot.x, bot.y + bot.r + 16, bot.color, 9);
  }

  function stepShooter(dt) {
    const s = game, p = s.player, speed = s.mode === "kart" ? 182 : 200;
    const dx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
    const dy = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);
    const mag = Math.hypot(dx, dy) || 1;
    p.x = clamp(p.x + dx / mag * speed * dt, 24, W - 24); p.y = clamp(p.y + dy / mag * speed * dt, 35, H - 25);
    p.angle = angleTo(p, pointer); p.fire -= dt;
    if ((pointer.down || keys[" "]) && p.fire <= 0 && p.hp > 0) { const shot = vec(p.x, p.y, p.angle, 25); s.bullets.push({ x: shot.x, y: shot.y, vx: Math.cos(p.angle) * 440, vy: Math.sin(p.angle) * 440, life: 1.1, owner: "player" }); p.fire = s.mode === "tank" ? .22 : .19; }
    p.hp = Math.min(100, p.hp + dt * 1.5);
    for (const bot of s.bots) {
      const a = angleTo(bot, p), d = distance(bot, p); bot.x += Math.cos(a) * bot.speed * dt * (d > 90 ? 1 : -.45); bot.y += Math.sin(a) * bot.speed * dt * (d > 90 ? 1 : -.45); bot.shotClock -= dt;
      if (bot.shotClock <= 0 && s.mode !== "tank" && s.mode !== "kart") { const aim = angleTo(bot, p); s.bullets.push({ ...bot, vx: Math.cos(aim) * 210, vy: Math.sin(aim) * 210, life: 1.8, owner: "bot" }); bot.shotClock = rand(1.3, 2.8); }
      if (d < bot.r + p.r + 2) p.hp -= 10 * dt;
    }
    for (const b of s.bullets) { b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; }
    s.bullets = s.bullets.filter(b => b.life > 0 && b.x > -10 && b.x < W + 10 && b.y > -10 && b.y < H + 10);
    for (const b of s.bullets.filter(b => b.owner === "player")) for (const bot of s.bots) if (distance(b, bot) < bot.r + 4) { bot.hp--; b.life = 0; if (bot.hp <= 0) { s.score += 10; bot.x = rand(50, W - 50); bot.y = rand(50, H - 50); bot.hp = 3; } }
    for (const b of s.bullets.filter(b => b.owner === "bot")) if (distance(b, p) < p.r + 4) { p.hp -= 8; b.life = 0; }
    if (p.hp <= 0) { s.status = "REDEPLOY"; p.hp = 100; p.x = W / 2; p.y = H / 2; s.score = Math.max(0, s.score - 5); }
    s.score += dt * .4;
    background();
    for (const f of s.food) { glowCircle(f.x, f.y, f.r, colors.gold); }
    for (const bot of s.bots) drawBot(bot, s.mode === "egg" ? "EGG AI" : s.mode === "tank" ? "TANK AI" : s.mode === "kart" ? "KART AI" : "RIVAL");
    for (const b of s.bullets) { ctx.fillStyle = b.owner === "player" ? colors.cyan : colors.pink; ctx.shadowBlur = 12; ctx.shadowColor = ctx.fillStyle; ctx.beginPath(); ctx.arc(b.x, b.y, 4, 0, 7); ctx.fill(); ctx.shadowBlur = 0; }
    if (s.mode === "kart") drawVehicle(p.x, p.y, p.angle, colors.cyan);
    else if (s.mode === "tank") drawTank(p.x, p.y, p.angle);
    else if (s.mode === "egg") drawEgg(p.x, p.y, p.angle);
    else drawPlayer(p);
    ctx.fillStyle = "#142531"; ctx.fillRect(18, 18, 150, 8); ctx.fillStyle = p.hp > 35 ? colors.mint : colors.pink; ctx.fillRect(18, 18, 150 * p.hp / 100, 8); drawLabel("SHIELD", 91, 42, colors.blue, 9);
    if (s.status !== "PLAYING") drawCenterBanner(s.status, "Click or press R to restart.");
  }
  function drawPlayer(p) { glowCircle(p.x, p.y, p.r, colors.cyan); ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle); ctx.fillStyle = colors.cyan; ctx.beginPath(); ctx.moveTo(19, 0); ctx.lineTo(-10, -9); ctx.lineTo(-5, 0); ctx.lineTo(-10, 9); ctx.closePath(); ctx.fill(); ctx.restore(); }
  function drawTank(x, y, a) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillStyle = "#152d40"; ctx.fillRect(-18, -13, 36, 26); ctx.fillStyle = colors.cyan; ctx.fillRect(0, -5, 26, 10); ctx.restore(); glowCircle(x, y, 13, colors.cyan); }
  function drawEgg(x, y, a) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillStyle = "#e9fbff"; ctx.beginPath(); ctx.ellipse(0, 0, 13, 17, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = colors.pink; ctx.fillRect(4, -3, 18, 6); ctx.restore(); glowCircle(x, y, 18, colors.pink, false); }
  function drawVehicle(x, y, a, color) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillStyle = "#10283b"; ctx.fillRect(-18, -12, 36, 24); ctx.fillStyle = color; ctx.fillRect(-8, -15, 17, 30); ctx.fillStyle = "#08111a"; ctx.fillRect(-13, -15, 7, 5); ctx.fillRect(7, -15, 7, 5); ctx.fillRect(-13, 10, 7, 5); ctx.fillRect(7, 10, 7, 5); ctx.restore(); }

  function stepCells(dt) {
    const s = game, p = s.player, a = angleTo(p, pointer); p.x = clamp(p.x + Math.cos(a) * Math.max(48, 195 - p.r * 2.1) * dt, p.r, W - p.r); p.y = clamp(p.y + Math.sin(a) * Math.max(48, 195 - p.r * 2.1) * dt, p.r, H - p.r);
    for (const bot of s.bots) { const target = s.food.reduce((best, f) => distance(bot, f) < distance(bot, best) ? f : best, s.food[0]); const dir = angleTo(bot, target || p); bot.x = clamp(bot.x + Math.cos(dir) * bot.speed * dt, bot.r, W - bot.r); bot.y = clamp(bot.y + Math.sin(dir) * bot.speed * dt, bot.r, H - bot.r); }
    for (const f of [...s.food]) if (distance(p, f) < p.r + f.r) { p.r = Math.min(57, p.r + .45); s.score += 1; s.food.splice(s.food.indexOf(f), 1); s.food.push(...makeFood(1)); }
    for (const bot of [...s.bots]) for (const other of [p, ...s.bots]) if (bot !== other && bot.r < other.r * .78 && distance(bot, other) < other.r) { other.r = Math.min(62, other.r + bot.r * .2); s.bots.splice(s.bots.indexOf(bot), 1); s.score += other === p ? 10 : 0; break; }
    if (s.bots.length < 5) s.bots.push(...createEnemies(1, "cells"));
    background(); for (const f of s.food) { ctx.fillStyle = colors.mint; ctx.shadowBlur = 12; ctx.shadowColor = colors.mint; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 7); ctx.fill(); ctx.shadowBlur = 0; }
    for (const bot of s.bots) { glowCircle(bot.x, bot.y, bot.r, bot.color); drawLabel("CELL AI", bot.x, bot.y + 4, "#fff", 8); }
    glowCircle(p.x, p.y, p.r, colors.cyan); ctx.fillStyle = "#eaffff"; ctx.font = "700 12px ui-monospace,monospace"; ctx.textAlign = "center"; ctx.fillText("YOU", p.x, p.y + 4);
    drawLabel("MASS " + Math.floor(p.r * 2), W / 2, 28); sendHud({ bots: s.bots.length });
  }
  function stepSnake(dt) {
    const s = game, p = s.player, target = angleTo(p, pointer); let diff = ((target - p.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI; p.angle += clamp(diff, -2.2 * dt, 2.2 * dt);
    const boost = pointer.down || keys[" "]; const speed = boost ? 205 : 150; p.x = (p.x + Math.cos(p.angle) * speed * dt + W) % W; p.y = (p.y + Math.sin(p.angle) * speed * dt + H) % H;
    p.body.unshift({ x: p.x, y: p.y }); while (p.body.length > p.length) p.body.pop(); if (boost) p.length = Math.max(25, p.length - .008);
    for (const bot of s.bots) { bot.turn += rand(-1, 1) * dt; const targetFood = s.food.reduce((best, f) => distance(bot, f) < distance(bot, best) ? f : best, s.food[0]); const a = angleTo(bot, targetFood || p) + Math.sin(s.elapsed + bot.turn) * .5; bot.x = (bot.x + Math.cos(a) * 75 * dt + W) % W; bot.y = (bot.y + Math.sin(a) * 75 * dt + H) % H; }
    for (const f of [...s.food]) if (distance(p, f) < 14) { p.length += 5; s.score += 1; s.food.splice(s.food.indexOf(f), 1); s.food.push(...makeFood(1)); }
    background(); for (const f of s.food) { glowCircle(f.x, f.y, f.r, colors.gold); }
    for (const bot of s.bots) drawWorm(bot.x, bot.y, bot.turn + s.elapsed, Math.max(14, bot.r * 1.4), bot.color);
    drawWorm(p.x, p.y, p.angle, 15, colors.cyan, p.body); drawLabel("LENGTH " + p.length, W / 2, 28); sendHud({ bots: s.bots.length });
  }
  function drawWorm(x, y, a, r, color, body) {
    if (body) { for (let i = body.length - 1; i >= 0; i -= 3) { const q = body[i]; ctx.globalAlpha = .45 + .5 * (1 - i / body.length); glowCircle(q.x, q.y, r * (.7 + .3 * (1 - i / body.length)), color); } ctx.globalAlpha = 1; }
    else { for (let i = 7; i >= 0; i--) { const q = vec(x, y, a + Math.PI, i * r * 1.1); glowCircle((q.x + W) % W, (q.y + H) % H, r * (1 - i * .035), color); } }
    glowCircle(x, y, r, color); ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(x + Math.cos(a) * r * .45, y + Math.sin(a) * r * .45, 2, 0, 7); ctx.fill();
  }

  function claimCell(x, y) {
    if (!game || game.mode !== "territory" || game.status !== "PLAYING") return;
    const gx = Math.floor(x / (W / game.cols)), gy = Math.floor(y / (H / game.rows)); if (gx < 0 || gy < 0 || gx >= game.cols || gy >= game.rows) return;
    const i = gy * game.cols + gx; if (game.grid[i]) return;
    const neighbors = [[gx - 1, gy], [gx + 1, gy], [gx, gy - 1], [gx, gy + 1]];
    if (neighbors.some(([nx, ny]) => nx >= 0 && ny >= 0 && nx < game.cols && ny < game.rows && game.grid[ny * game.cols + nx] === 1)) { game.grid[i] = 1; game.score += 1; }
  }
  function stepTerritory(dt) {
    const s = game; s.botClock += dt;
    if (s.botClock > .26) { s.botClock = 0; for (const team of [2, 3, 4]) { const owned = []; s.grid.forEach((v, i) => { if (v === team) owned.push(i); }); if (!owned.length) continue; for (let n = 0; n < 3; n++) { const from = owned[Math.floor(rand(0, owned.length))], x = from % s.cols, y = Math.floor(from / s.cols), opts = [[x+1,y],[x-1,y],[x,y+1],[x,y-1]].filter(([nx,ny]) => nx >= 0 && ny >= 0 && nx < s.cols && ny < s.rows && !s.grid[ny*s.cols+nx]); if (opts.length) { const [nx,ny] = opts[Math.floor(rand(0,opts.length))]; s.grid[ny*s.cols+nx] = team; break; } } } }
    background(); const cw = W / s.cols, ch = H / s.rows;
    for (let y = 0; y < s.rows; y++) for (let x = 0; x < s.cols; x++) { const team = s.grid[y*s.cols+x]; ctx.fillStyle = team ? s.colors[team] + "33" : "#0b1b2b"; ctx.fillRect(x*cw+1, y*ch+1, cw-2, ch-2); if (team) { ctx.strokeStyle = s.colors[team]; ctx.globalAlpha = .55; ctx.strokeRect(x*cw+2, y*ch+2, cw-4, ch-4); ctx.globalAlpha = 1; } }
    for (const b of s.bases) drawLabel(b.team === 1 ? "YOU" : "AI", (b.x+.5)*cw, (b.y+.5)*ch+4, s.colors[b.team], 9);
    const owned = s.grid.filter(v => v === 1).length; if (owned > s.cols*s.rows*.52) s.status = "SECTOR DOMINANCE";
    drawLabel("SECTORS HELD " + owned, W/2, 26); sendHud({bots:3});
  }
  function stepPlatform(dt) {
    const s = game, left = keys.a || keys.arrowleft, right = keys.d || keys.arrowright, jump = keys.w || keys.arrowup || keys[" "];
    s.vx = (right ? 205 : 0) - (left ? 205 : 0); if (jump && s.grounded) { s.vy = -440; s.grounded = false; }
    const oldY = s.py; s.vy = Math.min(700, s.vy + 1100 * dt); s.px += s.vx * dt; s.py += s.vy * dt; s.grounded = false;
    for (const [x,y,w,h] of s.platforms) if (s.px + 17 > x && s.px - 17 < x+w && oldY+20 <= y && s.py+20 >= y && s.vy >= 0) { s.py = y-20; s.vy = 0; s.grounded = true; }
    s.camera = Math.max(0, s.px - 290); s.score = Math.floor(s.px / 10);
    if (s.py > H + 100) { s.status = "FELL — PRESS R"; s.py = 420; s.vy = 0; s.px = Math.max(110, s.camera + 90); }
    if (s.px > s.finish) s.status = "BEACON REACHED";
    background();
    for (const [x,y,w,h] of s.platforms) { ctx.fillStyle = "#12334a"; ctx.fillRect(x-s.camera,y,w,h); ctx.fillStyle = colors.cyan; ctx.fillRect(x-s.camera,y,w,4); }
    ctx.fillStyle = colors.mint; ctx.shadowBlur = 22; ctx.shadowColor = colors.mint; ctx.fillRect(s.finish-s.camera, 280, 5, 170); ctx.shadowBlur = 0; drawLabel("BEACON",s.finish-s.camera,266,colors.mint,10);
    for (let i=0;i<7;i++){ctx.fillStyle=i%2?"#74ffc7":"#31aab5";ctx.fillRect(s.px-s.camera-20+i*6,s.py-15,5,5);}
    drawBlockAvatar(s.px-s.camera,s.py); drawLabel("DISTANCE " + Math.floor(s.px),W/2,26); sendHud({bots:"—"});
  }
  function drawBlockAvatar(x,y){ctx.save();ctx.shadowBlur=16;ctx.shadowColor=colors.cyan;ctx.fillStyle="#dcfbff";ctx.fillRect(x-10,y-19,20,20);ctx.fillStyle=colors.cyan;ctx.fillRect(x-14,y+1,28,19);ctx.fillStyle="#06101a";ctx.fillRect(x-6,y-12,4,4);ctx.fillRect(x+3,y-12,4,4);ctx.restore();}

  function stepDrive(dt) {
    const s=game,left=keys.a||keys.arrowleft,right=keys.d||keys.arrowright,gas=keys.w||keys.arrowup||keys[" "],brake=keys.s||keys.arrowdown;
    s.speed=clamp(s.speed+(gas?220:brake?-310:-65)*dt,0,310);s.worldX+=s.speed*dt;s.camera=Math.max(0,s.worldX-220);s.vy+=980*dt;s.y+=s.vy*dt;
    const trackY=425-Math.sin(s.worldX*.004)*22-Math.sin(s.worldX*.012)*9;
    if(s.y>trackY-28){s.y=trackY-28;s.vy=0;s.grounded=true}else s.grounded=false;
    if((left||right)&&s.grounded)s.angle=clamp(s.angle+(right?1:-1)*dt*1.8,-.6,.6);else s.angle*=.96;
    for(const obstacle of s.obstacles){const sx=obstacle-s.camera;if(sx>70&&sx<200&&s.grounded&&s.speed>95&&frame%7===0)s.vy=-300; if(Math.abs(s.worldX-obstacle)<23&&s.y>trackY-64&&s.speed>75){s.speed*=.38;s.score=Math.max(0,s.score-5);}}
    s.score=Math.max(s.score,Math.floor(s.worldX/12));if(s.worldX>s.finish)s.status="FINISH LINE — NICE DRIVE";
    background();
    ctx.fillStyle="#0d2639";ctx.beginPath();ctx.moveTo(0,trackY+24);for(let x=0;x<=W;x+=12){const world=s.camera+x;ctx.lineTo(x,425-Math.sin(world*.004)*22-Math.sin(world*.012)*9);}ctx.lineTo(W,H);ctx.lineTo(0,H);ctx.closePath();ctx.fill();
    ctx.strokeStyle=colors.cyan;ctx.lineWidth=3;ctx.beginPath();for(let x=0;x<=W;x+=12){const world=s.camera+x,y=425-Math.sin(world*.004)*22-Math.sin(world*.012)*9;if(x===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.stroke();
    for(const obstacle of s.obstacles){const x=obstacle-s.camera;if(x>-40&&x<W+40){ctx.fillStyle=colors.pink;ctx.shadowBlur=12;ctx.shadowColor=colors.pink;ctx.fillRect(x-10,trackY-37,20,37);ctx.shadowBlur=0;}}
    ctx.save();ctx.translate(220,s.y);ctx.rotate(s.angle);drawVehicle(0,0,0,colors.cyan);ctx.restore();drawLabel("SPEED " + Math.floor(s.speed) + " KM/H",W/2,28);sendHud({bots:"—"});
  }

  function drawCenterBanner(title, subtitle) {
    ctx.fillStyle="#020916cc";ctx.fillRect(0,0,W,H);ctx.textAlign="center";ctx.shadowBlur=18;ctx.shadowColor=colors.cyan;ctx.fillStyle=colors.cyan;ctx.font="900 30px ui-monospace,Menlo,monospace";ctx.fillText(title,W/2,H/2-6);ctx.shadowBlur=0;ctx.fillStyle="#d1eaf0";ctx.font="14px system-ui";ctx.fillText(subtitle,W/2,H/2+27);
  }
  function loop(now) {
    if (!game || canvas.hidden) return;
    const dt = Math.min(.035, Math.max(.001, (now - lastTime) / 1000 || .016)); lastTime = now; frame++; game.elapsed += dt;
    if (keys.r && game.mode !== "territory") { window.startPortalGame(game.id, hud); return; }
    if (game.mode === "territory") stepTerritory(dt);
    else if (game.mode === "platform") stepPlatform(dt);
    else if (game.mode === "drive") stepDrive(dt);
    else if (game.mode === "cells") stepCells(dt);
    else if (game.mode === "snake") stepSnake(dt);
    else stepShooter(dt);
    requestAnimationFrame(loop);
  }
  window.startPortalGame = (id, updateHud) => {
    game = createGame(id); hud = typeof updateHud === "function" ? updateHud : () => {}; frame = 0; lastTime = performance.now(); keys.r = false; pointer.down = false;
    const rivalCount = game.mode === "drive" || game.mode === "platform" ? "—" : game.bots?.length ?? (game.mode === "territory" ? 3 : "—");
    sendHud({ bots: rivalCount }); canvas.focus(); requestAnimationFrame(loop);
  };
})();
