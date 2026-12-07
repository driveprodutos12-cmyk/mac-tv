import { useRef, type PointerEvent as RPE } from "react";
import { clampPixelBox } from "@/lib/mactv/layout";
import type { PixelBox, Source } from "@/lib/mactv/types";
import { cn } from "@/lib/utils";

export const TARGET_LOGO = "__logo__";
export const TARGET_CAMPAIGN = "__campaign__";
export const TARGET_VALIDITY = "__validity__";

interface OverlayBox {
  target: string;
  label: string;
  kind: "product" | "logo" | "campaign" | "validity";
  box: PixelBox;
  needsReview?: boolean;
}

const KIND_CLS: Record<OverlayBox["kind"], string> = {
  product: "border-primary bg-primary/10",
  logo: "border-sky-400 bg-sky-400/10",
  campaign: "border-emerald-400 bg-emerald-400/10",
  validity: "border-amber-400 bg-amber-400/10",
};

type Drag =
  | {
      mode: "move" | "resize-se" | "resize-nw";
      target: string;
      sx: number;
      sy: number;
      orig: PixelBox;
    }
  | { mode: "new"; sx: number; sy: number; cur: PixelBox };

interface CropEditorProps {
  source: Source;
  selectedTarget: string | null;
  drawTarget: string | "new-product";
  onSelectTarget: (target: string | null) => void;
  onSetDrawTarget: (target: string | "new-product") => void;
  onChangeBox: (target: string, box: PixelBox) => void;
  onCreateProductBox: (box: PixelBox) => void;
  onDeleteTarget: (target: string) => void;
}

export function CropEditor({
  source,
  selectedTarget,
  drawTarget,
  onSelectTarget,
  onSetDrawTarget,
  onChangeBox,
  onCreateProductBox,
  onDeleteTarget,
}: CropEditorProps) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const draftRef = useRef<HTMLDivElement>(null);

  const W = source.img.naturalWidth;
  const H = source.img.naturalHeight;

  const overlays: OverlayBox[] = [];
  if (source.logoBox) {
    overlays.push({ target: TARGET_LOGO, label: "Logo", kind: "logo", box: source.logoBox });
  }
  if (source.campaignBox) {
    overlays.push({
      target: TARGET_CAMPAIGN,
      label: "Campanha",
      kind: "campaign",
      box: source.campaignBox,
    });
  }
  if (source.validityBox) {
    overlays.push({
      target: TARGET_VALIDITY,
      label: "Validade",
      kind: "validity",
      box: source.validityBox,
    });
  }
  source.offers.forEach((offer, i) => {
    const shortName = offer.description.trim()
      ? `#${i + 1} ${offer.description.trim().slice(0, 18)}`
      : `#${i + 1}`;
    overlays.push({
      target: offer.id,
      label: shortName,
      kind: "product",
      box: offer.imageBox,
      needsReview: offer.needsReview,
    });
  });

  const toImg = (e: RPE) => {
    const r = ref.current!.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(W, ((e.clientX - r.left) / r.width) * W)),
      y: Math.max(0, Math.min(H, ((e.clientY - r.top) / r.height) * H)),
    };
  };

  const updateDraftEl = (b: PixelBox | null) => {
    const el = draftRef.current;
    if (!el) return;
    if (!b) {
      el.style.display = "none";
      return;
    }
    el.style.display = "block";
    el.style.left = `${(b.x / W) * 100}%`;
    el.style.top = `${(b.y / H) * 100}%`;
    el.style.width = `${(b.w / W) * 100}%`;
    el.style.height = `${(b.h / H) * 100}%`;
  };

  const start = (e: RPE, mode: "move" | "resize-se" | "resize-nw" | "new", item?: OverlayBox) => {
    e.stopPropagation();
    ref.current?.setPointerCapture(e.pointerId);
    const p = toImg(e);
    if (mode === "new") {
      const cur: PixelBox = { x: p.x, y: p.y, w: 1, h: 1 };
      drag.current = { mode: "new", sx: p.x, sy: p.y, cur };
      updateDraftEl(cur);
    } else if (item) {
      drag.current = { mode, target: item.target, sx: p.x, sy: p.y, orig: item.box };
      onSelectTarget(item.target);
    }
  };

  const move = (e: RPE) => {
    const d = drag.current;
    if (!d) return;
    const p = toImg(e);
    const dx = p.x - d.sx;
    const dy = p.y - d.sy;

    if (d.mode === "new") {
      const cur: PixelBox = {
        x: Math.min(d.sx, p.x),
        y: Math.min(d.sy, p.y),
        w: Math.abs(dx),
        h: Math.abs(dy),
      };
      d.cur = cur;
      updateDraftEl(cur);
      return;
    }

    const o = d.orig;
    let next: PixelBox;
    if (d.mode === "move") {
      next = { ...o, x: o.x + dx, y: o.y + dy };
    } else if (d.mode === "resize-se") {
      next = { ...o, w: Math.max(16, o.w + dx), h: Math.max(16, o.h + dy) };
    } else {
      const nx = Math.min(o.x + o.w - 16, o.x + dx);
      const ny = Math.min(o.y + o.h - 16, o.y + dy);
      next = {
        x: nx,
        y: ny,
        w: o.x + o.w - nx,
        h: o.y + o.h - ny,
      };
    }
    onChangeBox(d.target, clampPixelBox(next, W, H, 16));
  };

  const end = () => {
    const d = drag.current;
    drag.current = null;
    updateDraftEl(null);
    if (d?.mode === "new" && d.cur.w > 18 && d.cur.h > 18) {
      const box = clampPixelBox(d.cur, W, H, 16);
      if (drawTarget === "new-product") {
        onCreateProductBox(box);
      } else {
        onChangeBox(drawTarget, box);
        onSelectTarget(drawTarget);
        onSetDrawTarget("new-product");
      }
    }
  };

  const drawLabel =
    drawTarget === "new-product"
      ? "Novo produto"
      : drawTarget === TARGET_LOGO
        ? "Recorte da Logo"
        : drawTarget === TARGET_CAMPAIGN
          ? "Selo da Campanha"
          : drawTarget === TARGET_VALIDITY
            ? "Faixa de Validade"
            : "Redesenhar produto selecionado";

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[#94A3B8]">Pincel:</span>
          {[
            { id: "new-product", label: "+ Produto" },
            { id: TARGET_LOGO, label: "Logo" },
            { id: TARGET_CAMPAIGN, label: "Campanha" },
            { id: TARGET_VALIDITY, label: "Validade" },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onSetDrawTarget(opt.id)}
              className={cn(
                "rounded-lg border px-2.5 py-1 font-medium transition-colors",
                drawTarget === opt.id
                  ? "border-[#F43F4B] bg-[#F43F4B] text-white"
                  : "border-[#2A3443] bg-[#1B2330] text-[#94A3B8] hover:border-[#3A4659] hover:text-[#F8FAFC]",
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[#94A3B8]">
            Ativo: <strong className="text-[#F8FAFC]">{drawLabel}</strong>
          </span>
          {selectedTarget && (
            <button
              type="button"
              onClick={() => {
                onDeleteTarget(selectedTarget);
                onSelectTarget(null);
              }}
              className="rounded-lg border border-[#F43F4B]/60 bg-[#F43F4B]/10 px-2.5 py-1 font-medium text-[#F43F4B] hover:bg-[#F43F4B]/20"
            >
              Excluir selecionado
            </button>
          )}
        </div>
      </div>

      <div className="flex justify-center rounded-2xl border border-[#2A3443] bg-[#0B0F17] p-3">
        <div
          ref={ref}
          data-testid="crop-canvas"
          className="relative cursor-crosshair touch-none select-none"
          style={{ aspectRatio: `${W} / ${H}`, height: "min(52vh, 540px)", maxWidth: "100%" }}
          onPointerDown={(e) => {
            onSelectTarget(null);
            start(e, "new");
          }}
          onPointerMove={move}
          onPointerUp={end}
        >
          <img
            src={source.url}
            alt={source.name}
            draggable={false}
            className="pointer-events-none h-full w-full rounded"
          />

          <div
            ref={draftRef}
            className="pointer-events-none absolute hidden border-2 border-dashed border-white bg-white/15"
          />

          {overlays.map((item) => {
            const isSel = selectedTarget === item.target;
            return (
              <div
                key={item.target}
                onPointerDown={(e) => start(e, "move", item)}
                className={cn(
                  "absolute cursor-move border-2 transition-shadow",
                  KIND_CLS[item.kind],
                  isSel && "ring-2 ring-white shadow-lg",
                  item.needsReview && "border-dashed border-amber-400",
                )}
                style={{
                  left: `${(item.box.x / W) * 100}%`,
                  top: `${(item.box.y / H) * 100}%`,
                  width: `${(item.box.w / W) * 100}%`,
                  height: `${(item.box.h / H) * 100}%`,
                }}
              >
                <span
                  className={cn(
                    "absolute -top-0.5 left-0 -translate-y-full whitespace-nowrap rounded-sm px-1.5 py-0.5 text-[10px] font-semibold shadow-sm",
                    item.needsReview
                      ? "bg-amber-500 text-slate-950"
                      : "bg-background/95 text-foreground",
                  )}
                >
                  {item.label}
                </span>
                <div
                  onPointerDown={(e) => start(e, "resize-nw", item)}
                  title="Redimensionar canto superior esquerdo"
                  className="absolute -top-1.5 -left-1.5 h-3 w-3 cursor-nw-resize rounded-sm border border-background bg-foreground"
                />
                <div
                  onPointerDown={(e) => start(e, "resize-se", item)}
                  title="Redimensionar canto inferior direito"
                  className="absolute -right-1.5 -bottom-1.5 h-3 w-3 cursor-se-resize rounded-sm border border-background bg-foreground"
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
