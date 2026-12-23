import * as fs from "node:fs";
import * as path from "node:path";
import * as zlib from "node:zlib";

// A cat secretly running a Christmas bakery at night.
// Deterministic pixel painting: every shape below is drawn by hand-coded
// geometry into an RGBA framebuffer, then encoded as a PNG with node:zlib.

const W = 1024;
const H = 1024;
const px = new Uint8Array(W * H * 4);

type RGB = [number, number, number];

function blend(x: number, y: number, c: RGB, a: number): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 4;
  px[i] = Math.round(px[i] * (1 - a) + c[0] * a);
  px[i + 1] = Math.round(px[i + 1] * (1 - a) + c[1] * a);
  px[i + 2] = Math.round(px[i + 2] * (1 - a) + c[2] * a);
  px[i + 3] = 255;
}

function rect(x0: number, y0: number, x1: number, y1: number, c: RGB, a = 1): void {
  for (let y = Math.max(0, Math.floor(y0)); y < Math.min(H, y1); y++)
    for (let x = Math.max(0, Math.floor(x0)); x < Math.min(W, x1); x++) blend(x, y, c, a);
}

function ellipse(cx: number, cy: number, rx: number, ry: number, c: RGB, a = 1): void {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      if (dx * dx + dy * dy <= 1) blend(x, y, c, a);
    }
}

function circle(cx: number, cy: number, r: number, c: RGB, a = 1): void {
  ellipse(cx, cy, r, r, c, a);
}

function ring(cx: number, cy: number, rOut: number, rIn: number, c: RGB, a = 1): void {
  for (let y = Math.floor(cy - rOut); y <= cy + rOut; y++)
    for (let x = Math.floor(cx - rOut); x <= cx + rOut; x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d <= rOut && d >= rIn) blend(x, y, c, a);
    }
}

function tri(
  x1: number, y1: number, x2: number, y2: number, x3: number, y3: number,
  c: RGB, a = 1,
): void {
  const minX = Math.floor(Math.min(x1, x2, x3));
  const maxX = Math.ceil(Math.max(x1, x2, x3));
  const minY = Math.floor(Math.min(y1, y2, y3));
  const maxY = Math.ceil(Math.max(y1, y2, y3));
  const den = (y2 - y3) * (x1 - x3) + (x3 - x2) * (y1 - y3);
  for (let y = minY; y <= maxY; y++)
    for (let x = minX; x <= maxX; x++) {
      const w1 = ((y2 - y3) * (x - x3) + (x3 - x2) * (y - y3)) / den;
      const w2 = ((y3 - y1) * (x - x3) + (x1 - x3) * (y - y3)) / den;
      const w3 = 1 - w1 - w2;
      if (w1 >= 0 && w2 >= 0 && w3 >= 0) blend(x, y, c, a);
    }
}

function line(x1: number, y1: number, x2: number, y2: number, w: number, c: RGB, a = 1): void {
  const steps = Math.max(2, Math.ceil(Math.hypot(x2 - x1, y2 - y1)));
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    circle(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, w / 2, c, a);
  }
}

function arc(cx: number, cy: number, r: number, a0: number, a1: number, w: number, c: RGB, alpha = 1): void {
  const steps = Math.max(8, Math.ceil(Math.abs(a1 - a0) * r));
  for (let s = 0; s <= steps; s++) {
    const t = a0 + ((a1 - a0) * s) / steps;
    circle(cx + Math.cos(t) * r, cy + Math.sin(t) * r, w / 2, c, alpha);
  }
}

// Deterministic pseudo-random for snow / sprinkles (fixed seed, stable art).
let seed = 20261223;
function rand(): number {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
}

// ---------- palette ----------
const NAVY: RGB = [24, 26, 58];
const PLUM: RGB = [52, 32, 66];
const WALL: RGB = [74, 44, 62];
const WOOD_D: RGB = [92, 54, 34];
const WOOD: RGB = [138, 86, 50];
const WOOD_L: RGB = [184, 126, 76];
const CREAM: RGB = [252, 240, 214];
const WHITE: RGB = [255, 252, 246];
const ORANGE: RGB = [238, 146, 62];
const ORANGE_D: RGB = [198, 102, 38];
const ORANGE_L: RGB = [252, 188, 110];
const PINK: RGB = [244, 130, 140];
const RED: RGB = [196, 44, 52];
const GREEN: RGB = [42, 110, 66];
const GREEN_D: RGB = [28, 80, 50];
const GOLD: RGB = [246, 190, 84];
const BROWN: RGB = [120, 72, 40];
const GINGER: RGB = [166, 102, 54];
const DARK: RGB = [38, 26, 30];

// ---------- background: warm night bakery wall ----------
for (let y = 0; y < H; y++) {
  const t = y / H;
  const c: RGB = [
    Math.round(PLUM[0] + (WALL[0] - PLUM[0]) * t),
    Math.round(PLUM[1] + (WALL[1] - PLUM[1]) * t),
    Math.round(PLUM[2] + (WALL[2] - PLUM[2]) * t),
  ];
  rect(0, y, W, y + 1, c);
}
// subtle wall planks
for (let x = 64; x < W; x += 128) rect(x, 0, x + 3, 700, [60, 36, 54], 0.55);

// ---------- arched night window behind the cat ----------
const winX0 = 272, winX1 = 752, winTop = 92, winBot = 620;
for (let y = winTop; y < winBot; y++)
  for (let x = winX0; x < winX1; x++) {
    const archCy = winTop + (winX1 - winX0) / 2;
    const inside = y >= archCy || Math.hypot(x - 512, y - archCy) <= (winX1 - winX0) / 2;
    if (!inside) continue;
    const t = (y - winTop) / (winBot - winTop);
    blend(x, y, [
      Math.round(NAVY[0] + 30 * t),
      Math.round(NAVY[1] + 26 * t),
      Math.round(NAVY[2] + 34 * t),
    ], 1);
  }
// moon + halo, clear of the chef hat
circle(688, 182, 52, GOLD, 0.16);
circle(688, 182, 37, [250, 230, 170]);
circle(674, 172, 7, [238, 212, 148]);
circle(700, 196, 5.5, [238, 212, 148]);
// stars + falling snow in the window
for (let i = 0; i < 90; i++) {
  const x = winX0 + 20 + rand() * (winX1 - winX0 - 40);
  const y = winTop + 24 + rand() * 330;
  circle(x, y, 1.6 + rand() * 2.2, WHITE, 0.55 + rand() * 0.45);
}
// snowy rooftops silhouette
tri(272, 560, 420, 452, 560, 560, [30, 32, 66]);
tri(470, 580, 630, 470, 752, 580, [26, 28, 60]);
rect(272, 548, 752, 620, [26, 28, 60]);
line(300, 540, 420, 452, 10, WHITE, 0.85);
line(420, 452, 540, 540, 10, WHITE, 0.85);
line(500, 560, 630, 470, 10, WHITE, 0.8);
line(630, 470, 735, 560, 10, WHITE, 0.8);
// tiny lit windows on rooftops
for (const [wx, wy] of [[368, 528], [452, 540], [596, 532], [676, 548]] as const)
  rect(wx, wy, wx + 18, wy + 24, GOLD, 0.95);
// window frame
ring(512, winTop + 240, 244, 232, WOOD_D);
rect(winX0 - 8, winTop + 240, winX0 + 6, winBot, WOOD_D);
rect(winX1 - 6, winTop + 240, winX1 + 8, winBot, WOOD_D);
rect(winX0 - 14, winBot - 4, winX1 + 14, winBot + 16, WOOD);
rect(506, winTop + 8, 518, winBot, WOOD_D, 0.9);
rect(winX0, 392, winX1, 404, WOOD_D, 0.9);
// snow resting on the sill
ellipse(380, winBot + 8, 90, 12, WHITE, 0.9);
ellipse(640, winBot + 8, 100, 12, WHITE, 0.9);

// ---------- string lights (two swags) ----------
function stringLights(yBase: number, sag: number, phase: number): void {
  const cols: RGB[] = [RED, GOLD, [96, 200, 140], [110, 170, 250], PINK];
  for (let s = 0; s <= 200; s++) {
    const t = s / 200;
    const x = -10 + t * (W + 20);
    const y = yBase + Math.sin(t * Math.PI * 2 + phase) * sag + Math.sin(t * Math.PI) * sag * 0.7;
    circle(x, y, 2.4, DARK, 0.9);
  }
  for (let i = 0; i < 17; i++) {
    const t = i / 16;
    const x = 24 + t * (W - 48);
    const y = yBase + Math.sin(t * Math.PI * 2 + phase) * sag + Math.sin(t * Math.PI) * sag * 0.7;
    const c = cols[i % cols.length];
    circle(x, y + 16, 21, c, 0.20); // glow
    rect(x - 4, y, x + 4, y + 9, DARK); // socket
    ellipse(x, y + 19, 9, 12, c); // bulb
    circle(x - 3, y + 14, 3, WHITE, 0.85); // glint
  }
}
stringLights(38, 30, 0.4);
stringLights(112, 24, 2.6);

// ---------- wreath (upper left) ----------
function wreath(cx: number, cy: number, r: number): void {
  for (let i = 0; i < 42; i++) {
    const t = (i / 42) * Math.PI * 2;
    const rr = r + Math.sin(i * 2.7) * 7;
    circle(cx + Math.cos(t) * rr, cy + Math.sin(t) * rr, 17, i % 2 ? GREEN : GREEN_D);
  }
  for (let i = 0; i < 14; i++) {
    const t = (i / 14) * Math.PI * 2 + 0.2;
    circle(cx + Math.cos(t) * r, cy + Math.sin(t) * r, 6.5, RED);
    circle(cx + Math.cos(t) * r - 2, cy + Math.sin(t) * r - 2, 2, WHITE, 0.8);
  }
  // bow at the bottom
  tri(cx, cy + r + 6, cx - 34, cy + r - 14, cx - 30, cy + r + 30, RED);
  tri(cx, cy + r + 6, cx + 34, cy + r - 14, cx + 30, cy + r + 30, RED);
  circle(cx, cy + r + 6, 10, [164, 32, 42]);
  line(cx - 6, cy + r + 12, cx - 16, cy + r + 44, 9, RED);
  line(cx + 6, cy + r + 12, cx + 16, cy + r + 44, 9, RED);
}
wreath(128, 238, 74);
wreath(902, 214, 56);

// ---------- side shelves with jars & mini cakes ----------
function shelf(x0: number, y: number, w: number): void {
  rect(x0, y, x0 + w, y + 12, WOOD);
  rect(x0, y + 12, x0 + w, y + 18, WOOD_D);
}
function jar(cx: number, baseY: number, fill: RGB): void {
  rect(cx - 24, baseY - 62, cx + 24, baseY, [210, 226, 232], 0.5);
  rect(cx - 20, baseY - 46, cx + 20, baseY - 4, fill, 0.95);
  rect(cx - 26, baseY - 72, cx + 26, baseY - 60, RED);
  rect(cx - 16, baseY - 58, cx - 9, baseY - 8, WHITE, 0.35);
}
shelf(28, 452, 196);
jar(76, 452, [232, 196, 140]);
jar(140, 452, PINK);
jar(196, 452, [150, 96, 58]);
shelf(800, 452, 196);
jar(848, 452, [120, 190, 140]);
jar(912, 452, GOLD);
jar(964, 452, [232, 196, 140]);
// hanging stockings (right wall, under the shelf)
function stocking(cx: number, topY: number, c: RGB, s = 1): void {
  rect(cx - 20 * s, topY, cx + 20 * s, topY + 16 * s, WHITE); // cuff
  rect(cx - 17 * s, topY + 16 * s, cx + 17 * s, topY + 62 * s, c); // leg
  ellipse(cx + 8 * s, topY + 66 * s, 30 * s, 17 * s, c); // foot + toe
  circle(cx - 14 * s, topY + 62 * s, 13 * s, c); // heel
  rect(cx - 17 * s, topY + 30 * s, cx + 17 * s, topY + 38 * s, GOLD, 0.85); // stripe
  circle(cx + 30 * s, topY + 58 * s, 8 * s, WHITE); // toe cap
}
stocking(852, 492, RED, 0.92);
stocking(924, 492, GREEN, 0.92);

// ---------- the cat (behind the counter) ----------
// tail curling up on the right of the body, striped, cream tip flicking
arc(712, 626, 82, -1.3, 1.35, 46, ORANGE);
arc(712, 626, 82, -0.55, -0.2, 46, ORANGE_D);
arc(712, 626, 82, 0.4, 0.75, 46, ORANGE_D);
circle(734, 548, 17, CREAM);

// body / apron torso
ellipse(512, 700, 196, 190, ORANGE);
ellipse(512, 716, 150, 158, CREAM); // apron bib + skirt
rect(372, 640, 652, 700, CREAM);
// apron pocket with a candy cane peeking out (above the counter line)
rect(404, 626, 470, 680, [244, 226, 196]);
rect(404, 626, 470, 638, RED);
arc(437, 612, 15, Math.PI, Math.PI * 2.05, 12, WHITE);
arc(437, 612, 15, Math.PI * 1.25, Math.PI * 1.5, 12, RED);
arc(437, 612, 15, Math.PI * 1.75, Math.PI * 2.0, 12, RED);
rect(430, 612, 444, 640, WHITE);
rect(430, 620, 444, 628, RED);
// flour smudges on the apron
ellipse(598, 648, 30, 15, WHITE, 0.55);
ellipse(556, 676, 22, 10, WHITE, 0.45);
// red neckerchief
tri(448, 586, 576, 586, 512, 668, RED);
circle(512, 592, 15, [164, 32, 42]);

// head
const hx = 512, hy = 430;
// ears
tri(hx - 168, hy - 66, hx - 196, hy - 196, hx - 62, hy - 128, ORANGE);
tri(hx + 168, hy - 66, hx + 196, hy - 196, hx + 62, hy - 128, ORANGE);
tri(hx - 152, hy - 88, hx - 172, hy - 172, hx - 88, hy - 122, PINK);
tri(hx + 152, hy - 88, hx + 172, hy - 172, hx + 88, hy - 122, PINK);
ellipse(hx, hy, 196, 168, ORANGE);
// tabby stripes on the cheeks / forehead sides
for (const s of [-1, 1]) {
  line(hx + s * 150, hy - 30, hx + s * 186, hy - 44, 13, ORANGE_D, 0.8);
  line(hx + s * 156, hy + 16, hx + s * 190, hy + 8, 13, ORANGE_D, 0.8);
  line(hx + s * 148, hy + 60, hx + s * 180, hy + 62, 12, ORANGE_D, 0.8);
}
// cream muzzle
ellipse(hx, hy + 82, 104, 72, CREAM);
ellipse(hx - 52, hy + 62, 56, 44, CREAM);
ellipse(hx + 52, hy + 62, 56, 44, CREAM);
// flour smudge on one cheek (evidence!)
ellipse(hx - 128, hy + 52, 30, 17, WHITE, 0.75);
ellipse(hx - 104, hy + 34, 16, 10, WHITE, 0.6);
// blush
ellipse(hx - 138, hy + 66, 26, 14, PINK, 0.55);
ellipse(hx + 138, hy + 66, 26, 14, PINK, 0.55);

// shifty eyes: big, glancing hard to the viewer's left
for (const s of [-1, 1]) {
  const ex = hx + s * 76;
  ellipse(ex, hy - 18, 40, 46, WHITE);
  ellipse(ex - 17, hy - 14, 21, 30, [52, 96, 60]); // iris pushed left
  ellipse(ex - 19, hy - 14, 10, 22, DARK); // pupil
  circle(ex - 26, hy - 30, 6, WHITE);
  circle(ex - 10, hy + 2, 3.4, WHITE, 0.9);
  arc(ex, hy - 18, 44, Math.PI * 1.08, Math.PI * 1.92, 7, ORANGE_D); // upper lid line
}
// raised guilty eyebrows
line(hx - 118, hy - 92, hx - 44, hy - 104, 10, ORANGE_D);
line(hx + 44, hy - 104, hx + 118, hy - 92, 10, ORANGE_D);

// nose + small caught "o" mouth
tri(hx - 17, hy + 48, hx + 17, hy + 48, hx, hy + 68, PINK);
ellipse(hx, hy + 96, 15, 18, [120, 52, 58]);
ellipse(hx, hy + 104, 9, 8, PINK);
// whiskers
for (const s of [-1, 1]) {
  line(hx + s * 84, hy + 62, hx + s * 196, hy + 40, 4, WHITE, 0.85);
  line(hx + s * 88, hy + 80, hx + s * 200, hy + 82, 4, WHITE, 0.85);
  line(hx + s * 82, hy + 98, hx + s * 188, hy + 122, 4, WHITE, 0.85);
}

// tiny chef hat, tilted, perched between the ears
const hatX = hx + 34, hatY = hy - 168;
circle(hatX - 62, hatY + 6, 44, WHITE);
circle(hatX + 62, hatY + 2, 46, WHITE);
circle(hatX, hatY - 34, 56, WHITE);
circle(hatX - 30, hatY - 16, 48, WHITE);
circle(hatX + 34, hatY - 18, 48, WHITE);
ellipse(hatX, hatY + 26, 88, 30, [238, 232, 220]); // soft shadow under puff
rect(hatX - 84, hatY + 16, hatX + 84, hatY + 58, WHITE); // band
rect(hatX - 84, hatY + 48, hatX + 84, hatY + 58, [224, 216, 200]);
for (let i = -2; i <= 2; i++) line(hatX + i * 32, hatY + 20, hatX + i * 32, hatY + 52, 5, [226, 218, 202]);

// ---------- counter ----------
rect(0, 706, W, H, WOOD_D);
for (let x = 0; x < W; x += 128) rect(x, 742, x + 4, H, [74, 42, 26], 0.8);
rect(0, 742, W, 748, [74, 42, 26], 0.8);
// garland swag across the counter front
for (let s = 0; s <= 220; s++) {
  const t = s / 220;
  const x = t * W;
  const y = 796 + Math.abs(Math.sin(t * Math.PI * 3)) * 44;
  circle(x, y, 13, s % 2 ? GREEN : GREEN_D);
}
for (let i = 0; i < 26; i++) {
  const t = i / 25;
  const x = 20 + t * (W - 40);
  const y = 796 + Math.abs(Math.sin(t * Math.PI * 3)) * 44;
  circle(x, y + 4, 6, i % 2 ? RED : GOLD);
}
// stockings hanging from the garland on the counter front
stocking(256, 848, RED, 1.25);
stocking(512, 856, GREEN, 1.25);
stocking(768, 848, [120, 80, 170], 1.25);
// counter top surface
rect(0, 678, W, 712, WOOD_L);
rect(0, 678, W, 688, [206, 152, 96]);
rect(0, 704, W, 712, WOOD);

// paws on the counter (one gripping a wooden spoon, mid-stir, frozen)
ellipse(352, 688, 58, 32, ORANGE);
ellipse(668, 688, 58, 32, ORANGE);
for (const s of [-1, 1]) {
  const cxp = s < 0 ? 352 : 668;
  ellipse(cxp, 702, 30, 12, CREAM, 0.9); // paw pad resting on the counter
  for (let i = -1; i <= 1; i++) line(cxp + i * 24, 692, cxp + i * 24, 706, 4.5, ORANGE_D, 0.85);
}
line(700, 668, 786, 566, 13, WOOD_L); // spoon handle
ellipse(796, 552, 26, 34, WOOD_L); // spoon bowl
ellipse(796, 552, 16, 24, [160, 104, 60]);
circle(796, 540, 7, CREAM); // dollop of frosting on the spoon

// ---------- baked goods on the counter ----------
function cupcake(cx: number, baseY: number, frost: RGB, wrap: RGB, s = 1): void {
  tri(cx - 34 * s, baseY - 44 * s, cx + 34 * s, baseY - 44 * s, cx + 24 * s, baseY, wrap);
  tri(cx - 34 * s, baseY - 44 * s, cx - 24 * s, baseY, cx + 24 * s, baseY, wrap);
  for (let i = -2; i <= 2; i++)
    line(cx + i * 13 * s, baseY - 42 * s, cx + i * 9 * s, baseY - 4 * s, 4 * s, DARK, 0.18);
  ellipse(cx, baseY - 48 * s, 38 * s, 20 * s, frost);
  ellipse(cx, baseY - 66 * s, 28 * s, 18 * s, frost);
  ellipse(cx, baseY - 82 * s, 17 * s, 14 * s, frost);
  circle(cx, baseY - 98 * s, 9 * s, RED); // cherry
  circle(cx - 3 * s, baseY - 101 * s, 3 * s, WHITE, 0.9);
  for (let i = 0; i < 7; i++) {
    const sx = cx + (rand() - 0.5) * 56 * s;
    const sy = baseY - (52 + rand() * 34) * s;
    line(sx, sy, sx + 7 * s, sy + 3 * s, 3.4 * s, [RED, GOLD, GREEN, WHITE][i % 4]);
  }
}

function gingerbreadHouse(cx: number, baseY: number, s = 1): void {
  const w = 150 * s, h = 104 * s;
  rect(cx - w / 2, baseY - h, cx + w / 2, baseY, GINGER);
  tri(cx - w / 2 - 16 * s, baseY - h, cx + w / 2 + 16 * s, baseY - h, cx, baseY - h - 74 * s, BROWN);
  // icing roof edge + drips
  line(cx - w / 2 - 16 * s, baseY - h, cx, baseY - h - 74 * s, 11 * s, WHITE);
  line(cx + w / 2 + 16 * s, baseY - h, cx, baseY - h - 74 * s, 11 * s, WHITE);
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    circle(cx - w / 2 + t * w, baseY - h + 4 * s, 7 * s, WHITE);
  }
  circle(cx, baseY - h - 74 * s, 11 * s, RED); // roof-top candy
  // door + windows, glowing
  rect(cx - 20 * s, baseY - 58 * s, cx + 20 * s, baseY, BROWN);
  arc(cx, baseY - 58 * s, 20 * s, Math.PI, Math.PI * 2, 7 * s, WHITE);
  circle(cx + 11 * s, baseY - 28 * s, 4 * s, GOLD);
  for (const sgn of [-1, 1]) {
    const wx = cx + sgn * 48 * s;
    rect(wx - 15 * s, baseY - 78 * s, wx + 15 * s, baseY - 46 * s, GOLD);
    rect(wx - 2 * s, baseY - 78 * s, wx + 2 * s, baseY - 46 * s, BROWN);
    rect(wx - 15 * s, baseY - 64 * s, wx + 15 * s, baseY - 60 * s, BROWN);
  }
  // candy dots along the base
  for (let i = 0; i < 7; i++)
    circle(cx - w / 2 + 14 * s + i * ((w - 28 * s) / 6), baseY - 9 * s, 5.5 * s,
      [RED, GREEN, GOLD, PINK][i % 4]);
  ellipse(cx, baseY + 4 * s, w * 0.62, 9 * s, WHITE, 0.85); // icing snow base
}

// left: big gingerbread house; right: smaller one
gingerbreadHouse(150, 690, 1.06);
gingerbreadHouse(884, 690, 0.82);
// cupcakes flanking the cat + a cake stand
cupcake(312, 694, PINK, RED, 0.92);
cupcake(744, 694, [168, 220, 190], GREEN, 0.92);
cupcake(782, 698, CREAM, [110, 150, 220], 0.78);
cupcake(252, 698, [196, 160, 230], [120, 80, 170], 0.78);
// mixing bowl with batter + steam curls near the spoon paw
ellipse(612, 690, 58, 16, [190, 196, 204]);
tri(554, 690, 670, 690, 640, 724, [168, 176, 186]);
tri(554, 690, 584, 724, 640, 724, [168, 176, 186]);
ellipse(612, 688, 50, 12, [250, 226, 178]);
ellipse(600, 682, 24, 10, WHITE, 0.9); // frosting swirl in the batter
ellipse(602, 674, 14, 8, WHITE, 0.9);

// ---------- flour paw prints trailing across the counter ----------
function pawPrint(cx: number, cy: number, s: number, rot: number): void {
  const cos = Math.cos(rot), sin = Math.sin(rot);
  const put = (dx: number, dy: number, rx: number, ry: number) =>
    ellipse(cx + dx * cos - dy * sin, cy + dx * sin + dy * cos, rx, ry, WHITE, 0.8);
  put(0, 6 * s, 15 * s, 11 * s); // main pad
  put(-17 * s, -8 * s, 6.5 * s, 8.5 * s);
  put(-6 * s, -14 * s, 6.5 * s, 8.5 * s);
  put(6 * s, -14 * s, 6.5 * s, 8.5 * s);
  put(17 * s, -8 * s, 6.5 * s, 8.5 * s);
}
pawPrint(428, 700, 0.9, 0.5);
pawPrint(512, 706, 0.95, -0.4);
pawPrint(596, 698, 0.85, 0.45);
// scattered flour dust
for (let i = 0; i < 60; i++) {
  const x = 240 + rand() * 560;
  const y = 682 + rand() * 26;
  circle(x, y, 1.5 + rand() * 3, WHITE, 0.35 + rand() * 0.4);
}

// warm lamp glow from above, gentle vignette
for (let y = 0; y < H; y += 2)
  for (let x = 0; x < W; x += 2) {
    const d = Math.hypot(x - 512, y - 430) / 760;
    if (d > 0.72) {
      const a = Math.min(0.34, (d - 0.72) * 0.85);
      rect(x, y, x + 2, y + 2, [16, 10, 24], a);
    }
  }
circle(512, 470, 330, GOLD, 0.05);

// ---------- PNG encoder (own CRC32 + zlib deflate) ----------
const crcTable = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c;
}
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

const raw = Buffer.alloc(H * (1 + W * 4));
for (let y = 0; y < H; y++) {
  raw[y * (1 + W * 4)] = 0; // filter: none
  Buffer.from(px.buffer, y * W * 4, W * 4).copy(raw, y * (1 + W * 4) + 1);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // colour type RGBA
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, "entry.png");
fs.writeFileSync(outPath, png);
console.log(`wrote ${outPath} ${W}x${H} ${png.length} bytes`);
