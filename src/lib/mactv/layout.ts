// Pure layout math (no DOM) so it can be unit-tested.
import { OUT_H, OUT_W, SAFE_MARGIN, type PixelBox } from "./types";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface TvLayoutRegions {
  margin: number;
  leftSidebar: Rect;
  rightPanel: Rect;
  rightGridInner: Rect;
  footer: Rect;
}

export interface CardZones {
  headerRect: Rect;
  imageRect: Rect;
  priceRect: Rect;
}

export function chunk<T>(list: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

/** Fit a (sw x sh) item inside rect without cropping (object-fit: contain), centered. */
export function containRect(sw: number, sh: number, r: Rect, scale = 1): Rect {
  if (sw <= 0 || sh <= 0 || r.w <= 0 || r.h <= 0) {
    return { x: r.x, y: r.y, w: 0, h: 0 };
  }
  const s = Math.min(r.w / sw, r.h / sh) * Math.max(0.4, Math.min(1.25, scale));
  const w = Math.min(r.w, sw * s);
  const h = Math.min(r.h, sh * s);
  return { x: r.x + (r.w - w) / 2, y: r.y + (r.h - h) / 2, w, h };
}

/**
 * Grid cells for a page:
 * - 1 offer: 1 col x 1 row
 * - 2 offers: 2 cols x 1 row
 * - 3-4 offers (or grid === 4): 2 cols x 2 rows
 * - 5-6 offers (with grid === 6): 3 cols x 2 rows
 */
export function gridCells(count: number, grid: 4 | 6, area: Rect, gap = 22): Rect[] {
  if (count <= 0) return [];
  const cols = grid === 4 || count <= 4 ? (count <= 1 ? 1 : 2) : 3;
  const rows = count <= cols ? 1 : 2;
  const cw = (area.w - gap * (cols - 1)) / cols;
  const ch = (area.h - gap * (rows - 1)) / rows;
  const cells: Rect[] = [];
  for (let i = 0; i < count; i++) {
    const c = i % cols;
    const r = Math.floor(i / cols);
    cells.push({
      x: area.x + c * (cw + gap),
      y: area.y + r * (ch + gap),
      w: cw,
      h: ch,
    });
  }
  return cells;
}

/**
 * Computes the horizontal 1920x1080 TV structure:
 * - >= 40px safety margins around all edges
 * - Left sidebar (~34% of content width)
 * - Right panel (~66% of content width)
 * - Footer at bottom
 */
export function computeTvLayout(w = OUT_W, h = OUT_H, margin = SAFE_MARGIN): TvLayoutRegions {
  const safeM = Math.max(40, margin);
  const contentW = w - safeM * 2;
  const footerH = 88;
  const footerGap = 20;
  const footer: Rect = {
    x: safeM,
    y: h - safeM - footerH,
    w: contentW,
    h: footerH,
  };
  const bodyH = footer.y - safeM - footerGap;
  const colGap = 28;
  const usableColW = contentW - colGap;
  const leftW = Math.round(usableColW * 0.34);
  const rightW = usableColW - leftW;

  const leftSidebar: Rect = {
    x: safeM,
    y: safeM,
    w: leftW,
    h: bodyH,
  };
  const rightPanel: Rect = {
    x: safeM + leftW + colGap,
    y: safeM,
    w: rightW,
    h: bodyH,
  };
  const panelPad = 24;
  const rightGridInner: Rect = {
    x: rightPanel.x + panelPad,
    y: rightPanel.y + panelPad,
    w: rightPanel.w - panelPad * 2,
    h: rightPanel.h - panelPad * 2,
  };

  return {
    margin: safeM,
    leftSidebar,
    rightPanel,
    rightGridInner,
    footer,
  };
}

/** Subdivides a product card cell into description (top), photo (center), price+unit (bottom). */
export function computeCardZones(cell: Rect): CardZones {
  const padX = Math.max(14, Math.round(cell.w * 0.045));
  const padY = Math.max(12, Math.round(cell.h * 0.04));
  const innerW = Math.max(20, cell.w - padX * 2);
  const innerH = Math.max(40, cell.h - padY * 2);

  const headerH = Math.max(46, Math.round(innerH * 0.22));
  const priceH = Math.max(64, Math.round(innerH * 0.25));
  const gap = Math.max(8, Math.round(innerH * 0.03));
  const imageH = Math.max(40, innerH - headerH - priceH - gap * 2);

  return {
    headerRect: {
      x: cell.x + padX,
      y: cell.y + padY,
      w: innerW,
      h: headerH,
    },
    imageRect: {
      x: cell.x + padX,
      y: cell.y + padY + headerH + gap,
      w: innerW,
      h: imageH,
    },
    priceRect: {
      x: cell.x + padX,
      y: cell.y + padY + headerH + gap + imageH + gap,
      w: innerW,
      h: priceH,
    },
  };
}

export function clampPixelBox(box: PixelBox, imgW: number, imgH: number, minSize = 12): PixelBox {
  const w = Math.max(minSize, Math.min(Math.round(box.w), imgW));
  const h = Math.max(minSize, Math.min(Math.round(box.h), imgH));
  const x = Math.max(0, Math.min(Math.round(box.x), imgW - w));
  const y = Math.max(0, Math.min(Math.round(box.y), imgH - h));
  return { x, y, w, h };
}

/** Converts normalized 0..1000 bounding box coordinates to clamped pixel coordinates. */
export function normalizeToPixelBox(
  norm: { x: number; y: number; w: number; h: number },
  imgW: number,
  imgH: number,
): PixelBox {
  const x = (Math.max(0, Math.min(1000, norm.x)) / 1000) * imgW;
  const y = (Math.max(0, Math.min(1000, norm.y)) / 1000) * imgH;
  const w = (Math.max(1, Math.min(1000, norm.w)) / 1000) * imgW;
  const h = (Math.max(1, Math.min(1000, norm.h)) / 1000) * imgH;
  return clampPixelBox({ x, y, w, h }, imgW, imgH);
}
