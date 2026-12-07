import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Download,
  FileArchive,
  ImagePlus,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Tv,
  Upload,
} from "lucide-react";
import {
  CropEditor,
  TARGET_CAMPAIGN,
  TARGET_LOGO,
  TARGET_VALIDITY,
} from "@/components/mactv/CropEditor";
import { OfferReviewPanel } from "@/components/mactv/OfferReviewPanel";
import { analyzeOfferFn, getCapabilitiesFn, removeBackgroundFn } from "@/lib/mactv/analyze-fn";
import { BACKGROUNDS } from "@/lib/mactv/backgrounds";
import { canvasToBlob, composeSource, downloadBlob } from "@/lib/mactv/compose";
import {
  computeImageHash,
  cropBoxToDataUrl,
  loadImage,
  prepareAnalysisDataUrl,
} from "@/lib/mactv/image-utils";
import type {
  AiAnalysisResult,
  OfferItem,
  PixelBox,
  ServerCapabilities,
  Settings,
  Source,
} from "@/lib/mactv/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Mac TV — Conversor Inteligente de Ofertas" },
      {
        name: "description",
        content: "Converta artes de ofertas de supermercado em telas 1920×1080 para TV.",
      },
      { property: "og:title", content: "Mac TV — Conversor Inteligente de Ofertas" },
      {
        property: "og:description",
        content: "Converta artes de ofertas de supermercado em telas 1920×1080 para TV.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Index,
});

function applyAnalysisToSource(src: Source, analysis: AiAnalysisResult): Source {
  return {
    ...src,
    mode: "recreate",
    analysisStatus: "done",
    analysisError: null,
    analysis,
    storeName: analysis.storeName || src.storeName,
    campaignTitle: analysis.campaignTitle || src.campaignTitle,
    campaignBadgeText: analysis.campaignBadgeText || src.campaignBadgeText,
    logoBox: analysis.logoBox,
    campaignBox: analysis.campaignBox,
    validityBox: analysis.validityBox,
    validityText: analysis.validityText || src.validityText,
    legalNotes: analysis.legalNotes || src.legalNotes,
    storeContact: analysis.storeContact || src.storeContact,
    offers: analysis.products.map((p) => ({ ...p })),
  };
}

function Index() {
  const [sources, setSources] = useState<Source[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [settings, setSettings] = useState<Settings>({
    backgroundId: "vermelho",
    customBg: null,
    grid: 6,
    storeName: "",
    validityText: "",
  });
  const [previews, setPreviews] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState(false);
  const [capabilities, setCapabilities] = useState<ServerCapabilities | null>(null);
  const [selectedTarget, setSelectedTarget] = useState<string | null>(null);
  const [drawTarget, setDrawTarget] = useState<string | "new-product">("new-product");
  const [segmentationNotice, setSegmentationNotice] = useState<string | null>(null);

  // Cache structured AI results by imageHash so layout/bg/text edits never re-run AI
  const analysisCacheRef = useRef<Record<string, AiAnalysisResult>>({});
  const fileRef = useRef<HTMLInputElement>(null);
  const bgRef = useRef<HTMLInputElement>(null);
  const cropSectionRef = useRef<HTMLElement>(null);

  const active = sources.find((s) => s.id === activeId) ?? sources[0];

  useEffect(() => {
    void getCapabilitiesFn()
      .then((cap) => setCapabilities(cap))
      .catch(() => setCapabilities(null));
  }, []);

  const updateSource = (id: string, updater: Partial<Source> | ((prev: Source) => Source)) => {
    setSources((prev) =>
      prev.map((s) => {
        if (s.id !== id) return s;
        return typeof updater === "function" ? updater(s) : { ...s, ...updater };
      }),
    );
  };

  const runAiAnalysis = async (src: Source, opts?: { force?: boolean }) => {
    const cached = !opts?.force ? analysisCacheRef.current[src.imageHash] : undefined;
    if (cached) {
      updateSource(src.id, (prev) => applyAnalysisToSource(prev, cached));
      return;
    }

    updateSource(src.id, {
      mode: "recreate",
      analysisStatus: "analyzing",
      analysisError: null,
    });

    try {
      const payloadUrl = src.dataUrl || prepareAnalysisDataUrl(src.img);
      const res = await analyzeOfferFn({
        data: {
          imageDataUrl: payloadUrl,
          width: src.img.naturalWidth,
          height: src.img.naturalHeight,
          imageHash: src.imageHash,
        },
      });

      if (!res.ok) {
        updateSource(src.id, {
          analysisStatus: "error",
          analysisError: { code: res.errorCode, message: res.message },
        });
        return;
      }

      analysisCacheRef.current[src.imageHash] = res.analysis;
      updateSource(src.id, (prev) => applyAnalysisToSource(prev, res.analysis));
    } catch (err) {
      updateSource(src.id, {
        analysisStatus: "error",
        analysisError: {
          code: "REQUEST_ERROR",
          message:
            err instanceof Error
              ? err.message
              : "Não foi possível completar a análise visual com IA.",
        },
      });
    }
  };

  const addFiles = async (files: FileList | null) => {
    if (!files) return;
    setBusy(true);
    const added: Source[] = [];
    for (const f of Array.from(files)) {
      if (!/image\/(jpeg|png|webp)/.test(f.type)) continue;
      const url = URL.createObjectURL(f);
      const img = await loadImage(url);
      const imageHash = await computeImageHash(f);
      const dataUrl = prepareAnalysisDataUrl(img);
      const cached = analysisCacheRef.current[imageHash];

      const base: Source = {
        id: crypto.randomUUID(),
        name: f.name.replace(/\.[^.]+$/, ""),
        url,
        dataUrl,
        imageHash,
        img,
        mode: "recreate", // Default primary mode: Recriar para TV
        analysisStatus: cached ? "done" : "idle",
        analysisError: null,
        analysis: cached ?? null,
        storeName: "",
        campaignTitle: "",
        campaignBadgeText: "",
        logoBox: null,
        campaignBox: null,
        validityBox: null,
        validityText: "",
        legalNotes: "",
        storeContact: "",
        offers: [],
      };
      added.push(cached ? applyAnalysisToSource(base, cached) : base);
    }

    if (added.length > 0) {
      setSources((p) => [...p, ...added]);
      setActiveId(added[0]!.id);
      setSelectedTarget(null);
      setDrawTarget("new-product");
    }
    setBusy(false);

    // Run real multimodal AI analysis automatically for new uploads without cache
    for (const src of added) {
      if (!analysisCacheRef.current[src.imageHash]) {
        void runAiAnalysis(src);
      }
    }
  };

  useEffect(() => {
    const t = setTimeout(() => {
      const next: Record<string, string[]> = {};
      for (const s of sources) {
        next[s.id] = composeSource(s, settings).map((c) => c.toDataURL("image/jpeg", 0.78));
      }
      setPreviews(next);
    }, 120);
    return () => clearTimeout(t);
  }, [sources, settings]);

  const exportOne = async (s: Source, fmt: "jpg" | "png") => {
    const pages = composeSource(s, settings);
    for (const [i, c] of pages.entries()) {
      downloadBlob(
        await canvasToBlob(c, fmt),
        `${s.name}-tv${pages.length > 1 ? `-${i + 1}` : ""}.${fmt}`,
      );
    }
  };

  const exportZip = async (fmt: "jpg" | "png") => {
    setBusy(true);
    try {
      const { default: JSZip } = await import("jszip");
      const zip = new JSZip();
      let n = 0;
      for (const s of sources) {
        for (const c of composeSource(s, settings)) {
          zip.file(`${String(++n).padStart(3, "0")}-${s.name}.${fmt}`, await canvasToBlob(c, fmt));
        }
      }
      downloadBlob(
        await zip.generateAsync({ type: "blob", compression: "STORE" }),
        "mac-tv-ofertas.zip",
      );
    } finally {
      setBusy(false);
    }
  };

  const handleBoxChange = (src: Source, target: string, box: PixelBox) => {
    if (target === TARGET_LOGO) {
      updateSource(src.id, { logoBox: box });
    } else if (target === TARGET_CAMPAIGN) {
      updateSource(src.id, { campaignBox: box });
    } else if (target === TARGET_VALIDITY) {
      updateSource(src.id, { validityBox: box });
    } else {
      updateSource(src.id, (prev) => ({
        ...prev,
        offers: prev.offers.map((o) => (o.id === target ? { ...o, imageBox: box } : o)),
      }));
    }
  };

  const handleCreateProductBox = (src: Source, box: PixelBox) => {
    const newOffer: OfferItem = {
      id: `offer-manual-${crypto.randomUUID().slice(0, 6)}`,
      description: `Produto ${src.offers.length + 1}`,
      brand: "",
      weightOrMeasure: "",
      price: "",
      unit: "CADA",
      imageBox: box,
      confidence: 1,
      needsReview: true,
      reviewReason: "Preencha descrição, preço e unidade.",
      segmentationStatus: "original",
      imageScale: 1,
    };
    updateSource(src.id, (prev) => ({
      ...prev,
      mode: "recreate",
      offers: [...prev.offers, newOffer],
    }));
    setSelectedTarget(newOffer.id);
  };

  const handleDeleteTarget = (src: Source, target: string) => {
    if (target === TARGET_LOGO) {
      updateSource(src.id, { logoBox: null });
    } else if (target === TARGET_CAMPAIGN) {
      updateSource(src.id, { campaignBox: null });
    } else if (target === TARGET_VALIDITY) {
      updateSource(src.id, { validityBox: null });
    } else {
      updateSource(src.id, (prev) => ({
        ...prev,
        offers: prev.offers.filter((o) => o.id !== target),
      }));
    }
  };

  const handleAddEmptyOffer = (src: Source) => {
    const W = src.img.naturalWidth;
    const H = src.img.naturalHeight;
    const defaultBox: PixelBox = {
      x: Math.round(W * 0.2),
      y: Math.round(H * 0.25),
      w: Math.round(W * 0.25),
      h: Math.round(H * 0.2),
    };
    handleCreateProductBox(src, defaultBox);
  };

  const handleSelectForCrop = (target: string) => {
    setSelectedTarget(target);
    setDrawTarget(target);
    cropSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  const handleRemoveOfferBackground = async (src: Source, offer: OfferItem) => {
    setSegmentationNotice(null);
    const cropUrl = cropBoxToDataUrl(src.img, offer.imageBox);
    const res = await removeBackgroundFn({ data: { imageDataUrl: cropUrl } });
    if (!res.ok) {
      setSegmentationNotice(res.message);
      return;
    }
    const img = await loadImage(res.imageDataUrl);
    updateSource(src.id, (prev) => ({
      ...prev,
      offers: prev.offers.map((o) =>
        o.id === offer.id
          ? {
              ...o,
              customImageUrl: res.imageDataUrl,
              customImg: img,
              segmentationStatus: "segmented",
            }
          : o,
      ),
    }));
  };

  const totalScreens = Object.values(previews).reduce((a, p) => a + p.length, 0);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="grid h-9 w-9 place-items-center rounded-lg bg-primary text-primary-foreground">
            <Tv className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold leading-tight">Mac TV</h1>
            <p className="text-xs text-muted-foreground">
              Conversor Inteligente de Ofertas · 1920 × 1080
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {capabilities && (
            <span
              className={cn(
                "hidden rounded-md border px-2.5 py-1 text-xs md:inline-flex",
                capabilities.aiConfigured
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                  : "border-amber-500/40 bg-amber-500/10 text-amber-300",
              )}
            >
              {capabilities.aiConfigured
                ? `IA: ${capabilities.aiProvider}`
                : "IA não configurada (modo manual disponível)"}
            </span>
          )}
          <button
            disabled={!sources.length || busy}
            onClick={() => exportZip("jpg")}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-40"
          >
            <FileArchive className="h-4 w-4" /> Baixar ZIP (JPG)
          </button>
          <button
            disabled={!sources.length || busy}
            onClick={() => exportZip("png")}
            className="inline-flex items-center gap-2 rounded-md border border-border px-4 py-2 text-sm hover:bg-accent disabled:opacity-40"
          >
            ZIP (PNG)
          </button>
        </div>
      </header>

      <div className="grid gap-6 p-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="space-y-6">
          <section className="space-y-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Artes
            </h2>
            <button
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                void addFiles(e.dataTransfer.files);
              }}
              className="flex w-full flex-col items-center gap-2 rounded-lg border-2 border-dashed border-border p-6 text-sm text-muted-foreground hover:border-primary hover:text-foreground"
            >
              <Upload className="h-6 w-6" />{" "}
              {busy ? "Processando…" : "Enviar imagens (JPG, PNG, WebP)"}
            </button>
            <input
              ref={fileRef}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              aria-label="Enviar artes"
              onChange={(e) => {
                void addFiles(e.target.files);
                e.target.value = "";
              }}
            />
            <ul className="space-y-1">
              {sources.map((s) => (
                <li key={s.id}>
                  <div
                    className={cn(
                      "grid grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-2 rounded-md p-1.5",
                      active?.id === s.id ? "bg-accent" : "hover:bg-accent/50",
                    )}
                  >
                    <img src={s.url} alt="" className="h-10 w-10 rounded object-cover" />
                    <button
                      onClick={() => {
                        setActiveId(s.id);
                        setSelectedTarget(null);
                      }}
                      className="min-w-0 text-left"
                    >
                      <div className="truncate text-sm">{s.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {s.mode === "safe"
                          ? "Modo seguro"
                          : s.analysisStatus === "analyzing"
                            ? "Analisando com IA…"
                            : `${s.offers.length} produto(s)`}
                      </div>
                    </button>
                    <button
                      aria-label="Remover"
                      onClick={() => setSources((p) => p.filter((x) => x.id !== s.id))}
                      className="p-1 text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Fundo
            </h2>
            <div className="grid grid-cols-5 gap-2">
              {BACKGROUNDS.map((b) => (
                <button
                  key={b.id}
                  title={b.name}
                  aria-label={b.name}
                  onClick={() => setSettings((s) => ({ ...s, backgroundId: b.id, customBg: null }))}
                  className={cn(
                    "aspect-video rounded border-2",
                    !settings.customBg && settings.backgroundId === b.id
                      ? "border-foreground"
                      : "border-transparent",
                  )}
                  style={{ background: b.swatch }}
                />
              ))}
            </div>
            <button
              onClick={() => bgRef.current?.click()}
              className={cn(
                "inline-flex w-full items-center justify-center gap-2 rounded-md border px-3 py-1.5 text-sm hover:bg-accent",
                settings.customBg ? "border-foreground" : "border-border",
              )}
            >
              <ImagePlus className="h-4 w-4" />{" "}
              {settings.customBg ? "Fundo próprio ativo" : "Usar fundo próprio"}
            </button>
            <input
              ref={bgRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const img = await loadImage(URL.createObjectURL(f));
                setSettings((s) => ({ ...s, customBg: img }));
              }}
            />
          </section>

          <section className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Layout
            </h2>
            <div className="grid grid-cols-2 gap-2">
              {([4, 6] as const).map((g) => (
                <button
                  key={g}
                  onClick={() => setSettings((s) => ({ ...s, grid: g }))}
                  className={cn(
                    "rounded-md border px-3 py-1.5 text-sm",
                    settings.grid === g
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border hover:bg-accent",
                  )}
                >
                  {g} por tela
                </button>
              ))}
            </div>
            <label className="block space-y-1 text-sm">
              <span className="text-muted-foreground">Nome do mercado (se não houver logo)</span>
              <input
                value={settings.storeName}
                onChange={(e) => setSettings((s) => ({ ...s, storeName: e.target.value }))}
                className="w-full rounded-md border border-input bg-background px-3 py-1.5"
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span className="text-muted-foreground">Validade (se não houver recorte)</span>
              <input
                value={settings.validityText}
                placeholder="Ofertas válidas até…"
                onChange={(e) => setSettings((s) => ({ ...s, validityText: e.target.value }))}
                className="w-full rounded-md border border-input bg-background px-3 py-1.5"
              />
            </label>
          </section>
        </aside>

        <main className="min-w-0 space-y-6">
          {!active ? (
            <div className="grid min-h-[60vh] place-items-center rounded-xl border border-dashed border-border text-center p-6">
              <div className="max-w-md space-y-2 text-muted-foreground">
                <Tv className="mx-auto h-10 w-10" />
                <p className="text-foreground font-medium">
                  Envie uma ou mais artes de ofertas para começar
                </p>
                <p className="text-sm">
                  O modo principal <strong>Recriar para TV</strong> separa logo, campanha, produtos,
                  preços, unidades e validade para recompor em 1920 × 1080 no navegador.
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* Primary action bar + live AI status */}
              <section
                ref={cropSectionRef}
                className="space-y-4 rounded-xl border border-border bg-card p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-semibold">Recriar para TV · {active.name}</h2>
                    <p className="text-xs text-muted-foreground">
                      Separação de elementos e conferência antes da exportação 1920 × 1080
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 text-sm">
                    <button
                      type="button"
                      disabled={active.analysisStatus === "analyzing"}
                      onClick={() => {
                        if (active.mode === "safe") {
                          updateSource(active.id, { mode: "recreate" });
                          if (active.analysisStatus === "idle") {
                            void runAiAnalysis(active);
                          }
                        } else {
                          void runAiAnalysis(active, { force: true });
                        }
                      }}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 font-medium transition-colors disabled:opacity-50",
                        active.mode === "recreate"
                          ? "bg-primary text-primary-foreground hover:bg-primary/90"
                          : "border border-primary text-primary hover:bg-primary/10",
                      )}
                    >
                      {active.analysisStatus === "analyzing" ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" /> Analisando com IA…
                        </>
                      ) : active.mode === "recreate" && active.analysis ? (
                        <>
                          <RefreshCw className="h-4 w-4" /> Recriar para TV (Reanalisar)
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-4 w-4" /> Recriar para TV
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        updateSource(active.id, {
                          mode: active.mode === "safe" ? "recreate" : "safe",
                        })
                      }
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5",
                        active.mode === "safe"
                          ? "border-foreground bg-accent text-foreground"
                          : "border-border text-muted-foreground hover:bg-accent hover:text-foreground",
                      )}
                    >
                      <ShieldCheck className="h-4 w-4" />{" "}
                      {active.mode === "safe" ? "Modo seguro ativo" : "Modo seguro (alternativo)"}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        updateSource(active.id, {
                          offers: [],
                          logoBox: null,
                          campaignBox: null,
                          validityBox: null,
                        })
                      }
                      className="rounded-md border border-border px-3 py-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                    >
                      Limpar recortes
                    </button>
                  </div>
                </div>

                {active.analysisStatus === "analyzing" && (
                  <div className="flex items-center gap-2 rounded-lg border border-primary/40 bg-primary/10 px-3.5 py-2.5 text-sm text-foreground">
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                    Executando análise visual multimodal para identificar logo, campanha, produtos,
                    preços, unidades e validade…
                  </div>
                )}

                {active.analysisError && (
                  <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/50 bg-amber-500/10 px-3.5 py-2.5 text-sm text-amber-200">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                    <div className="space-y-1">
                      <p className="font-medium">
                        {active.analysisError.code === "MISSING_AI_KEY"
                          ? "Análise automática indisponível no momento"
                          : "Erro na análise automática com IA"}
                      </p>
                      <p className="text-xs text-amber-200/90">{active.analysisError.message}</p>
                    </div>
                  </div>
                )}

                {segmentationNotice && (
                  <div className="flex items-start justify-between gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-200">
                    <span>{segmentationNotice}</span>
                    <button
                      type="button"
                      onClick={() => setSegmentationNotice(null)}
                      className="underline hover:text-white"
                    >
                      Fechar
                    </button>
                  </div>
                )}

                {active.mode === "safe" && (
                  <p className="text-sm text-muted-foreground">
                    Modo seguro alternativo ativo: a arte original inteira será exibida
                    centralizada. Clique em <strong>Recriar para TV</strong> para usar a composição
                    horizontal com grade de ofertas.
                  </p>
                )}

                <CropEditor
                  source={active}
                  selectedTarget={selectedTarget}
                  drawTarget={drawTarget}
                  onSelectTarget={setSelectedTarget}
                  onSetDrawTarget={setDrawTarget}
                  onChangeBox={(target, box) => handleBoxChange(active, target, box)}
                  onCreateProductBox={(box) => handleCreateProductBox(active, box)}
                  onDeleteTarget={(target) => handleDeleteTarget(active, target)}
                />
              </section>

              {/* Live 1920x1080 horizontal preview */}
              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-semibold">
                    Prévia 1920 × 1080{" "}
                    <span className="text-sm font-normal text-muted-foreground">
                      · {totalScreens} tela(s) no total · Grade {settings.grid} por tela
                    </span>
                  </h2>
                  <div className="flex gap-2 text-sm">
                    <button
                      onClick={() => exportOne(active, "jpg")}
                      className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-primary-foreground hover:bg-primary/90"
                    >
                      <Download className="h-4 w-4" /> JPG
                    </button>
                    <button
                      onClick={() => exportOne(active, "png")}
                      className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 hover:bg-accent"
                    >
                      <Download className="h-4 w-4" /> PNG
                    </button>
                  </div>
                </div>
                <div className="grid gap-4 xl:grid-cols-2">
                  {(previews[active.id] ?? []).map((u, i) => (
                    <figure key={i} className="overflow-hidden rounded-lg border border-border">
                      <img src={u} alt={`Tela ${i + 1}`} className="aspect-video w-full" />
                      <figcaption className="px-3 py-1.5 text-xs text-muted-foreground">
                        Tela {i + 1} de {(previews[active.id] ?? []).length} · 1920 × 1080
                      </figcaption>
                    </figure>
                  ))}
                </div>
              </section>

              {/* Conference & Review Editor */}
              {active.mode === "recreate" && (
                <OfferReviewPanel
                  source={active}
                  capabilities={capabilities}
                  selectedTarget={selectedTarget}
                  onSelectForCrop={handleSelectForCrop}
                  onUpdateSource={(patch) => updateSource(active.id, patch)}
                  onClearCustomLogo={() =>
                    updateSource(active.id, (prev) => {
                      const next = { ...prev };
                      delete next.customLogoUrl;
                      delete next.customLogoImg;
                      return next;
                    })
                  }
                  onUpdateOffer={(offerId, patch) =>
                    updateSource(active.id, (prev) => ({
                      ...prev,
                      offers: prev.offers.map((o) => (o.id === offerId ? { ...o, ...patch } : o)),
                    }))
                  }
                  onClearOfferCustomImage={(offerId) =>
                    updateSource(active.id, (prev) => ({
                      ...prev,
                      offers: prev.offers.map((o) => {
                        if (o.id !== offerId) return o;
                        const next: OfferItem = { ...o, segmentationStatus: "original" };
                        delete next.customImageUrl;
                        delete next.customImg;
                        return next;
                      }),
                    }))
                  }
                  onMoveOffer={(offerId, dir) =>
                    updateSource(active.id, (prev) => {
                      const idx = prev.offers.findIndex((o) => o.id === offerId);
                      const nextIdx = idx + dir;
                      if (idx < 0 || nextIdx < 0 || nextIdx >= prev.offers.length) return prev;
                      const copy = [...prev.offers];
                      const [moved] = copy.splice(idx, 1);
                      if (moved) copy.splice(nextIdx, 0, moved);
                      return { ...prev, offers: copy };
                    })
                  }
                  onDeleteOffer={(offerId) =>
                    updateSource(active.id, (prev) => ({
                      ...prev,
                      offers: prev.offers.filter((o) => o.id !== offerId),
                    }))
                  }
                  onAddEmptyOffer={() => handleAddEmptyOffer(active)}
                  onRemoveOfferBackground={(offer) => handleRemoveOfferBackground(active, offer)}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
