import type { Box } from "./types";

/**
 * Local, non-generative block detection: estimates the art's background color from the
 * borders, marks pixels that differ, merges nearby ones and returns bounding boxes.
 * Results are only suggestions; the user reviews them in the editor.
 */
export function detectBoxes(img: HTMLImageElement): Box[] {
  const W = img.naturalWidth, H = img.naturalHeight;
  const scale = Math.min(1, 220 / Math.max(W, H));
  const w = Math.max(1, Math.round(W * scale)), h = Math.max(1, Math.round(H * scale));
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return [];
  ctx.drawImage(img, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data;

  const rs: number[] = [], gs: number[] = [], bs: number[] = [];
  const push = (x: number, y: number) => { const i = (y * w + x) * 4; rs.push(d[i] ?? 0); gs.push(d[i + 1] ?? 0); bs.push(d[i + 2] ?? 0); };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  const med = (a: number[]) => { const s = [...a].sort((p, q) => p - q); return s[Math.floor(s.length / 2)] ?? 0; };
  const br = med(rs), bg = med(gs), bb = med(bs);

  const mask = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const dr = (d[i * 4] ?? 0) - br, dg = (d[i * 4 + 1] ?? 0) - bg, db = (d[i * 4 + 2] ?? 0) - bb;
    if (Math.sqrt(dr * dr + dg * dg + db * db) > 70) mask[i] = 1;
  }
  // dilate to merge product + price + description into one block
  const rad = 3;
  const dil = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!mask[y * w + x]) continue;
    for (let yy = Math.max(0, y - rad); yy <= Math.min(h - 1, y + rad); yy++)
      for (let xx = Math.max(0, x - rad); xx <= Math.min(w - 1, x + rad); xx++) dil[yy * w + xx] = 1;
  }
  const label = new Int32Array(w * h);
  const rects: { x0: number; y0: number; x1: number; y1: number }[] = [];
  const stack: number[] = [];
  for (let s = 0; s < w * h; s++) {
    if (!dil[s] || label[s]) continue;
    const r = { x0: w, y0: h, x1: 0, y1: 0 };
    label[s] = rects.length + 1; stack.push(s);
    while (stack.length) {
      const p = stack.pop()!; const x = p % w, y = (p - x) / w;
      if (x < r.x0) r.x0 = x; if (x > r.x1) r.x1 = x; if (y < r.y0) r.y0 = y; if (y > r.y1) r.y1 = y;
      const nb = [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1];
      for (const n of nb) if (n >= 0 && dil[n] && !label[n]) { label[n] = rects.length + 1; stack.push(n); }
    }
    rects.push(r);
  }
  const total = w * h;
  const boxes = rects
    .map((r) => ({ x: r.x0, y: r.y0, w: r.x1 - r.x0 + 1, h: r.y1 - r.y0 + 1 }))
    .filter((r) => r.w * r.h > total * 0.008 && r.w * r.h < total * 0.7 && r.w > 6 && r.h > 6)
    .map((r) => ({ x: r.x / scale, y: r.y / scale, w: r.w / scale, h: r.h / scale }));

  const out: Box[] = [];
  let logoIdx = -1, valIdx = -1;
  boxes.forEach((b, i) => {
    if (b.y + b.h < H * 0.3 && b.w > W * 0.25 && (logoIdx < 0 || b.w * b.h > (boxes[logoIdx]?.w ?? 0) * (boxes[logoIdx]?.h ?? 0))) logoIdx = i;
  });
  boxes.forEach((b, i) => {
    if (i !== logoIdx && b.y > H * 0.8 && b.h < H * 0.15 && b.w > W * 0.3) valIdx = i;
  });
  boxes.forEach((b, i) => {
    out.push({ id: crypto.randomUUID(), ...b, kind: i === logoIdx ? "logo" : i === valIdx ? "validity" : "product" });
  });
  return out;
}
