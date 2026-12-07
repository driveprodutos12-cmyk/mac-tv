import { BACKGROUNDS } from "./backgrounds";
import {
  chunk,
  computeCardZones,
  computeTvLayout,
  containRect,
  gridCells,
  type Rect,
} from "./layout";
import { OUT_H, OUT_W, type OfferItem, type PixelBox, type Settings, type Source } from "./types";

const FONT_FAMILY = 'Inter, "Segoe UI", system-ui, -apple-system, sans-serif';

function drawBg(ctx: CanvasRenderingContext2D, s: Settings) {
  if (s.customBg) {
    const img = s.customBg;
    const sc = Math.max(OUT_W / img.naturalWidth, OUT_H / img.naturalHeight);
    const w = img.naturalWidth * sc;
    const h = img.naturalHeight * sc;
    ctx.drawImage(img, (OUT_W - w) / 2, (OUT_H - h) / 2, w, h);
    return;
  }
  (BACKGROUNDS.find((b) => b.id === s.backgroundId) ?? BACKGROUNDS[0]!).draw(ctx, OUT_W, OUT_H);
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  r: Rect,
  rad: number,
  fill: string,
  stroke?: { color: string; width: number },
) {
  ctx.beginPath();
  ctx.roundRect(r.x, r.y, r.w, r.h, rad);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.lineWidth = stroke.width;
    ctx.strokeStyle = stroke.color;
    ctx.stroke();
  }
}

function drawCroppedContain(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  box: PixelBox,
  target: Rect,
  scale = 1,
) {
  const t = containRect(box.w, box.h, target, scale);
  ctx.drawImage(img, box.x, box.y, box.w, box.h, t.x, t.y, t.w, t.h);
}

function drawFullImageContain(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  target: Rect,
  scale = 1,
) {
  const t = containRect(img.naturalWidth, img.naturalHeight, target, scale);
  ctx.drawImage(img, t.x, t.y, t.w, t.h);
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let cur = "";
  for (const word of words) {
    const candidate = cur ? `${cur} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      cur = candidate;
    } else {
      if (cur) lines.push(cur);
      cur = word;
      if (lines.length === maxLines) break;
    }
  }
  if (cur && lines.length < maxLines) {
    lines.push(cur);
  }
  // If last line overflows, truncate cleanly with ellipsis
  if (lines.length === maxLines && words.length > 0) {
    let last = lines[maxLines - 1] ?? "";
    while (last.length > 1 && ctx.measureText(last).width > maxWidth) {
      last = `${last.slice(0, -2)}…`;
    }
    lines[maxLines - 1] = last;
  }
  return lines;
}

function drawWrappedCenterText(
  ctx: CanvasRenderingContext2D,
  text: string,
  r: Rect,
  maxFontSize: number,
  minFontSize: number,
  maxLines: number,
  color: string,
  weight = 800,
) {
  const clean = text.trim();
  if (!clean) return;

  let size = maxFontSize;
  let lines: string[] = [];
  while (size >= minFontSize) {
    ctx.font = `${weight} ${size}px ${FONT_FAMILY}`;
    lines = wrapLines(ctx, clean, r.w, maxLines);
    const totalH = lines.length * size * 1.15;
    const allFit = lines.every((l) => ctx.measureText(l).width <= r.w + 2);
    if (allFit && totalH <= r.h) break;
    size -= 2;
  }

  ctx.font = `${weight} ${Math.max(minFontSize, size)}px ${FONT_FAMILY}`;
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const lineH = Math.max(minFontSize, size) * 1.15;
  const startY = r.y + r.h / 2 - ((lines.length - 1) * lineH) / 2;
  lines.forEach((line, i) => {
    ctx.fillText(line, r.x + r.w / 2, startY + i * lineH);
  });
}

function drawSingleLineFit(
  ctx: CanvasRenderingContext2D,
  text: string,
  r: Rect,
  maxFontSize: number,
  color: string,
  weight = 800,
  align: CanvasTextAlign = "center",
) {
  const clean = text.trim();
  if (!clean) return;
  let size = maxFontSize;
  ctx.font = `${weight} ${size}px ${FONT_FAMILY}`;
  while (size > 14 && ctx.measureText(clean).width > r.w) {
    size -= 2;
    ctx.font = `${weight} ${size}px ${FONT_FAMILY}`;
  }
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  const x = align === "left" ? r.x : align === "right" ? r.x + r.w : r.x + r.w / 2;
  ctx.fillText(clean, x, r.y + r.h / 2);
}

function drawProductCard(ctx: CanvasRenderingContext2D, src: Source, offer: OfferItem, cell: Rect) {
  ctx.save();
  ctx.shadowColor = "rgba(15, 23, 42, 0.14)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  roundRect(ctx, cell, 20, "#ffffff", { color: "#e2e8f0", width: 2 });
  ctx.restore();

  const zones = computeCardZones(cell);

  // 1. Description above product (+ optional brand / weight subtitle)
  const titleParts = [offer.description.trim()];
  if (
    offer.brand.trim() &&
    !offer.description.toLowerCase().includes(offer.brand.trim().toLowerCase())
  ) {
    titleParts.push(offer.brand.trim());
  }
  const hasWeight =
    offer.weightOrMeasure.trim() &&
    !offer.description.toLowerCase().includes(offer.weightOrMeasure.trim().toLowerCase());

  if (hasWeight) {
    const mainRect: Rect = {
      x: zones.headerRect.x,
      y: zones.headerRect.y,
      w: zones.headerRect.w,
      h: zones.headerRect.h * 0.68,
    };
    const subRect: Rect = {
      x: zones.headerRect.x,
      y: zones.headerRect.y + zones.headerRect.h * 0.68,
      w: zones.headerRect.w,
      h: zones.headerRect.h * 0.32,
    };
    drawWrappedCenterText(ctx, titleParts.join(" · "), mainRect, 30, 16, 2, "#0f172a", 800);
    drawSingleLineFit(ctx, offer.weightOrMeasure, subRect, 18, "#475569", 600);
  } else {
    drawWrappedCenterText(ctx, titleParts.join(" · "), zones.headerRect, 32, 16, 2, "#0f172a", 800);
  }

  // 2. Centered proportional product photo (contain, never cropped)
  if (offer.customImg) {
    drawFullImageContain(ctx, offer.customImg, zones.imageRect, offer.imageScale);
  } else {
    drawCroppedContain(ctx, src.img, offer.imageBox, zones.imageRect, offer.imageScale);
  }

  // 3. Highlighted price tag + immediately associated sales unit
  const priceText = offer.price.trim();
  const unitText = offer.unit.trim().toUpperCase();
  const pr = zones.priceRect;

  if (!priceText) {
    roundRect(ctx, pr, 14, "#fef3c7", { color: "#f59e0b", width: 2 });
    drawSingleLineFit(
      ctx,
      unitText ? `Preço pendente · ${unitText}` : "Preço pendente",
      { x: pr.x + 12, y: pr.y, w: pr.w - 24, h: pr.h },
      24,
      "#92400e",
      700,
    );
    return;
  }

  roundRect(ctx, pr, 16, "#c8102e");

  // Layout inside price pill: [R$] [PRICE] [UNIT BADGE]
  const padX = Math.max(14, Math.round(pr.w * 0.05));
  const unitPillW = unitText ? Math.min(Math.round(pr.w * 0.32), 116) : 0;
  const priceZoneW = pr.w - padX * 2 - (unitPillW > 0 ? unitPillW + 10 : 0);

  // Measure price size
  let priceFont = Math.min(54, Math.round(pr.h * 0.66));
  const currencyFont = Math.round(priceFont * 0.44);
  ctx.font = `900 ${priceFont}px ${FONT_FAMILY}`;
  let priceW = ctx.measureText(priceText).width;
  ctx.font = `800 ${currencyFont}px ${FONT_FAMILY}`;
  let rsW = ctx.measureText("R$").width;

  while (priceFont > 22 && rsW + 8 + priceW > priceZoneW) {
    priceFont -= 2;
    ctx.font = `900 ${priceFont}px ${FONT_FAMILY}`;
    priceW = ctx.measureText(priceText).width;
    ctx.font = `800 ${Math.round(priceFont * 0.44)}px ${FONT_FAMILY}`;
    rsW = ctx.measureText("R$").width;
  }

  const totalPriceBlockW = rsW + 8 + priceW;
  const startX = pr.x + padX + Math.max(0, (priceZoneW - totalPriceBlockW) / 2);
  const cy = pr.y + pr.h / 2;

  ctx.fillStyle = "#fde047";
  ctx.font = `800 ${Math.round(priceFont * 0.44)}px ${FONT_FAMILY}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("R$", startX, cy - priceFont * 0.14);

  ctx.fillStyle = "#ffffff";
  ctx.font = `900 ${priceFont}px ${FONT_FAMILY}`;
  ctx.fillText(priceText, startX + rsW + 8, cy + 2);

  if (unitText && unitPillW > 0) {
    const unitRect: Rect = {
      x: pr.x + pr.w - padX - unitPillW,
      y: pr.y + 10,
      w: unitPillW,
      h: pr.h - 20,
    };
    roundRect(ctx, unitRect, 10, "rgba(0, 0, 0, 0.28)");
    drawSingleLineFit(
      ctx,
      unitText,
      { x: unitRect.x + 8, y: unitRect.y, w: unitRect.w - 16, h: unitRect.h },
      24,
      "#fde047",
      800,
    );
  }
}

function drawLeftSidebar(
  ctx: CanvasRenderingContext2D,
  src: Source,
  s: Settings,
  sidebar: Rect,
  pageIndex: number,
  totalPages: number,
) {
  const pad = 20;
  const innerW = sidebar.w - pad * 2;
  const hasLogo = Boolean(src.customLogoImg || src.logoBox);
  const hasCampaignGraphic = Boolean(src.campaignBox);
  const campaignTitle = src.campaignTitle.trim();
  const campaignSub = src.campaignBadgeText.trim();
  const storeName = (src.storeName || s.storeName || "Supermercado").trim();

  // Top zone: Supermarket logo (full, never cropped)
  const logoCardH = Math.round(sidebar.h * 0.42);
  const logoCard: Rect = { x: sidebar.x, y: sidebar.y, w: sidebar.w, h: logoCardH };
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.28)";
  ctx.shadowBlur = 24;
  roundRect(ctx, logoCard, 26, "rgba(255, 255, 255, 0.96)");
  ctx.restore();

  const logoInner: Rect = {
    x: logoCard.x + 28,
    y: logoCard.y + 24,
    w: logoCard.w - 56,
    h: logoCard.h - 48,
  };
  if (src.customLogoImg) {
    drawFullImageContain(ctx, src.customLogoImg, logoInner);
  } else if (src.logoBox) {
    drawCroppedContain(ctx, src.img, src.logoBox, logoInner);
  } else {
    drawWrappedCenterText(ctx, storeName, logoInner, 72, 26, 3, "#0f172a", 900);
  }

  // Middle zone: Campaign seal / name ("Hortifruti Natal Verde")
  const campY = sidebar.y + logoCardH + 20;
  const footerBadgeH = totalPages > 1 ? 64 : 0;
  const campH = sidebar.h - logoCardH - 20 - (footerBadgeH > 0 ? footerBadgeH + 16 : 0);
  const campCard: Rect = { x: sidebar.x, y: campY, w: sidebar.w, h: Math.max(120, campH) };

  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.22)";
  ctx.shadowBlur = 20;
  roundRect(ctx, campCard, 26, "rgba(15, 23, 42, 0.56)", {
    color: "rgba(255, 255, 255, 0.22)",
    width: 2,
  });
  ctx.restore();

  const campInner: Rect = {
    x: campCard.x + pad,
    y: campCard.y + pad,
    w: innerW,
    h: campCard.h - pad * 2,
  };

  if (hasCampaignGraphic && src.campaignBox) {
    if (campaignTitle) {
      const imgZone: Rect = {
        x: campInner.x,
        y: campInner.y,
        w: campInner.w,
        h: campInner.h * 0.68,
      };
      const txtZone: Rect = {
        x: campInner.x,
        y: campInner.y + campInner.h * 0.71,
        w: campInner.w,
        h: campInner.h * 0.29,
      };
      drawCroppedContain(ctx, src.img, src.campaignBox, imgZone);
      drawWrappedCenterText(
        ctx,
        campaignSub ? `${campaignTitle} · ${campaignSub}` : campaignTitle,
        txtZone,
        34,
        18,
        2,
        "#ffffff",
        800,
      );
    } else {
      drawCroppedContain(ctx, src.img, src.campaignBox, campInner);
    }
  } else if (campaignTitle) {
    const titleZone: Rect = campaignSub
      ? { x: campInner.x, y: campInner.y, w: campInner.w, h: campInner.h * 0.7 }
      : campInner;
    drawWrappedCenterText(ctx, campaignTitle, titleZone, 56, 24, 3, "#ffffff", 900);
    if (campaignSub) {
      const subZone: Rect = {
        x: campInner.x,
        y: campInner.y + campInner.h * 0.72,
        w: campInner.w,
        h: campInner.h * 0.28,
      };
      drawWrappedCenterText(ctx, campaignSub, subZone, 28, 16, 2, "#fde047", 700);
    }
  } else {
    drawWrappedCenterText(
      ctx,
      hasLogo ? "Ofertas Especiais" : `${storeName}\nOfertas Especiais`,
      campInner,
      46,
      24,
      2,
      "#ffffff",
      800,
    );
  }

  if (totalPages > 1) {
    const pagePill: Rect = {
      x: sidebar.x,
      y: sidebar.y + sidebar.h - footerBadgeH,
      w: sidebar.w,
      h: footerBadgeH,
    };
    roundRect(ctx, pagePill, 18, "rgba(0, 0, 0, 0.55)", {
      color: "rgba(255, 255, 255, 0.2)",
      width: 1.5,
    });
    drawSingleLineFit(
      ctx,
      `TELA ${pageIndex + 1} DE ${totalPages}`,
      { x: pagePill.x + 20, y: pagePill.y, w: pagePill.w - 40, h: pagePill.h },
      28,
      "#fde047",
      800,
    );
  }
}

function drawFooter(ctx: CanvasRenderingContext2D, src: Source, s: Settings, footer: Rect) {
  const validity = (src.validityText || s.validityText).trim();
  const legal = src.legalNotes.trim();
  const contact = src.storeContact.trim();
  const hasAnyText = Boolean(validity || legal || contact);

  if (!hasAnyText && src.validityBox) {
    roundRect(ctx, footer, 20, "rgba(255, 255, 255, 0.95)");
    drawCroppedContain(ctx, src.img, src.validityBox, {
      x: footer.x + 20,
      y: footer.y + 8,
      w: footer.w - 40,
      h: footer.h - 16,
    });
    return;
  }

  roundRect(ctx, footer, 20, "rgba(15, 23, 42, 0.85)", {
    color: "rgba(255, 255, 255, 0.16)",
    width: 1.5,
  });

  if (!hasAnyText) {
    drawSingleLineFit(
      ctx,
      "Confira a validade e observações no editor de conferência",
      { x: footer.x + 28, y: footer.y, w: footer.w - 56, h: footer.h },
      22,
      "#cbd5e1",
      600,
    );
    return;
  }

  const lines: string[] = [];
  if (validity) lines.push(validity);
  const secondary = [legal, contact].filter(Boolean).join("  •  ");
  if (secondary) lines.push(secondary);

  if (lines.length === 1) {
    drawWrappedCenterText(
      ctx,
      lines[0]!,
      { x: footer.x + 28, y: footer.y + 8, w: footer.w - 56, h: footer.h - 16 },
      28,
      16,
      2,
      "#ffffff",
      700,
    );
  } else {
    drawSingleLineFit(
      ctx,
      lines[0]!,
      { x: footer.x + 28, y: footer.y + 8, w: footer.w - 56, h: footer.h * 0.48 },
      28,
      "#fde047",
      800,
    );
    drawSingleLineFit(
      ctx,
      lines[1]!,
      {
        x: footer.x + 28,
        y: footer.y + 8 + footer.h * 0.44,
        w: footer.w - 56,
        h: footer.h * 0.44,
      },
      20,
      "#e2e8f0",
      600,
    );
  }
}

/** Returns one 1920x1080 canvas per TV screen for a source art. */
export function composeSource(src: Source, s: Settings): HTMLCanvasElement[] {
  const make = () => {
    const c = document.createElement("canvas");
    c.width = OUT_W;
    c.height = OUT_H;
    const ctx = c.getContext("2d")!;
    drawBg(ctx, s);
    return { c, ctx };
  };

  if (src.mode === "safe") {
    const { c, ctx } = make();
    const area: Rect = { x: 60, y: 40, w: OUT_W - 120, h: OUT_H - 80 };
    const t = containRect(src.img.naturalWidth, src.img.naturalHeight, area);
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,.45)";
    ctx.shadowBlur = 40;
    ctx.drawImage(src.img, t.x, t.y, t.w, t.h);
    ctx.restore();
    return [c];
  }

  const layout = computeTvLayout(OUT_W, OUT_H);
  const pages = src.offers.length > 0 ? chunk(src.offers, s.grid) : [[]];

  return pages.map((page, pageIndex) => {
    const { c, ctx } = make();

    // Left sidebar (~34%)
    drawLeftSidebar(ctx, src, s, layout.leftSidebar, pageIndex, pages.length);

    // Right panel (~66%) with light background for crisp product visibility
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.28)";
    ctx.shadowBlur = 28;
    roundRect(ctx, layout.rightPanel, 28, "rgba(244, 246, 249, 0.96)");
    ctx.restore();

    if (page.length === 0) {
      drawWrappedCenterText(
        ctx,
        "Aguardando extração ou seleção manual de produtos para montar a grade horizontal",
        {
          x: layout.rightGridInner.x + 60,
          y: layout.rightGridInner.y,
          w: layout.rightGridInner.w - 120,
          h: layout.rightGridInner.h,
        },
        34,
        20,
        3,
        "#475569",
        700,
      );
    } else {
      const cells = gridCells(page.length, s.grid, layout.rightGridInner, 22);
      cells.forEach((cell, i) => {
        const offer = page[i];
        if (!offer) return;
        drawProductCard(ctx, src, offer, cell);
      });
    }

    // Footer (validity + legal notes + store info)
    drawFooter(ctx, src, s, layout.footer);

    return c;
  });
}

export function canvasToBlob(c: HTMLCanvasElement, fmt: "jpg" | "png"): Promise<Blob> {
  return new Promise((res, rej) =>
    c.toBlob(
      (b) => (b ? res(b) : rej(new Error("Falha ao gerar arquivo de exportação"))),
      fmt === "jpg" ? "image/jpeg" : "image/png",
      0.95,
    ),
  );
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
