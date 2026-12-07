import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  Crop,
  Eraser,
  ImagePlus,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { fileToDataUrl, loadImage } from "@/lib/mactv/image-utils";
import type { OfferItem, PixelBox, ServerCapabilities, Source } from "@/lib/mactv/types";
import { cn } from "@/lib/utils";
import { TARGET_CAMPAIGN, TARGET_LOGO, TARGET_VALIDITY } from "./CropEditor";

const QUICK_UNITS = ["KG", "CADA", "UND", "PCT", "BDJ"];

function CropPreview({
  img,
  box,
  customUrl,
  alt,
  className,
}: {
  img: HTMLImageElement;
  box: PixelBox | null;
  customUrl?: string;
  alt: string;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (customUrl || !box || !canvasRef.current) return;
    const c = canvasRef.current;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const size = 160;
    c.width = size;
    c.height = size;
    ctx.clearRect(0, 0, size, size);
    const sc = Math.min(size / Math.max(1, box.w), size / Math.max(1, box.h));
    const dw = box.w * sc;
    const dh = box.h * sc;
    ctx.drawImage(img, box.x, box.y, box.w, box.h, (size - dw) / 2, (size - dh) / 2, dw, dh);
  }, [img, box, customUrl]);

  if (customUrl) {
    return <img src={customUrl} alt={alt} className={cn("object-contain", className)} />;
  }
  if (!box) {
    return (
      <div className={cn("grid place-items-center text-[11px] text-[#94A3B8]", className)}>
        Sem recorte
      </div>
    );
  }
  return <canvas ref={canvasRef} aria-label={alt} className={cn("object-contain", className)} />;
}

interface OfferReviewPanelProps {
  source: Source;
  capabilities: ServerCapabilities | null;
  selectedTarget: string | null;
  onSelectForCrop: (target: string) => void;
  onUpdateSource: (patch: Partial<Source>) => void;
  onClearCustomLogo: () => void;
  onUpdateOffer: (offerId: string, patch: Partial<OfferItem>) => void;
  onClearOfferCustomImage: (offerId: string) => void;
  onMoveOffer: (offerId: string, dir: -1 | 1) => void;
  onDeleteOffer: (offerId: string) => void;
  onAddEmptyOffer: () => void;
  onRemoveOfferBackground: (offer: OfferItem) => Promise<void>;
}

export function OfferReviewPanel({
  source,
  capabilities,
  selectedTarget,
  onSelectForCrop,
  onUpdateSource,
  onClearCustomLogo,
  onUpdateOffer,
  onClearOfferCustomImage,
  onMoveOffer,
  onDeleteOffer,
  onAddEmptyOffer,
  onRemoveOfferBackground,
}: OfferReviewPanelProps) {
  const logoFileRef = useRef<HTMLInputElement>(null);
  const offerFileRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const [segmentingId, setSegmentingId] = useState<string | null>(null);
  const [identityOpen, setIdentityOpen] = useState(false);
  const [advancedCards, setAdvancedCards] = useState<Record<string, boolean>>({});

  const reviewCount = source.offers.filter((o) => o.needsReview).length;

  const handleReplaceLogo = async (file: File | undefined) => {
    if (!file) return;
    const dataUrl = await fileToDataUrl(file);
    const img = await loadImage(dataUrl);
    onUpdateSource({ customLogoUrl: dataUrl, customLogoImg: img });
  };

  const handleReplaceOfferImg = async (offerId: string, file: File | undefined) => {
    if (!file) return;
    const dataUrl = await fileToDataUrl(file);
    const img = await loadImage(dataUrl);
    onUpdateOffer(offerId, {
      customImageUrl: dataUrl,
      customImg: img,
      segmentationStatus: "custom",
    });
  };

  const identitySummary = [
    source.storeName || "Logo/mercado",
    source.campaignTitle || "Sem campanha",
    source.validityText || "Validade não informada",
  ].join(" • ");

  return (
    <div className="space-y-4">
      {/* Essential Product Cards */}
      <section className="rounded-2xl border border-[#2A3443] bg-[#141A24] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="text-sm font-semibold text-[#F8FAFC]">
              Ofertas na tela ({source.offers.length})
            </h3>
            {reviewCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-medium text-amber-300">
                <AlertTriangle className="h-3 w-3" /> {reviewCount} revisão necessária
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onAddEmptyOffer}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#F43F4B] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#E13340]"
          >
            <Plus className="h-3.5 w-3.5" /> Adicionar produto
          </button>
        </div>

        {source.offers.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#2A3443] bg-[#0B0F17]/60 p-6 text-center text-sm text-[#94A3B8]">
            Nenhum produto extraído ainda. Clique em{" "}
            <strong className="text-[#F8FAFC]">“Adicionar produto”</strong> ou arraste diretamente
            sobre a arte original para marcar o primeiro item.
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {source.offers.map((offer, idx) => {
              const isSelected = selectedTarget === offer.id;
              const advOpen = Boolean(advancedCards[offer.id]);
              return (
                <article
                  key={offer.id}
                  className={cn(
                    "rounded-2xl border bg-[#1B2330] p-3.5 space-y-3 transition-all hover:border-[#3A4659]",
                    isSelected
                      ? "border-[#F43F4B] ring-1 ring-[#F43F4B]"
                      : offer.needsReview
                        ? "border-amber-500/50"
                        : "border-[#2A3443]",
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-lg bg-[#141A24] px-2 py-0.5 text-xs font-semibold text-[#F8FAFC]">
                        #{idx + 1}
                      </span>
                      {offer.needsReview ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2 py-0.5 text-[11px] font-medium text-amber-300">
                          <AlertTriangle className="h-3 w-3" /> Revisão necessária
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" /> {Math.round(offer.confidence * 100)}%
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => onMoveOffer(offer.id, -1)}
                        title="Mover para antes"
                        className="rounded-lg p-1 text-[#94A3B8] hover:bg-[#141A24] hover:text-[#F8FAFC] disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === source.offers.length - 1}
                        onClick={() => onMoveOffer(offer.id, 1)}
                        title="Mover para depois"
                        className="rounded-lg p-1 text-[#94A3B8] hover:bg-[#141A24] hover:text-[#F8FAFC] disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteOffer(offer.id)}
                        title="Excluir oferta"
                        className="rounded-lg p-1 text-[#94A3B8] hover:bg-[#F43F4B]/15 hover:text-[#F43F4B]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {offer.needsReview && offer.reviewReason && (
                    <p className="rounded-xl bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-200">
                      {offer.reviewReason}
                    </p>
                  )}

                  {/* Essential fields: thumbnail + description + price + unit */}
                  <div className="grid grid-cols-[78px_minmax(0,1fr)] gap-3">
                    <div className="flex h-[78px] w-[78px] items-center justify-center rounded-xl border border-[#2A3443] bg-white p-1.5">
                      <CropPreview
                        img={source.img}
                        box={offer.imageBox}
                        {...(offer.customImageUrl ? { customUrl: offer.customImageUrl } : {})}
                        alt={offer.description}
                        className="h-full w-full"
                      />
                    </div>

                    <div className="space-y-2">
                      <input
                        value={offer.description}
                        onChange={(e) => onUpdateOffer(offer.id, { description: e.target.value })}
                        placeholder="Descrição do produto"
                        aria-label={`Descrição do produto ${idx + 1}`}
                        className="w-full rounded-xl border border-[#2A3443] bg-[#141A24] px-2.5 py-1.5 text-xs font-medium text-[#F8FAFC] placeholder:text-[#94A3B8]/60 focus:border-[#F43F4B] focus:outline-none"
                      />
                      <div className="grid grid-cols-[1fr_84px] gap-1.5">
                        <input
                          value={offer.price}
                          onChange={(e) => onUpdateOffer(offer.id, { price: e.target.value })}
                          placeholder="Preço (ex: 8,99)"
                          aria-label={`Preço do produto ${idx + 1}`}
                          className="w-full rounded-xl border border-[#2A3443] bg-[#141A24] px-2.5 py-1.5 text-xs font-semibold text-[#F8FAFC] placeholder:text-[#94A3B8]/60 focus:border-[#F43F4B] focus:outline-none"
                        />
                        <input
                          value={offer.unit}
                          onChange={(e) =>
                            onUpdateOffer(offer.id, { unit: e.target.value.toUpperCase() })
                          }
                          placeholder="Unid."
                          aria-label={`Unidade do produto ${idx + 1}`}
                          className="w-full rounded-xl border border-[#2A3443] bg-[#141A24] px-2 py-1.5 text-xs font-semibold uppercase text-[#F8FAFC] focus:border-[#F43F4B] focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Quick action row */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#2A3443]">
                    <button
                      type="button"
                      onClick={() => onSelectForCrop(offer.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#2A3443] bg-[#141A24] px-2.5 py-1 text-[11px] font-medium text-[#F8FAFC] hover:border-[#3A4659]"
                    >
                      <Crop className="h-3 w-3 text-[#94A3B8]" /> Corrigir recorte
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setAdvancedCards((prev) => ({ ...prev, [offer.id]: !advOpen }))
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-[#2A3443] bg-[#141A24] px-2.5 py-1 text-[11px] font-medium text-[#94A3B8] hover:text-[#F8FAFC]"
                    >
                      <SlidersHorizontal className="h-3 w-3" />
                      Ajustes
                      <ChevronDown
                        className={cn("h-3 w-3 transition-transform", advOpen && "rotate-180")}
                      />
                    </button>

                    {offer.needsReview && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateOffer(offer.id, {
                            needsReview: false,
                            confidence: Math.max(offer.confidence, 0.95),
                          })
                        }
                        className="ml-auto inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500"
                      >
                        <CheckCircle2 className="h-3 w-3" /> Confirmar
                      </button>
                    )}
                  </div>

                  {/* Collapsible per-card advanced controls */}
                  {advOpen && (
                    <div className="space-y-2.5 rounded-xl border border-[#2A3443] bg-[#141A24] p-2.5">
                      <div className="flex flex-wrap gap-1">
                        {QUICK_UNITS.map((u) => (
                          <button
                            key={u}
                            type="button"
                            onClick={() => onUpdateOffer(offer.id, { unit: u })}
                            className={cn(
                              "rounded-md border px-2 py-0.5 text-[10px] font-medium",
                              offer.unit.toUpperCase() === u
                                ? "border-[#F43F4B] bg-[#F43F4B] text-white"
                                : "border-[#2A3443] text-[#94A3B8] hover:text-[#F8FAFC]",
                            )}
                          >
                            {u}
                          </button>
                        ))}
                      </div>

                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          value={offer.brand}
                          onChange={(e) => onUpdateOffer(offer.id, { brand: e.target.value })}
                          placeholder="Marca"
                          className="w-full rounded-lg border border-[#2A3443] bg-[#1B2330] px-2 py-1 text-xs text-[#F8FAFC]"
                        />
                        <input
                          value={offer.weightOrMeasure}
                          onChange={(e) =>
                            onUpdateOffer(offer.id, { weightOrMeasure: e.target.value })
                          }
                          placeholder="Gramatura (500g)"
                          className="w-full rounded-lg border border-[#2A3443] bg-[#1B2330] px-2 py-1 text-xs text-[#F8FAFC]"
                        />
                      </div>

                      <label className="block text-[11px] text-[#94A3B8]">
                        Zoom da foto ({Math.round(offer.imageScale * 100)}%)
                        <input
                          type="range"
                          min={70}
                          max={125}
                          value={Math.round(offer.imageScale * 100)}
                          onChange={(e) =>
                            onUpdateOffer(offer.id, {
                              imageScale: Number(e.target.value) / 100,
                            })
                          }
                          className="mt-1 w-full accent-[#F43F4B]"
                        />
                      </label>

                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => offerFileRefs.current[offer.id]?.click()}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#2A3443] bg-[#1B2330] px-2 py-1 text-[11px] text-[#F8FAFC] hover:border-[#3A4659]"
                        >
                          <ImagePlus className="h-3 w-3" /> Substituir imagem
                        </button>
                        <input
                          ref={(el) => {
                            offerFileRefs.current[offer.id] = el;
                          }}
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={(e) => {
                            void handleReplaceOfferImg(offer.id, e.target.files?.[0]);
                            e.target.value = "";
                          }}
                        />

                        {offer.customImageUrl ? (
                          <button
                            type="button"
                            onClick={() => onClearOfferCustomImage(offer.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#2A3443] bg-[#1B2330] px-2 py-1 text-[11px] text-[#F8FAFC]"
                          >
                            <RotateCcw className="h-3 w-3" /> Restaurar recorte
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={segmentingId === offer.id}
                            onClick={async () => {
                              setSegmentingId(offer.id);
                              try {
                                await onRemoveOfferBackground(offer);
                              } finally {
                                setSegmentingId(null);
                              }
                            }}
                            title={
                              capabilities?.segmentationConfigured
                                ? "Remover fundo via serviço de segmentação"
                                : "Serviço de remoção de fundo não conectado no servidor"
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-[#2A3443] bg-[#1B2330] px-2 py-1 text-[11px] text-[#94A3B8] hover:text-[#F8FAFC] disabled:opacity-40"
                          >
                            <Eraser className="h-3 w-3" />
                            {segmentingId === offer.id ? "Segmentando…" : "Remover fundo"}
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Expandable Advanced Panel: Identity, campaign & footer */}
      <Collapsible
        open={identityOpen}
        onOpenChange={setIdentityOpen}
        className="rounded-2xl border border-[#2A3443] bg-[#141A24]"
      >
        <CollapsibleTrigger asChild>
          <button
            type="button"
            className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[#1B2330]/50 rounded-2xl"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-[#F43F4B]" />
                <span className="text-sm font-semibold text-[#F8FAFC]">
                  Identidade, logo, campanha e rodapé (avançado)
                </span>
              </div>
              <p className="mt-0.5 truncate text-xs text-[#94A3B8]">{identitySummary}</p>
            </div>
            <ChevronDown
              className={cn(
                "h-4 w-4 shrink-0 text-[#94A3B8] transition-transform",
                identityOpen && "rotate-180",
              )}
            />
          </button>
        </CollapsibleTrigger>

        <CollapsibleContent className="border-t border-[#2A3443] p-4 space-y-4">
          {capabilities && !capabilities.segmentationConfigured && (
            <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
              Segmentação automática não conectada (REMOVEBG_API_KEY) • substituição manual por PNG
              transparente disponível em Ajustes de cada produto.
            </p>
          )}

          <div className="grid gap-4 md:grid-cols-3">
            {/* Logo card */}
            <div className="rounded-xl border border-[#2A3443] bg-[#1B2330] p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#94A3B8]">Logo do mercado</span>
                <button
                  type="button"
                  onClick={() => onSelectForCrop(TARGET_LOGO)}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-lg border border-[#2A3443] px-2 py-0.5 text-[11px] text-[#F8FAFC] hover:border-[#3A4659]",
                    selectedTarget === TARGET_LOGO && "border-sky-400 text-sky-300",
                  )}
                >
                  <Crop className="h-3 w-3" /> Ajustar recorte
                </button>
              </div>
              <div className="flex h-20 items-center justify-center rounded-xl bg-white/95 p-2">
                <CropPreview
                  img={source.img}
                  box={source.logoBox}
                  {...(source.customLogoUrl ? { customUrl: source.customLogoUrl } : {})}
                  alt="Logo"
                  className="h-full w-full"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => logoFileRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#2A3443] bg-[#141A24] px-2.5 py-1 text-[11px] text-[#F8FAFC] hover:border-[#3A4659]"
                >
                  <ImagePlus className="h-3 w-3" /> Substituir logo
                </button>
                {source.customLogoUrl && (
                  <button
                    type="button"
                    onClick={onClearCustomLogo}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#2A3443] bg-[#141A24] px-2.5 py-1 text-[11px] text-[#F8FAFC]"
                  >
                    <RotateCcw className="h-3 w-3" /> Usar recorte
                  </button>
                )}
                <input
                  ref={logoFileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    void handleReplaceLogo(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </div>
              <input
                value={source.storeName}
                onChange={(e) => onUpdateSource({ storeName: e.target.value })}
                placeholder="Nome do supermercado"
                className="w-full rounded-xl border border-[#2A3443] bg-[#141A24] px-2.5 py-1.5 text-xs text-[#F8FAFC]"
              />
            </div>

            {/* Campaign card */}
            <div className="rounded-xl border border-[#2A3443] bg-[#1B2330] p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#94A3B8]">Campanha / selo</span>
                <button
                  type="button"
                  onClick={() => onSelectForCrop(TARGET_CAMPAIGN)}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-lg border border-[#2A3443] px-2 py-0.5 text-[11px] text-[#F8FAFC] hover:border-[#3A4659]",
                    selectedTarget === TARGET_CAMPAIGN && "border-emerald-400 text-emerald-300",
                  )}
                >
                  <Crop className="h-3 w-3" /> Ajustar recorte
                </button>
              </div>
              <div className="flex h-20 items-center justify-center rounded-xl bg-[#141A24] p-2">
                <CropPreview
                  img={source.img}
                  box={source.campaignBox}
                  alt="Campanha"
                  className="h-full w-full"
                />
              </div>
              <input
                value={source.campaignTitle}
                onChange={(e) => onUpdateSource({ campaignTitle: e.target.value })}
                placeholder="Nome da campanha (ex: Hortifruti Natal Verde)"
                className="w-full rounded-xl border border-[#2A3443] bg-[#141A24] px-2.5 py-1.5 text-xs text-[#F8FAFC]"
              />
              <input
                value={source.campaignBadgeText}
                onChange={(e) => onUpdateSource({ campaignBadgeText: e.target.value })}
                placeholder="Subtítulo ou selo adicional"
                className="w-full rounded-xl border border-[#2A3443] bg-[#141A24] px-2.5 py-1.5 text-xs text-[#F8FAFC]"
              />
            </div>

            {/* Validity & disclaimers card */}
            <div className="rounded-xl border border-[#2A3443] bg-[#1B2330] p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#94A3B8]">Validade e rodapé</span>
                <button
                  type="button"
                  onClick={() => onSelectForCrop(TARGET_VALIDITY)}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-lg border border-[#2A3443] px-2 py-0.5 text-[11px] text-[#F8FAFC] hover:border-[#3A4659]",
                    selectedTarget === TARGET_VALIDITY && "border-amber-400 text-amber-300",
                  )}
                >
                  <Crop className="h-3 w-3" /> Ajustar recorte
                </button>
              </div>
              <input
                value={source.validityText}
                onChange={(e) => onUpdateSource({ validityText: e.target.value })}
                placeholder="Validade (ex: Ofertas válidas de 18 a 24/12)"
                className="w-full rounded-xl border border-[#2A3443] bg-[#141A24] px-2.5 py-1.5 text-xs text-[#F8FAFC]"
              />
              <input
                value={source.legalNotes}
                onChange={(e) => onUpdateSource({ legalNotes: e.target.value })}
                placeholder="Ressalvas obrigatórias"
                className="w-full rounded-xl border border-[#2A3443] bg-[#141A24] px-2.5 py-1.5 text-xs text-[#F8FAFC]"
              />
              <input
                value={source.storeContact}
                onChange={(e) => onUpdateSource({ storeContact: e.target.value })}
                placeholder="Endereço, loja ou telefone"
                className="w-full rounded-xl border border-[#2A3443] bg-[#141A24] px-2.5 py-1.5 text-xs text-[#F8FAFC]"
              />
            </div>
          </div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}
