import { describe, expect, it } from "vitest";
import {
  chunk,
  computeCardZones,
  computeTvLayout,
  containRect,
  gridCells,
  normalizeToPixelBox,
} from "@/lib/mactv/layout";

describe("mac tv layout", () => {
  it("splits 6 offers into 1 screen in 6-per-screen mode and 2 screens (4 + 2) in 4-per-screen mode", () => {
    const sixOffers = [1, 2, 3, 4, 5, 6];
    expect(chunk(sixOffers, 6).map((p) => p.length)).toEqual([6]);
    expect(chunk(sixOffers, 4).map((p) => p.length)).toEqual([4, 2]);
  });

  it("splits more than 6 offers into multiple screens of at most 6", () => {
    expect(chunk([1, 2, 3, 4, 5, 6, 7, 8], 6).map((p) => p.length)).toEqual([6, 2]);
  });

  it("contain never exceeds the target area (logos and products are not cropped)", () => {
    const r = containRect(1000, 200, { x: 0, y: 0, w: 400, h: 400 });
    expect(r.w).toBe(400);
    expect(r.h).toBe(80);
    expect(r.y).toBe(160);
  });

  it("uses 2x2 for up to 4 offers and 3x2 for 5-6 offers", () => {
    const cells4 = gridCells(4, 6, { x: 0, y: 0, w: 1000, h: 800 }, 0);
    expect(cells4).toHaveLength(4);
    expect(cells4[1]?.x).toBe(500);
    expect(cells4[2]?.y).toBe(400);

    const cells6 = gridCells(6, 6, { x: 0, y: 0, w: 1200, h: 800 }, 0);
    expect(cells6).toHaveLength(6);
    expect(cells6[2]?.x).toBe(800);
    expect(cells6[3]?.y).toBe(400);
  });

  it("computes horizontal 1920x1080 layout with >= 40px margins and ~34% / ~66% split", () => {
    const layout = computeTvLayout(1920, 1080);
    expect(layout.margin).toBeGreaterThanOrEqual(40);
    expect(layout.leftSidebar.x).toBeGreaterThanOrEqual(40);
    expect(layout.footer.y + layout.footer.h).toBeLessThanOrEqual(1080 - 40);

    const totalCols = layout.leftSidebar.w + layout.rightPanel.w;
    expect(layout.leftSidebar.w / totalCols).toBeCloseTo(0.34, 2);
    expect(layout.rightPanel.w / totalCols).toBeCloseTo(0.66, 2);
  });

  it("subdivides each product card into top description, center photo, and bottom price", () => {
    const zones = computeCardZones({ x: 100, y: 100, w: 360, h: 420 });
    expect(zones.headerRect.y).toBeLessThan(zones.imageRect.y);
    expect(zones.imageRect.y).toBeLessThan(zones.priceRect.y);
    expect(zones.priceRect.y + zones.priceRect.h).toBeLessThanOrEqual(520);
  });

  it("normalizes 0..1000 coordinates into clamped pixel bounding boxes", () => {
    const box = normalizeToPixelBox({ x: 100, y: 200, w: 300, h: 400 }, 1080, 1920);
    expect(box).toEqual({ x: 108, y: 384, w: 324, h: 768 });
  });
});
