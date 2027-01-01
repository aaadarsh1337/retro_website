/**
 * Detailed 8-bit pixel-art canvas renderers for the Clean Nocturne homepage.
 * Each scene renders onto a 3px-per-pixel integer canvas resized via ResizeObserver,
 * pre-baking static terrain/architecture offscreen and ticking lightweight
 * micro-animations (blinking beacons, steam, drifting petals) at ~10fps.
 */

import { moonPhase, TILT } from "./moon";

const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

function makeRng(seed0: number) {
  let s = seed0;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

type ThemeMode = "night" | "dawn" | "blood";

function getThemeMode(): ThemeMode {
  const root = document.documentElement;
  if (root.classList.contains("blood")) return "blood";
  if (root.dataset.theme === "dawn") return "dawn";
  return "night";
}

function watchTheme(boxEl: HTMLElement, build: () => void) {
  build();
  if (window.ResizeObserver) new ResizeObserver(build).observe(boxEl);
  const mo = new MutationObserver(() => build());
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class"] });
  document.addEventListener("bloodmoon", () => setTimeout(build, 50));
}

function drawMoon(
  ctx: CanvasRenderingContext2D,
  mx: number,
  my: number,
  mr: number,
  isBlood: boolean,
  phase = moonPhase(new Date()).phase
) {
  const p = ((phase % 1) + 1) % 1;
  const theta = p * Math.PI * 2;
  const sx0 = Math.sin(theta);
  const sz0 = -Math.cos(theta);
  const tiltRad = ((p < 0.5 ? TILT : -TILT) * Math.PI) / 180;
  const sx = sx0 * Math.cos(tiltRad);
  const sy = sx0 * Math.sin(tiltRad);
  const sz = sz0;

  for (let y = my - mr; y <= my + mr; y++) {
    for (let x = mx - mr; x <= mx + mr; x++) {
      const dx = x - mx;
      const dy = y - my;
      const r = Math.hypot(dx, dy);
      if (r > mr) continue;
      const d = BAYER4[y & 3][x & 3] / 16;
      const limb = r / mr;
      const nx = dx / mr;
      const ny = dy / mr;
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      const lum = nx * sx + ny * sy + nz * sz;

      // Dark earthshine hemisphere (still keeps crisp round moon silhouette)
      if (lum <= 0.02 + d * 0.10) {
        const edge = limb > 0.88 && lum > -0.45;
        ctx.fillStyle = isBlood
          ? (edge ? "#3f1f22" : "#271316")
          : (edge ? "#29344a" : "#182030");
        ctx.fillRect(x, y, 1, 1);
        continue;
      }

      const m1 = Math.hypot(dx + mr * 0.26, dy + mr * 0.2) < mr * 0.34;
      const m2 = Math.hypot(dx - mr * 0.24, dy - mr * 0.18) < mr * 0.27;
      const m3 = Math.hypot(dx + mr * 0.12, dy - mr * 0.38) < mr * 0.2;
      const rim = Math.abs(Math.hypot(dx - mr * 0.32, dy + mr * 0.26) - 2.2) < 0.7;
      const nearTerm = lum < 0.18 + d * 0.16;

      let col = isBlood ? "#e3a58c" : "#f4f0e6";
      if (nearTerm) col = d > 0.5 ? (isBlood ? "#75433b" : "#98a2b3") : (isBlood ? "#472521" : "#677284");
      else if (limb > 0.88 && d > 0.4) col = isBlood ? "#c98571" : "#cfcabd";
      else if (m1 || m2 || m3) col = d > 0.6 ? (isBlood ? "#cf917a" : "#d8d3c6") : (isBlood ? "#b3735e" : "#b9b3a6");
      else if (rim) col = "#ffffff";

      ctx.fillStyle = col;
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

function drawSun(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  sr: number
) {
  for (let y = sy - sr - 4; y <= sy + sr + 4; y++) {
    for (let x = sx - sr - 4; x <= sx + sr + 4; x++) {
      const dx = x - sx;
      const dy = y - sy;
      const r = Math.hypot(dx, dy);
      const d = BAYER4[y & 3][x & 3] / 16;
      if (r <= sr) {
        let col = "#fff8dc";
        if (r > sr * 0.82) col = d > 0.4 ? "#f4a950" : "#ffd066";
        else if (r > sr * 0.55) col = d > 0.5 ? "#ffe58f" : "#ffd970";
        else if (r < sr * 0.32) col = "#ffffff";
        ctx.fillStyle = col;
        ctx.fillRect(x, y, 1, 1);
      } else if (r <= sr + 4) {
        // Cardinal + diagonal crisp pixel sunbeams
        const onAxis = Math.abs(dx) <= 0 || Math.abs(dy) <= 0;
        const onDiag = Math.abs(Math.abs(dx) - Math.abs(dy)) <= 0;
        if ((onAxis || (onDiag && r <= sr + 3)) && r > sr + 1) {
          ctx.fillStyle = r < sr + 3 ? "#ffe184" : "#f4b95a";
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  }
}

function drawPixelCloud(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  mode: ThemeMode
) {
  const top = mode === "dawn" ? "#ffffff" : mode === "blood" ? "#3b1c20" : "#243149";
  const mid = mode === "dawn" ? "#e5eef7" : mode === "blood" ? "#2d1519" : "#1b2538";
  const bot = mode === "dawn" ? "#bed1e6" : mode === "blood" ? "#211014" : "#141c2c";
  const hw = Math.floor(w / 2);
  ctx.fillStyle = mid;
  ctx.fillRect(cx - hw, cy, w, Math.max(2, h));
  ctx.fillStyle = top;
  ctx.fillRect(cx - hw + 2, cy - 1, Math.max(4, w - 5), 2);
  ctx.fillRect(cx - Math.floor(w * 0.25), cy - 2, Math.max(4, Math.floor(w * 0.5)), 2);
  ctx.fillStyle = bot;
  ctx.fillRect(cx - hw + 1, cy + Math.max(2, h) - 1, Math.max(4, w - 2), 1);
}

function drawBlossomCanopy(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rnd: () => number,
  mode: ThemeMode,
  reflected = false,
  minY = -999,
  maxY = 9999
) {
  const PALETTES: Record<ThemeMode, readonly [string, string, string, string]> = {
    night: ["#4f2030", "#8c3b52", "#cf6e83", "#f2a4b4"],
    blood: ["#4a1620", "#7d2838", "#b84558", "#df7380"],
    dawn: ["#8f3b52", "#bf5e79", "#e889a2", "#ffd2df"],
  };
  const REFLECT_PALETTES: Record<ThemeMode, readonly [string, string, string, string]> = {
    night: ["#1f1422", "#472335", "#6e354a", "#995369"],
    blood: ["#241016", "#451a24", "#6b2735", "#8f3b49"],
    dawn: ["#5c4c6b", "#8a5c78", "#b57791", "#dba0b8"],
  };
  const cols = (reflected ? REFLECT_PALETTES : PALETTES)[mode];

  for (let dy = -ry; dy <= ry; dy++) {
    const py = cy + dy;
    if (py < minY || py >= maxY) continue;
    const ripple = reflected ? Math.round(Math.sin(py * 1.45) * 1.2) : 0;
    if (reflected && (py & 1) === 1 && rnd() < 0.28) continue;
    for (let dx = -rx; dx <= rx; dx++) {
      const n = (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry);
      if (n > 1.0 - rnd() * 0.24) continue;
      // Reflected clusters mirror vertical lighting upside-down
      const lightDir = reflected ? (dy / ry) * 0.55 : -(dy / ry) * 0.55;
      const light = (dx / rx) * 0.45 + lightDir + (rnd() - 0.5) * 0.35;
      const idx = light > 0.32 ? 3 : light > 0.02 ? 2 : light > -0.28 ? 1 : 0;
      ctx.fillStyle = cols[idx];
      ctx.fillRect(cx + dx + ripple, py, 1, 1);
    }
  }
}

function drawSpiderLily(
  ctx: CanvasRenderingContext2D,
  lx: number,
  groundY: number,
  h: number,
  mode: ThemeMode = "night"
) {
  ctx.fillStyle = mode === "dawn" ? "#4e7540" : "#485d34";
  ctx.fillRect(lx, groundY - h, 1, h);
  const ly = groundY - h;
  ctx.fillStyle = mode === "dawn" ? "#d64545" : "#cf7c71";
  ctx.fillRect(lx - 2, ly, 5, 2);
  ctx.fillStyle = mode === "dawn" ? "#ff7a7a" : "#ee9e94";
  ctx.fillRect(lx - 3, ly - 1, 1, 1);
  ctx.fillRect(lx + 3, ly - 1, 1, 1);
  ctx.fillRect(lx, ly - 2, 1, 2);
}

/**
 * 1. Hero Scene: Mt. Fuji + Cyber-Tokyo Skyline + Torii Shrine + Pink Sakura Trees
 *    Automatically adapts between Night (Moon), Dawn (Sun & Daylight Sky), and Blood Moon.
 */
export function mountHeroScene(heroEl: HTMLElement, canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let W = 280;
  let H = 108;
  const bg = document.createElement("canvas");
  let stars: { x: number; y: number; big: boolean; tw: boolean; ph: number; col: string }[] = [];
  let birds: { x: number; y: number; vx: number; ph: number }[] = [];
  let beacons: { x: number; y: number; ph: number }[] = [];
  let petals: { x: number; y: number; vx: number; vy: number; col: string }[] = [];
  let mode: ThemeMode = "night";

  function build() {
    const rect = heroEl.getBoundingClientRect();
    W = Math.max(220, Math.round(rect.width / 3));
    H = Math.max(98, Math.round(rect.height / 3));
    canvas.width = W;
    canvas.height = H;
    bg.width = W;
    bg.height = H;
    const b = bg.getContext("2d")!;
    mode = getThemeMode();
    const isBlood = mode === "blood";
    const isDawn = mode === "dawn";
    const rnd = makeRng(1337);

    const groundY = H - 12;
    const mx = W - Math.min(40, Math.round(W * 0.14));
    const my = Math.max(20, Math.round(H * 0.24));
    const mr = Math.min(14, Math.max(10, Math.round(H * 0.13)));
    const tx = W - Math.min(54, Math.round(W * 0.18));

    stars = [];
    birds = [];
    if (isDawn) {
      birds = Array.from({ length: 4 }, (_, i) => ({
        x: Math.round(W * 0.44 + i * 16 + rnd() * 6),
        y: Math.round(12 + (i % 2) * 8 + rnd() * 8),
        vx: 0.22 + i * 0.04,
        ph: i * 1.4,
      }));
    } else {
      for (let i = 0; i < 48; i++) {
        const sx = Math.floor(W * 0.3 + rnd() * (W * 0.67));
        const sy = Math.floor(3 + rnd() * (groundY - 28));
        if (Math.hypot(sx - mx, sy - my) < mr + 4) continue;
        stars.push({
          x: sx, y: sy, big: i % 8 === 0, tw: i % 4 === 0, ph: rnd() * 6.28,
          col: i % 10 === 0 ? "#f2a4b4" : i % 5 === 0 ? "#8fb3e8" : "#ece8de",
        });
      }
    }

    // 1) Dithered sky + sun/moon halo
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const d = BAYER4[y & 3][x & 3] / 16;
        const r = y / H;
        let col = isDawn ? "#7aaae0" : isBlood ? "#11090b" : "#0a0d13";
        if (isDawn) {
          if (r + (d - 0.5) * 0.16 > 0.62) col = "#e8d7c5";
          else if (r + (d - 0.5) * 0.16 > 0.34) col = "#a9cee8";
        } else {
          if (r + (d - 0.5) * 0.15 > 0.65) col = isBlood ? "#211116" : "#141826";
          else if (r + (d - 0.5) * 0.15 > 0.35) col = isBlood ? "#180d11" : "#0f131e";
        }

        const dm = Math.hypot(x - mx, y - my);
        if (dm < mr + 20 && dm >= mr) {
          const glow = 1 - (dm - mr) / 20;
          if (glow > d * 0.92 + 0.15) {
            col = isDawn
              ? (glow > 0.6 ? "#fce29c" : "#f2cf8d")
              : isBlood
                ? (glow > 0.6 ? "#421c1d" : "#281214")
                : (glow > 0.6 ? "#273348" : "#172030");
          }
        }
        b.fillStyle = col;
        b.fillRect(x, y, 1, 1);
      }
    }

    if (isDawn) {
      drawSun(b, mx, my, mr);
      drawPixelCloud(b, Math.round(W * 0.52), 16, 26, 4, mode);
      drawPixelCloud(b, Math.round(W * 0.72), 26, 20, 3, mode);
    } else {
      drawMoon(b, mx, my, mr, isBlood);
    }

    // 2) Mount Fuji
    const fx = Math.round(W * 0.57);
    const fujiH = Math.min(34, Math.round(H * 0.32));
    for (let dy = 0; dy < fujiH; dy++) {
      const y = groundY - fujiH + dy;
      const half = Math.round(4 + Math.pow(dy / fujiH, 0.88) * 38);
      for (let x = fx - half; x <= fx + half; x++) {
        if (x < 0 || x >= W) continue;
        const d = BAYER4[y & 3][x & 3] / 16;
        const snowLine = 8 + Math.sin(x * 0.45) * 2;
        if (dy < snowLine + d * 2) {
          b.fillStyle = isDawn ? (x > fx ? "#dce6f2" : "#ffffff") : (x > fx ? "#d4d8e2" : "#ece8de");
        } else {
          b.fillStyle = isDawn ? (x > fx + 2 ? "#4c6180" : "#647c9e") : (x > fx + 2 ? "#161d2b" : "#1b2436");
        }
        b.fillRect(x, y, 1, 1);
      }
    }

    // 3) Cyber-Tokyo Skyscrapers
    beacons = [];
    const skyStart = Math.round(W * 0.42);
    const bldgs = [
      [skyStart + 4, 24, 12],
      [skyStart + 18, 36, 14],
      [skyStart + 34, 28, 11],
      [skyStart + 58, 42, 15],
      [skyStart + 75, 31, 13],
      [skyStart + 90, 22, 10],
    ];
    for (let idx = 0; idx < bldgs.length; idx++) {
      const [bx, bh, bw] = bldgs[idx];
      if (bx + bw >= W - 2) continue;
      const by = groundY - bh;
      b.fillStyle = isDawn
        ? (idx % 2 === 0 ? "#6b7e96" : "#5a6d85")
        : (idx % 2 === 0 ? "#121722" : "#161c2a");
      b.fillRect(bx, by, bw, bh);
      b.fillStyle = isDawn ? "#9ab0c9" : "#293347";
      b.fillRect(bx, by, bw, 1);
      for (let wy = by + 3; wy < groundY - 4; wy += 3) {
        for (let wx = bx + 2; wx < bx + bw - 2; wx += 3) {
          const r = rnd();
          if (r < 0.42) continue;
          b.fillStyle = isDawn
            ? (r > 0.8 ? "#dbeaf7" : "#9ec2e0")
            : (r > 0.88 ? "#cf7c71" : r > 0.7 ? "#d2b177" : "#8fb3e8");
          b.fillRect(wx, wy, 2, 1);
        }
      }
      if (bh >= 30) {
        const ax = bx + Math.floor(bw / 2);
        b.fillStyle = isDawn ? "#7e91ab" : "#2e394d";
        b.fillRect(ax, by - 6, 1, 6);
        if (!isDawn) beacons.push({ x: ax, y: by - 7, ph: idx * 1.4 });
      }
    }

    // 4) Stepped stone shrine terrace & Torii Gate
    b.fillStyle = isDawn ? "#4d6b47" : "#11151f";
    b.fillRect(0, groundY, W, H - groundY);
    b.fillStyle = isDawn ? "#6b8c5c" : "#1e2636";
    b.fillRect(0, groundY, W, 1);

    b.fillStyle = isDawn ? "#929eb0" : "#252e40";
    b.fillRect(tx - 26, groundY, 52, 3);
    b.fillStyle = isDawn ? "#7d8899" : "#1b2230";
    b.fillRect(tx - 30, groundY + 3, 60, 3);
    b.fillStyle = isDawn ? "#677282" : "#141925";
    b.fillRect(tx - 34, groundY + 6, 68, H - (groundY + 6));
    b.fillStyle = isDawn ? "#c5cdd9" : "#3c4962";
    b.fillRect(tx - 26, groundY, 52, 1);
    b.fillRect(tx - 14, groundY + 3, 28, 1);
    b.fillRect(tx - 16, groundY + 6, 32, 1);

    const gateH = Math.min(34, Math.max(26, Math.round(H * 0.32)));
    const topY = groundY - gateH;
    b.fillStyle = isDawn ? "#a63338" : "#521f26";
    b.fillRect(tx - 13, topY + 5, 3, gateH - 5);
    b.fillRect(tx + 10, topY + 5, 3, gateH - 5);
    b.fillStyle = isDawn ? "#db5a5a" : "#782f38";
    b.fillRect(tx - 13, topY + 5, 1, gateH - 8);
    b.fillRect(tx + 10, topY + 5, 1, gateH - 8);
    b.fillStyle = isDawn ? "#39424f" : "#12161f";
    b.fillRect(tx - 14, groundY - 4, 5, 4);
    b.fillRect(tx + 9, groundY - 4, 5, 4);

    b.fillStyle = isDawn ? "#b83c40" : "#692830";
    b.fillRect(tx - 22, topY + 2, 44, 3);
    b.fillRect(tx - 25, topY, 5, 2);
    b.fillRect(tx + 20, topY, 5, 2);
    b.fillStyle = isDawn ? "#eb706a" : "#cf7c71";
    b.fillRect(tx - 25, topY, 4, 1);
    b.fillRect(tx + 21, topY, 4, 1);
    b.fillRect(tx - 21, topY + 2, 42, 1);
    b.fillStyle = isDawn ? "#7a2429" : "#3d161c";
    b.fillRect(tx - 19, topY + 5, 38, 2);
    b.fillRect(tx - 17, topY + 10, 34, 3);
    b.fillStyle = "#d2b177";
    b.fillRect(tx - 1, topY + 7, 2, 3);

    // Stone lanterns flanking Torii
    for (const lx of [tx - 22, tx + 19]) {
      b.fillStyle = isDawn ? "#7f8b9c" : "#2b3344";
      b.fillRect(lx, groundY - 8, 3, 8);
      b.fillRect(lx - 1, groundY - 11, 5, 1);
      b.fillStyle = isDawn ? "#e8e3d5" : "#d2b177";
      b.fillRect(lx + 1, groundY - 10, 1, 2);
    }

    // 5) Lush Pink Sakura / Autumn Maple Trees flanking right & mid-right
    const treeX = W - 18;
    b.fillStyle = isDawn ? "#593b35" : "#2b1d21";
    b.fillRect(treeX, groundY - 24, 3, 24);
    b.fillRect(treeX - 5, groundY - 20, 6, 2);
    drawBlossomCanopy(b, treeX - 6, groundY - 26, 13, 8, rnd, mode);
    drawBlossomCanopy(b, treeX + 2, groundY - 29, 11, 7, rnd, mode);
    drawBlossomCanopy(b, treeX - 11, groundY - 21, 9, 6, rnd, mode);

    const tree2X = tx - 36;
    b.fillStyle = isDawn ? "#593b35" : "#2b1d21";
    b.fillRect(tree2X, groundY - 18, 2, 18);
    drawBlossomCanopy(b, tree2X - 2, groundY - 21, 11, 7, rnd, mode);
    drawBlossomCanopy(b, tree2X + 5, groundY - 19, 8, 5, rnd, mode);

    // 6) Foreground Spider Lilies & Grass
    for (let x = Math.round(W * 0.36); x < W - 4; x += 4) {
      if (x >= tx - 28 && x <= tx + 28) continue;
      b.fillStyle = isDawn ? "#3b5936" : "#1f3025";
      b.fillRect(x, groundY - 2 - (x % 3), 1, 2 + (x % 3));
    }
    for (const off of [-64, -52, -45, 34, 43]) {
      const lx = tx + off;
      if (lx > W * 0.35 && lx < W - 5) drawSpiderLily(b, lx, groundY, 6 + (Math.abs(off) % 3), mode);
    }

    petals = Array.from({ length: 16 }, () => ({
      x: W * 0.42 + rnd() * (W * 0.56),
      y: rnd() * H,
      vx: -0.35 - rnd() * 0.35,
      vy: 0.25 + rnd() * 0.35,
      col: isDawn ? (rnd() > 0.45 ? "#ffd2df" : "#e889a2") : (rnd() > 0.45 ? "#f2a4b4" : "#cf6e83"),
    }));

    ctx!.drawImage(bg, 0, 0);
  }

  watchTheme(heroEl, build);

  if (!reduced) {
    let tick = 0;
    let last = 0;
    const loop = (now: number) => {
      if (now - last >= 110) {
        last = now;
        tick++;
        ctx.drawImage(bg, 0, 0);
        if (mode === "dawn") {
          ctx.fillStyle = "#39485e";
          for (const bd of birds) {
            bd.x += bd.vx;
            if (bd.x > W - 4) bd.x = Math.round(W * 0.38);
            const bx = Math.round(bd.x);
            const wing = Math.sin(tick * 0.4 + bd.ph) > 0 ? -1 : 0;
            const by = Math.round(bd.y + Math.sin(tick * 0.15 + bd.ph));
            ctx.fillRect(bx, by, 1, 1);
            ctx.fillRect(bx - 1, by + wing, 1, 1);
            ctx.fillRect(bx + 1, by + wing, 1, 1);
          }
        } else {
          for (const s of stars) {
            if (s.tw && Math.sin(tick * 0.24 + s.ph) < -0.25) continue;
            ctx.fillStyle = s.col;
            ctx.fillRect(s.x, s.y, 1, 1);
            if (s.big && Math.sin(tick * 0.2 + s.ph) > 0.35) {
              ctx.fillRect(s.x - 1, s.y, 3, 1);
              ctx.fillRect(s.x, s.y - 1, 1, 3);
            }
          }
          for (const bc of beacons) {
            if (Math.sin(tick * 0.3 + bc.ph) > 0.1) {
              ctx.fillStyle = "#ff5c5c";
              ctx.fillRect(bc.x, bc.y, 1, 1);
            }
          }
        }
        for (const p of petals) {
          p.x += p.vx + Math.sin(tick * 0.15 + p.y) * 0.18;
          p.y += p.vy;
          if (p.y >= H) { p.y = 0; p.x = W * 0.45 + ((p.x + 37) % (W * 0.54)); }
          if (p.x < W * 0.35) p.x = W - 2;
          ctx.fillStyle = p.col;
          ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
        }
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}

/**
 * 2. Character Card Scene: Glowing Late-Night Ramen Yatai Stall + Pink Sakura Tree + Steam
 */
export function mountCharScene(boxEl: HTMLElement, canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let W = 120;
  let H = 42;
  const bg = document.createElement("canvas");
  let stallX = 60;
  let groundY = 36;

  function build() {
    const r = boxEl.getBoundingClientRect();
    if (r.width < 30 || r.height < 18) return;
    W = Math.max(100, Math.round(r.width / 3));
    H = Math.max(28, Math.round(r.height / 3));
    canvas.width = W;
    canvas.height = H;
    bg.width = W;
    bg.height = H;
    const b = bg.getContext("2d")!;
    const rnd = makeRng(404);
    const isBlood = document.documentElement.classList.contains("blood");

    groundY = H - 5;
    stallX = Math.round(W * 0.56);

    // Night alley sky + distant buildings
    b.fillStyle = "#090c13";
    b.fillRect(0, 0, W, H);
    for (let x = 0; x < W; x += 14) {
      const bh = 12 + Math.floor(rnd() * 14);
      b.fillStyle = "#111622";
      b.fillRect(x, groundY - bh, 12, bh);
      b.fillStyle = "#1f2a3d";
      b.fillRect(x + 2, groundY - bh + 3, 2, 1);
      b.fillRect(x + 7, groundY - bh + 6, 2, 1);
    }

    // Cobblestone alley floor + warm puddle reflection
    b.fillStyle = "#141924";
    b.fillRect(0, groundY, W, H - groundY);
    b.fillStyle = "#222a3a";
    b.fillRect(0, groundY, W, 1);
    for (let x = 4; x < W; x += 7) {
      b.fillStyle = "#1b2230";
      b.fillRect(x, groundY + 2, 4, 1);
    }
    // Warm reflection under ramen stall
    b.fillStyle = "rgba(210, 177, 119, 0.25)";
    b.fillRect(stallX - 20, groundY + 1, 40, 2);

    // Pink Sakura Tree overarching from left
    b.fillStyle = "#2e1e23";
    b.fillRect(10, groundY - 22, 3, 22);
    b.fillRect(13, groundY - 19, 8, 2);
    drawBlossomCanopy(b, 16, groundY - 24, 14, 7, rnd, isBlood ? "blood" : "night");
    drawBlossomCanopy(b, 6, groundY - 20, 9, 5, rnd, isBlood ? "blood" : "night");

    // Ramen Yatai Stall (warm wooden cart + red noren curtains + steaming counter)
    const sy = Math.max(4, groundY - 22);
    // Roof & awning
    b.fillStyle = "#3a2521";
    b.fillRect(stallX - 24, sy, 48, 3);
    b.fillStyle = "#cf7c71";
    b.fillRect(stallX - 25, sy + 2, 50, 1);
    // Warm glowing interior
    b.fillStyle = "#2b1c14";
    b.fillRect(stallX - 20, sy + 3, 40, 11);
    b.fillStyle = "#d2b177";
    b.fillRect(stallX - 18, sy + 4, 36, 7);
    // Noren curtains (3 hanging crimson panels with cream kanji glyphs)
    for (const nx of [stallX - 18, stallX - 6, stallX + 6]) {
      b.fillStyle = "#9c3841";
      b.fillRect(nx, sy + 3, 10, 5);
      b.fillStyle = "#ece8de";
      b.fillRect(nx + 3, sy + 4, 4, 2);
    }
    // Wooden counter & bowls
    b.fillStyle = "#6e472b";
    b.fillRect(stallX - 22, sy + 14, 44, 3);
    b.fillStyle = "#ece8de";
    b.fillRect(stallX - 10, sy + 12, 5, 2); // ramen bowl 1
    b.fillRect(stallX + 4, sy + 12, 5, 2);  // ramen bowl 2
    b.fillStyle = "#cf7c71";
    b.fillRect(stallX - 9, sy + 12, 3, 1);
    // Stall legs & wheel
    b.fillStyle = "#3a2521";
    b.fillRect(stallX - 18, sy + 17, 2, groundY - (sy + 17));
    b.fillRect(stallX + 16, sy + 17, 2, groundY - (sy + 17));
    // Hanging red chochin lanterns on both sides
    for (const lx of [stallX - 25, stallX + 22]) {
      b.fillStyle = "#cf4b57";
      b.fillRect(lx, sy + 4, 3, 5);
      b.fillStyle = "#ffdf8e";
      b.fillRect(lx + 1, sy + 5, 1, 3);
    }

    // Stools & right-side street sign
    b.fillStyle = "#4d3528";
    b.fillRect(stallX - 9, groundY - 4, 3, 4);
    b.fillRect(stallX + 5, groundY - 4, 3, 4);
    b.fillStyle = "#263142";
    b.fillRect(W - 14, groundY - 16, 2, 16);
    b.fillStyle = "#8bb3ad";
    b.fillRect(W - 16, groundY - 16, 6, 4);

    ctx!.drawImage(bg, 0, 0);
  }

  build();
  if (window.ResizeObserver) new ResizeObserver(build).observe(boxEl);
  document.addEventListener("bloodmoon", () => setTimeout(build, 50));

  if (!reduced) {
    let tick = 0;
    let last = 0;
    const loop = (now: number) => {
      if (now - last >= 150) {
        last = now;
        tick++;
        ctx.drawImage(bg, 0, 0);
        // Animated rising steam wisps above both ramen bowls
        const sy = Math.max(4, groundY - 22) + 11;
        ctx.fillStyle = "#ece8de";
        for (const bx of [stallX - 8, stallX + 6]) {
          const off = tick % 4;
          ctx.fillRect(bx + ((tick + 1) & 1), sy - off, 1, 1);
          ctx.fillRect(bx - (tick & 1), sy - ((off + 2) % 4), 1, 1);
        }
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}

/**
 * 3. Latest Card Scene: Midnight Japanese Vending Machine + Neon Alley + Autumn Maple
 */
export function mountLatestScene(boxEl: HTMLElement, canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  function build() {
    const r = boxEl.getBoundingClientRect();
    if (r.width < 30 || r.height < 14) return;
    const W = Math.max(100, Math.round(r.width / 3));
    const H = Math.max(22, Math.round(r.height / 3));
    canvas.width = W;
    canvas.height = H;
    const rnd = makeRng(2026);
    const isBlood = document.documentElement.classList.contains("blood");

    const groundY = H - 4;
    ctx!.fillStyle = "#090c13";
    ctx!.fillRect(0, 0, W, H);

    // Horizon skyline & power poles
    for (let x = 0; x < W; x += 16) {
      const bh = 8 + Math.floor(rnd() * 12);
      ctx!.fillStyle = "#101520";
      ctx!.fillRect(x, groundY - bh, 14, bh);
    }
    // Overhead power lines
    ctx!.fillStyle = "#1d2534";
    ctx!.fillRect(0, 4, W, 1);
    ctx!.fillRect(16, 4, 1, groundY - 4);
    ctx!.fillRect(W - 22, 4, 1, groundY - 4);

    // Glowing Japanese Beverage Vending Machine
    const vx = Math.round(W * 0.36);
    const vh = Math.min(20, groundY - 2);
    const vy = groundY - vh;
    ctx!.fillStyle = "#263144";
    ctx!.fillRect(vx, vy, 12, vh);
    ctx!.fillStyle = "#8fb3e8"; // lit drink display window
    ctx!.fillRect(vx + 2, vy + 2, 8, Math.max(5, Math.floor(vh * 0.45)));
    ctx!.fillStyle = "#cf7c71";
    ctx!.fillRect(vx + 3, vy + 3, 2, 2);
    ctx!.fillStyle = "#a8b893";
    ctx!.fillRect(vx + 6, vy + 3, 2, 2);
    ctx!.fillStyle = "#d2b177";
    ctx!.fillRect(vx + 2, groundY - 4, 6, 2); // pickup slot

    // Pink Autumn/Sakura Tree on right
    const tx = Math.round(W * 0.74);
    ctx!.fillStyle = "#2e1e23";
    ctx!.fillRect(tx, groundY - 14, 2, 14);
    drawBlossomCanopy(ctx!, tx, groundY - 16, 12, 6, rnd, isBlood ? "blood" : "night");

    // Ground & warm vending machine glow on pavement
    ctx!.fillStyle = "#131823";
    ctx!.fillRect(0, groundY, W, H - groundY);
    ctx!.fillStyle = "#232d40";
    ctx!.fillRect(0, groundY, W, 1);
    ctx!.fillStyle = "rgba(143, 179, 232, 0.32)";
    ctx!.fillRect(vx - 3, groundY + 1, 18, 2);

    for (const lx of [8, 24, W - 12]) drawSpiderLily(ctx!, lx, groundY, 5);
  }

  build();
  if (window.ResizeObserver) new ResizeObserver(build).observe(boxEl);
  document.addEventListener("bloodmoon", () => setTimeout(build, 50));
}

/**
 * 4. Ranks Card Scene: Multi-Tiered Japanese Pagoda + Pink Trees + Moonlit Pond
 */
export function mountRanksScene(boxEl: HTMLElement, canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  function build() {
    const r = boxEl.getBoundingClientRect();
    if (r.width < 30 || r.height < 18) return;
    const W = Math.max(90, Math.round(r.width / 3));
    const H = Math.max(28, Math.round(r.height / 3));
    canvas.width = W;
    canvas.height = H;
    const rnd = makeRng(888);
    const isBlood = document.documentElement.classList.contains("blood");

    const groundY = H - 6;
    // Dithered sky
    for (let y = 0; y < H; y++) {
      ctx!.fillStyle = y / H > 0.55 ? "#121723" : "#090c13";
      ctx!.fillRect(0, y, W, 1);
    }
    // Stars
    for (let i = 0; i < 18; i++) {
      ctx!.fillStyle = i % 3 === 0 ? "#8fb3e8" : "#ece8de";
      ctx!.fillRect(Math.floor(rnd() * W), Math.floor(rnd() * (groundY - 12)), 1, 1);
    }
    // Small Moon in upper left
    drawMoon(ctx!, 16, Math.min(12, Math.floor(H * 0.3)), 6, isBlood);

    // 3-Tiered Japanese Pagoda (centered)
    const px = Math.round(W * 0.54);
    const tiers = Math.min(3, Math.max(2, Math.floor((groundY - 6) / 9)));
    for (let t = 0; t < tiers; t++) {
      const ty = groundY - (t + 1) * 8;
      const w = 22 - t * 4;
      // Warm interior walls
      ctx!.fillStyle = "#2b1920";
      ctx!.fillRect(px - Math.floor(w / 2) + 2, ty + 3, w - 4, 5);
      // Glowing paper window
      ctx!.fillStyle = "#d2b177";
      ctx!.fillRect(px - 2, ty + 4, 4, 3);
      // Curved pagoda roof eaves
      ctx!.fillStyle = "#4d232b";
      ctx!.fillRect(px - Math.floor(w / 2) - 2, ty + 1, w + 4, 2);
      ctx!.fillStyle = "#cf7c71";
      ctx!.fillRect(px - Math.floor(w / 2) - 3, ty, 3, 1);
      ctx!.fillRect(px + Math.floor(w / 2), ty, 3, 1);
      ctx!.fillRect(px - Math.floor(w / 2) - 1, ty + 1, w + 2, 1);
    }
    // Spire (sōrin)
    const spireBase = groundY - tiers * 8;
    ctx!.fillStyle = "#d2b177";
    ctx!.fillRect(px, Math.max(2, spireBase - 6), 1, 6);

    // Pink Autumn/Sakura Trees flanking Pagoda
    for (const [tx, rad] of [[px - 24, 9], [px + 24, 10]] as const) {
      if (tx < 8 || tx > W - 8) continue;
      ctx!.fillStyle = "#2b1d21";
      ctx!.fillRect(tx, groundY - 12, 2, 12);
      drawBlossomCanopy(ctx!, tx, groundY - 14, rad, 5, rnd, isBlood ? "blood" : "night");
    }

    // Water pond & moon reflection at base
    ctx!.fillStyle = "#0e1522";
    ctx!.fillRect(0, groundY, W, H - groundY);
    ctx!.fillStyle = "#213047";
    ctx!.fillRect(0, groundY, W, 1);
    ctx!.fillStyle = "#d2b177";
    ctx!.fillRect(px - 2, groundY + 2, 4, 1);
    ctx!.fillStyle = "#ece8de";
    ctx!.fillRect(14, groundY + 2, 5, 1);
  }

  build();
  if (window.ResizeObserver) new ResizeObserver(build).observe(boxEl);
  document.addEventListener("bloodmoon", () => setTimeout(build, 50));
}

/**
 * 5. Phone & Card Avatar-Side Scene (focused 3-element composition on a 2px pixel grid):
 *    Moon/Sun + Gnarled Pink Sakura Tree + Stone Tōrō Lantern over Mirrored Water.
 *    Reflects BOTH sky light (moon/sun), lantern glow, AND the overhanging Sakura tree in the pond.
 */
export function mountAvatarSideScene(boxEl: HTMLElement, canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let W = 112;
  let H = 74;
  const bg = document.createElement("canvas");
  let stars: { x: number; y: number; tw: boolean; ph: number; col: string }[] = [];
  let petals: { x: number; y: number; vx: number; vy: number; col: string }[] = [];
  let ripples: { x: number; y: number; len: number; col: string; ph: number }[] = [];
  let waterY = 54;
  let lx = 64;
  let bankY = 52;
  let mode: ThemeMode = "night";

  function build() {
    const r = boxEl.getBoundingClientRect();
    if (r.width < 24 || r.height < 24) return;
    W = Math.max(84, Math.round(r.width / 2));
    H = Math.max(68, Math.round(r.height / 2));
    canvas.width = W;
    canvas.height = H;
    bg.width = W;
    bg.height = H;
    const b = bg.getContext("2d")!;
    const rnd = makeRng(909);
    mode = getThemeMode();
    const isBlood = mode === "blood";
    const isDawn = mode === "dawn";

    // Extra generous pond height so tree trunk + canopy reflect cleanly underneath
    waterY = H - Math.max(19, Math.round(H * 0.27));
    bankY = waterY - 2;
    const mx = Math.round(W * 0.77);
    const my = Math.max(14, Math.round(H * 0.25));
    const mr = Math.min(13, Math.max(8, Math.round(H * 0.15)));

    // 1) Bayer-dithered sky + sun/moon halo
    for (let y = 0; y < bankY; y++) {
      for (let x = 0; x < W; x++) {
        const d = BAYER4[y & 3][x & 3] / 16;
        const t = y / bankY;
        let col = isDawn ? "#82b2e3" : isBlood ? "#10080a" : "#080b12";
        if (isDawn) {
          if (t + (d - 0.5) * 0.15 > 0.70) col = "#e6dfd2";
          else if (t + (d - 0.5) * 0.15 > 0.40) col = "#b5d6ee";
        } else {
          if (t + (d - 0.5) * 0.15 > 0.72) col = isBlood ? "#281116" : "#151b2b";
          else if (t + (d - 0.5) * 0.15 > 0.42) col = isBlood ? "#1a0c10" : "#0e1320";
        }

        const dm = Math.hypot(x - mx, y - my);
        if (dm >= mr && dm < mr + 16) {
          const glow = 1 - (dm - mr) / 16;
          if (glow > d * 0.85 + 0.14) {
            col = isDawn
              ? (glow > 0.62 ? "#fde29c" : "#efd08f")
              : isBlood
                ? (glow > 0.62 ? "#471e1f" : "#271214")
                : (glow > 0.62 ? "#28364f" : "#151f31");
          }
        }
        b.fillStyle = col;
        b.fillRect(x, y, 1, 1);
      }
    }

    stars = [];
    if (!isDawn) {
      for (let i = 0; i < 20; i++) {
        const sx = Math.floor(4 + rnd() * (W - 8));
        const sy = Math.floor(3 + rnd() * (bankY - 22));
        if (Math.hypot(sx - mx, sy - my) < mr + 6) continue;
        stars.push({
          x: sx, y: sy, tw: i % 3 === 0, ph: rnd() * 6.28,
          col: i % 6 === 0 ? "#8fb3e8" : "#e6e1d6",
        });
      }
    }

    if (isDawn) {
      drawSun(b, mx, my, mr);
      drawPixelCloud(b, Math.round(W * 0.50), Math.max(8, my - 2), 18, 3, mode);
      drawPixelCloud(b, Math.max(18, Math.round(W * 0.16)), Math.max(10, my + 4), 14, 2, mode);
    } else {
      drawMoon(b, mx, my, mr, isBlood);
      b.fillStyle = isBlood ? "#2a1417" : "#192234";
      b.fillRect(mx - mr - 10, my + mr - 4, 15, 2);
      b.fillRect(mx - mr - 6, my + mr - 6, 9, 2);
      b.fillStyle = isBlood ? "#3b1c20" : "#243149";
      b.fillRect(mx + 2, my + mr - 2, 13, 1);
    }

    // 2) Grassy/rocky left shoreline ledge stopping cleanly at waterY
    const bankEnd = Math.round(W * 0.65);
    for (let x = 0; x < bankEnd; x++) {
      const curve = x > bankEnd - 12 ? Math.floor((x - (bankEnd - 12)) / 4) : 0;
      const topY = bankY - 3 + curve;
      const h = waterY - topY;
      if (h <= 0) continue;
      b.fillStyle = isDawn ? "#6b798c" : "#161b26";
      b.fillRect(x, topY, 1, h);
      b.fillStyle = isDawn
        ? ((x + curve) % 5 === 0 ? "#668a58" : "#4e7044")
        : ((x + curve) % 5 === 0 ? "#3c4b39" : "#28342a");
      b.fillRect(x, topY, 1, 1);
      if (x % 6 === 0 && h > 2) {
        b.fillStyle = isDawn ? "#8a98ab" : "#262f42";
        b.fillRect(x, topY + 2, 2, 1);
      }
    }

    // 3) Gnarled Sakura Tree on left bank leaning toward center
    const tx = Math.round(W * 0.2);
    const trunkBaseY = bankY - 2;
    const spine: readonly [number, number, number][] = [
      [tx - 1, trunkBaseY, 6],
      [tx - 1, trunkBaseY - 3, 5],
      [tx, trunkBaseY - 6, 5],
      [tx + 2, trunkBaseY - 9, 4],
      [tx + 4, trunkBaseY - 12, 4],
      [tx + 7, trunkBaseY - 15, 3],
      [tx + 10, trunkBaseY - 18, 3],
      [tx + 13, trunkBaseY - 21, 2],
    ];
    for (const [sx, sy, sw] of spine) {
      b.fillStyle = isDawn ? "#3d2729" : "#1d1216";
      b.fillRect(sx, sy, sw, 3);
      b.fillStyle = isDawn ? "#5e3e3d" : "#362228";
      b.fillRect(sx + 1, sy, Math.max(1, sw - 2), 3);
      b.fillStyle = isDawn ? "#875f58" : "#52353d";
      b.fillRect(sx + sw - 1, sy, 1, 2);
    }
    b.fillStyle = isDawn ? "#4d3332" : "#2c1b20";
    b.fillRect(tx - 5, trunkBaseY + 1, 4, 2);
    b.fillRect(tx + 5, trunkBaseY + 1, 4, 2);

    // Secondary branches
    b.fillStyle = isDawn ? "#4a3030" : "#29181d";
    b.fillRect(tx + 2, trunkBaseY - 14, 1, 2);
    b.fillRect(tx - 6, trunkBaseY - 17, 9, 2);
    b.fillRect(tx + 12, trunkBaseY - 20, 14, 2);
    b.fillRect(tx + 22, trunkBaseY - 23, 8, 1);

    // Sculpted Blossom Clouds (saved as array so the exact clusters mirror in the pond)
    const clusters: readonly [number, number, number, number][] = [
      [tx - 5, trunkBaseY - 21, 11, 7],
      [tx + 9, trunkBaseY - 27, 13, 8],
      [tx + 23, trunkBaseY - 23, 10, 6],
      [tx + 16, trunkBaseY - 18, 7, 4],
    ];
    for (const [cx, cy, rx, ry] of clusters) {
      drawBlossomCanopy(b, cx, cy, rx, ry, rnd, mode);
    }

    // 4) Carved Stone Lantern (Tōrō) standing beside the water
    lx = Math.round(W * 0.52);
    const lBase = bankY - 1;
    b.fillStyle = isDawn ? "#727e91" : "#232b3b";
    b.fillRect(lx - 2, lBase - 2, 5, 2);
    b.fillRect(lx - 1, lBase - 7, 3, 5);
    b.fillStyle = isDawn ? "#9ca8ba" : "#3a465e";
    b.fillRect(lx + 1, lBase - 7, 1, 5);
    b.fillStyle = isDawn ? "#8490a3" : "#2e384d";
    b.fillRect(lx - 3, lBase - 9, 7, 2);
    b.fillStyle = isDawn ? "#b5c1d1" : "#4b5a78";
    b.fillRect(lx + 2, lBase - 9, 2, 1);
    // Firebox: warm cream paper in day, golden amber flame glow at night
    b.fillStyle = isDawn ? "#727e91" : "#232b3b";
    b.fillRect(lx - 2, lBase - 14, 5, 5);
    b.fillStyle = isDawn ? "#efe7cf" : "#f2b857";
    b.fillRect(lx - 1, lBase - 13, 3, 3);
    b.fillStyle = isDawn ? "#f7dca0" : "#ffe5a3";
    b.fillRect(lx, lBase - 12, 1, 2);
    b.fillStyle = isDawn ? "#695d4c" : "#5c3d1e";
    b.fillRect(lx - 1, lBase - 12, 3, 1);
    b.fillStyle = isDawn ? "#808ca0" : "#2d374c";
    b.fillRect(lx - 4, lBase - 16, 9, 2);
    b.fillRect(lx - 2, lBase - 17, 5, 1);
    b.fillStyle = isDawn ? "#bac6d6" : "#5a6b8c";
    b.fillRect(lx - 4, lBase - 16, 2, 1);
    b.fillRect(lx + 3, lBase - 16, 2, 1);
    b.fillStyle = isDawn ? "#9ca8ba" : "#485673";
    b.fillRect(lx, lBase - 19, 1, 2);

    // 5) Calm Pond with Sky/Moon/Sun Gradient + FULL Sakura Tree & Blossom Reflection!
    for (let y = waterY; y < H; y++) {
      const depth = (y - waterY) / Math.max(1, H - waterY);
      b.fillStyle = isDawn
        ? (depth < 0.25 ? "#8fb5d9" : depth < 0.65 ? "#719bc4" : "#577fa8")
        : isBlood
          ? (depth < 0.25 ? "#1e1015" : depth < 0.65 ? "#150b0f" : "#0e080a")
          : (depth < 0.25 ? "#131c2e" : depth < 0.65 ? "#0d1422" : "#090e18");
      b.fillRect(0, y, W, 1);
    }

    // Mirror vertical helper (compressed slightly by 0.56 for realistic water perspective)
    const mirrorY = (origY: number) => waterY + Math.round((waterY - origY) * 0.56);

    // Reflect Gnarled Sakura Trunk & Leaning Bough upside-down in water
    for (const [sx, sy, sw] of spine) {
      const ry = mirrorY(sy);
      if (ry < waterY + 1 || ry >= H) continue;
      const wobble = Math.round(Math.sin(ry * 1.4) * 1);
      b.fillStyle = isDawn ? "#524a5e" : "#1c131c";
      b.fillRect(sx + wobble, ry, sw, 2);
      b.fillStyle = isDawn ? "#6b5d70" : "#2e1f2b";
      b.fillRect(sx + 1 + wobble, ry, Math.max(1, sw - 2), 1);
    }

    // Reflect all 4 Sakura Blossom Canopy clusters in water with scanline ripples
    const reflRnd = makeRng(1909);
    for (const [cx, cy, rx, ry] of clusters) {
      const rcy = mirrorY(cy);
      const rry = Math.max(2, Math.round(ry * 0.56));
      drawBlossomCanopy(b, cx, rcy, rx, rry, reflRnd, mode, true, waterY + 1, H);
    }

    // Subtle reflected Stone Lantern silhouette below lx
    for (let dy = 1; dy <= Math.min(8, H - waterY - 1); dy++) {
      const rw = dy <= 3 ? 3 : 5;
      const wobble = (dy % 2 === 0 ? 1 : -1);
      b.fillStyle = isDawn ? "#62738c" : "#1c2333";
      b.fillRect(lx - Math.floor(rw / 2) + wobble, waterY + dy, rw, 1);
    }

    // Shoreline rim highlight
    b.fillStyle = isDawn ? "#c7ddf0" : "#263652";
    b.fillRect(0, waterY, W, 1);

    // Shimmer ripples queued for animation (Sun/Moon + Lantern + Sakura Blossom shimmer!)
    const lunar = moonPhase(new Date());
    const skyReflectScale = isDawn ? 1 : 0.35 + 0.65 * lunar.illumination;
    ripples = [];
    for (let y = waterY + 2; y < H - 1; y += 2) {
      const spread = Math.max(1, Math.round((2 + Math.floor((y - waterY) * 0.45)) * skyReflectScale));
      ripples.push({
        x: mx - Math.floor(spread / 2),
        y,
        len: spread,
        col: isDawn
          ? ((y - waterY) % 4 === 2 ? "#fff6cc" : "#f7d488")
          : ((y - waterY) % 4 === 2 ? (isBlood ? "#df9e87" : "#dcd8cc") : (isBlood ? "#8f4e48" : "#6c87b0")),
        ph: y * 0.9,
      });
      if (y - waterY < 10) {
        ripples.push({
          x: lx - 1,
          y,
          len: 3,
          col: isDawn ? "#e6e0c8" : ((y - waterY) % 4 === 2 ? "#f2b857" : "#8c6129"),
          ph: y * 1.3 + 2.0,
        });
      }
      // Subtle shimmering water lines gliding across reflected sakura canopy
      if (y > waterY + 4 && y < H - 2 && ((y - waterY) % 4 === 0)) {
        ripples.push({
          x: tx - 2 + ((y * 3) % 14),
          y,
          len: 6,
          col: isDawn ? "#b5d6ee" : (isBlood ? "#2b131b" : "#1c2a40"),
          ph: y * 0.7 + 1.1,
        });
      }
    }

    // Just 5 slow drifting sakura petals
    petals = Array.from({ length: 5 }, (_, i) => ({
      x: tx + rnd() * (W - tx - 4),
      y: 8 + i * ((waterY - 12) / 5),
      vx: -0.2 - rnd() * 0.14,
      vy: 0.16 + rnd() * 0.14,
      col: isDawn ? (i % 2 === 0 ? "#ffd2df" : "#e889a2") : (i % 2 === 0 ? "#f2a4b4" : "#cf6e83"),
    }));

    ctx!.drawImage(bg, 0, 0);
  }

  watchTheme(boxEl, build);

  if (!reduced) {
    let tick = 0;
    let last = 0;
    const loop = (now: number) => {
      if (now - last >= 140) {
        last = now;
        tick++;
        ctx.drawImage(bg, 0, 0);
        if (mode !== "dawn") {
          for (const s of stars) {
            if (s.tw && Math.sin(tick * 0.22 + s.ph) < -0.25) continue;
            ctx.fillStyle = s.col;
            ctx.fillRect(s.x, s.y, 1, 1);
          }
        }
        for (const rp of ripples) {
          const shift = Math.round(Math.sin(tick * 0.28 + rp.ph) * 1.2);
          ctx.fillStyle = rp.col;
          ctx.fillRect(rp.x + shift, rp.y, rp.len, 1);
        }
        for (const p of petals) {
          p.x += p.vx + Math.sin(tick * 0.16 + p.y * 0.2) * 0.15;
          p.y += p.vy;
          if (p.y >= waterY - 1) { p.y = 6; p.x = Math.round(W * 0.25) + ((p.x + 19) % Math.max(20, W - 26)); }
          if (p.x < 2) p.x = W - 6;
          ctx.fillStyle = p.col;
          ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
        }
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}

/**
 * 6. About Page Scene (focused 3-element Shrine Study on a 2px pixel grid):
 *    Moon/Sun + Mist + Crimson Torii Shrine Gate + Spider Lilies & Fireflies/Butterflies.
 */
export function mountAboutScene(boxEl: HTMLElement, canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let W = 120;
  let H = 120;
  const bg = document.createElement("canvas");
  let stars: { x: number; y: number; tw: boolean; ph: number; col: string }[] = [];
  let fireflies: { x: number; y: number; vx: number; vy: number; ph: number; col: string }[] = [];
  let groundY = 96;
  let mode: ThemeMode = "night";

  function build() {
    const r = boxEl.getBoundingClientRect();
    if (r.width < 24 || r.height < 24) return;
    W = Math.max(82, Math.round(r.width / 2));
    H = Math.max(70, Math.round(r.height / 2));
    canvas.width = W;
    canvas.height = H;
    bg.width = W;
    bg.height = H;
    const b = bg.getContext("2d")!;
    const rnd = makeRng(4242);
    mode = getThemeMode();
    const isBlood = mode === "blood";
    const isDawn = mode === "dawn";

    groundY = H - Math.max(8, Math.round(H * 0.12));
    const mx = Math.round(W * 0.25);
    const my = Math.max(14, Math.round(H * 0.23));
    const mr = Math.min(14, Math.max(8, Math.round(Math.min(W, H) * 0.13)));

    // 1) Bayer-dithered sky & sun/moon glow + soft morning/night mist band near ground
    for (let y = 0; y < groundY; y++) {
      for (let x = 0; x < W; x++) {
        const d = BAYER4[y & 3][x & 3] / 16;
        const t = y / groundY;
        let col = isDawn ? "#7baae0" : isBlood ? "#10080a" : "#080b12";
        if (isDawn) {
          if (t + (d - 0.5) * 0.14 > 0.72) col = "#e6dfd2";
          else if (t + (d - 0.5) * 0.14 > 0.42) col = "#afd2ed";
        } else {
          if (t + (d - 0.5) * 0.14 > 0.72) col = isBlood ? "#291116" : "#151c2c";
          else if (t + (d - 0.5) * 0.14 > 0.44) col = isBlood ? "#1a0d11" : "#0e1320";
        }

        const dm = Math.hypot(x - mx, y - my);
        if (dm >= mr && dm < mr + 16) {
          const glow = 1 - (dm - mr) / 16;
          if (glow > d * 0.88 + 0.14) {
            col = isDawn
              ? (glow > 0.62 ? "#fde29c" : "#efd08f")
              : isBlood
                ? (glow > 0.62 ? "#471e1f" : "#261214")
                : (glow > 0.62 ? "#28364f" : "#151f31");
          }
        }
        if (y > groundY - 12) {
          const mist = (y - (groundY - 12)) / 12;
          if (mist * 0.85 > d + 0.2) {
            col = isDawn ? "#eef2f6" : isBlood ? "#36181c" : "#1f2a3f";
          }
        }
        b.fillStyle = col;
        b.fillRect(x, y, 1, 1);
      }
    }

    stars = [];
    if (!isDawn) {
      for (let i = 0; i < 22; i++) {
        const sx = Math.floor(4 + rnd() * (W - 8));
        const sy = Math.floor(3 + rnd() * (groundY - 24));
        if (Math.hypot(sx - mx, sy - my) < mr + 6) continue;
        stars.push({
          x: sx, y: sy, tw: i % 3 === 0, ph: rnd() * 6.28,
          col: i % 6 === 0 ? "#8fb3e8" : "#ece8de",
        });
      }
    }

    if (isDawn) {
      drawSun(b, mx, my, mr);
      drawPixelCloud(b, mx + mr + 16, my + 2, 18, 3, mode);
      drawPixelCloud(b, Math.round(W * 0.72), Math.max(10, my - 3), 16, 3, mode);
    } else {
      drawMoon(b, mx, my, mr, isBlood);
      b.fillStyle = isBlood ? "#2b1518" : "#1a2438";
      b.fillRect(mx + mr - 4, my + 2, 16, 2);
      b.fillRect(mx + mr, my, 10, 2);
      b.fillStyle = isBlood ? "#3b1c20" : "#243149";
      b.fillRect(Math.max(2, mx - mr - 8), my - 4, 12, 1);
    }

    // 2) Grand Vermilion Torii Gate on stepped stone platform (right-center anchor)
    const tx = Math.round(W * 0.63);
    const gateW = Math.min(36, Math.max(26, Math.round(W * 0.3)));
    const pOff = Math.floor(gateW * 0.32);
    const gateH = Math.min(62, Math.max(36, Math.round(groundY * 0.66)));
    const topY = groundY - gateH;

    // Stepped stone foundation stairs
    b.fillStyle = isDawn ? "#7a8699" : "#19202e";
    b.fillRect(tx - pOff - 8, groundY - 4, pOff * 2 + 16, 4);
    b.fillStyle = isDawn ? "#94a0b3" : "#263145";
    b.fillRect(tx - pOff - 5, groundY - 7, pOff * 2 + 10, 3);
    b.fillStyle = isDawn ? "#c2ccd9" : "#485875";
    b.fillRect(tx - pOff - 5, groundY - 7, pOff * 2 + 10, 1);
    b.fillRect(tx - pOff - 8, groundY - 4, pOff * 2 + 16, 1);
    b.fillStyle = isDawn ? "#5d8250" : "#3c4b39";
    b.fillRect(tx - pOff - 4, groundY - 7, 3, 1);
    b.fillRect(tx + pOff + 1, groundY - 4, 4, 1);

    // Torii pillars with 3-tone cylindrical shading
    const pillTop = topY + 6;
    const pillH = groundY - 7 - pillTop;
    for (const px of [tx - pOff, tx + pOff - 3]) {
      b.fillStyle = isDawn ? "#962a2e" : "#612029";
      b.fillRect(px, pillTop, 3, pillH);
      b.fillStyle = isDawn ? "#c44545" : "#8a2f39";
      b.fillRect(px, pillTop, 2, pillH);
      b.fillStyle = isDawn ? "#eb706a" : "#cf676a";
      b.fillRect(px, pillTop, 1, pillH);
      b.fillStyle = isDawn ? "#39424f" : "#11161f";
      b.fillRect(px - 1, groundY - 11, 5, 4);
      b.fillStyle = isDawn ? "#6b788c" : "#2b364a";
      b.fillRect(px - 1, groundY - 11, 2, 1);
    }

    // Lower crossbeam (nuki)
    const nukiY = topY + 13;
    b.fillStyle = isDawn ? "#8f282c" : "#591d25";
    b.fillRect(tx - pOff - 6, nukiY, pOff * 2 + 12, 3);
    b.fillStyle = isDawn ? "#db5a5a" : "#96333d";
    b.fillRect(tx - pOff - 6, nukiY, pOff * 2 + 12, 1);
    b.fillStyle = isDawn ? "#353d4a" : "#141821";
    b.fillRect(tx - pOff - 1, nukiY - 1, 5, 1);
    b.fillRect(tx + pOff - 4, nukiY - 1, 5, 1);

    // Upper curved roof lintel (kasagi + shimaki)
    const halfCap = Math.floor(gateW / 2) + 4;
    b.fillStyle = isDawn ? "#394252" : "#202533";
    b.fillRect(tx - halfCap, topY + 1, halfCap * 2, 2);
    b.fillRect(tx - halfCap - 3, topY - 1, 4, 2);
    b.fillRect(tx + halfCap - 1, topY - 1, 4, 2);
    b.fillStyle = isDawn ? "#b5c2d4" : "#7a8aa6";
    b.fillRect(tx - halfCap - 3, topY - 1, 4, 1);
    b.fillRect(tx - halfCap, topY + 1, halfCap, 1);
    b.fillRect(tx + halfCap, topY - 1, 3, 1);
    b.fillStyle = isDawn ? "#bd3b3e" : "#7a2730";
    b.fillRect(tx - halfCap + 2, topY + 3, halfCap * 2 - 4, 3);
    b.fillStyle = isDawn ? "#eb706a" : "#cf676a";
    b.fillRect(tx - halfCap + 2, topY + 3, halfCap - 2, 1);

    // Central shrine nameplate (gakuzuka)
    b.fillStyle = isDawn ? "#353d4a" : "#181d26";
    b.fillRect(tx - 2, topY + 5, 5, 9);
    b.fillStyle = "#d2b177";
    b.fillRect(tx - 1, topY + 6, 3, 7);
    b.fillStyle = "#2b161b";
    b.fillRect(tx, topY + 7, 1, 5);

    // 3) Textured mossy foreground meadow, stone shrine path & Crimson Spider Lilies
    for (let y = groundY; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const d = BAYER4[y & 3][x & 3] / 16;
        const depth = (y - groundY) / Math.max(1, H - groundY);
        const onPath = Math.abs(x - tx) < pOff - 2 + Math.round(depth * 5);
        if (onPath && ((x + y * 3) % 5 !== 0)) {
          b.fillStyle = isDawn
            ? (d > 0.55 ? "#9ba6b8" : "#7f8a9c")
            : (d > 0.55 ? "#2e394d" : "#1d2536");
        } else {
          b.fillStyle = isDawn
            ? (d > 0.68 ? "#699153" : d > 0.35 ? "#507342" : "#3b5933")
            : (d > 0.68 ? "#2b402c" : d > 0.35 ? "#1b2b20" : "#121d17");
        }
        b.fillRect(x, y, 1, 1);
      }
    }
    for (let x = 0; x < W; x++) {
      const h = (x * 7 + 3) % 4;
      b.fillStyle = isDawn
        ? (x % 3 === 0 ? "#709958" : "#517543")
        : (x % 3 === 0 ? "#314a32" : "#1d2e23");
      b.fillRect(x, groundY - h, 1, h + 1);
    }

    const lilySpots = [
      [Math.round(W * 0.09), 7],
      [Math.round(W * 0.17), 9],
      [Math.round(W * 0.27), 6],
      [Math.round(W * 0.36), 8],
      [Math.round(W * 0.87), 7],
      [Math.round(W * 0.94), 6],
    ];
    for (const [lx, lh] of lilySpots) {
      if (lx > 4 && lx < W - 4) drawSpiderLily(b, lx, groundY + 1, lh, mode);
    }

    // Butterflies / bright petals in dawn, golden-jade fireflies at night
    fireflies = Array.from({ length: 7 }, (_, i) => ({
      x: 8 + rnd() * (W - 16),
      y: groundY - 6 - rnd() * Math.min(26, Math.round(groundY * 0.4)),
      vx: (rnd() - 0.5) * 0.3,
      vy: (rnd() - 0.5) * 0.18,
      ph: i * 1.1,
      col: isDawn
        ? (i % 2 === 0 ? "#ffffff" : "#ffd2df")
        : (i % 3 === 0 ? "#a8b893" : "#ffe08a"),
    }));

    ctx!.drawImage(bg, 0, 0);
  }

  watchTheme(boxEl, build);

  if (!reduced) {
    let tick = 0;
    let last = 0;
    const loop = (now: number) => {
      if (now - last >= 140) {
        last = now;
        tick++;
        ctx.drawImage(bg, 0, 0);
        if (mode !== "dawn") {
          for (const s of stars) {
            if (s.tw && Math.sin(tick * 0.24 + s.ph) < -0.25) continue;
            ctx.fillStyle = s.col;
            ctx.fillRect(s.x, s.y, 1, 1);
          }
        }
        for (const f of fireflies) {
          f.x += f.vx + Math.sin(tick * 0.2 + f.ph) * 0.25;
          f.y += f.vy + Math.cos(tick * 0.25 + f.ph) * 0.15;
          if (f.x < 4) f.x = W - 6;
          if (f.x > W - 4) f.x = 6;
          if (f.y < 10) f.y = groundY - 8;
          if (f.y > groundY - 2) f.y = groundY - 14;
          if (mode === "dawn" || Math.sin(tick * 0.35 + f.ph) > -0.35) {
            ctx.fillStyle = f.col;
            ctx.fillRect(Math.round(f.x), Math.round(f.y), 1, 1);
          }
        }
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}
