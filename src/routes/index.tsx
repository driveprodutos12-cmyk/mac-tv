import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Crop,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  CropEditor,
  TARGET_CAMPAIGN,
  TARGET_LOGO,
  TARGET_VALIDITY,
} from "@/components/mactv/CropEditor";
import { EmptyStudioHero } from "@/components/mactv/EmptyStudioHero";
import { OfferReviewPanel } from "@/components/mactv/OfferReviewPanel";
import { StudioHeader } from "@/components/mactv/StudioHeader";
import { StudioSidebar } from "@/components/mactv/StudioSidebar";
import { TvPreviewStage } from "@/components/mactv/TvPreviewStage";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { analyzeOfferFn, getCapabilitiesFn, removeBackgroundFn } from "@/lib/mactv/analyze-fn";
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
      { title: "Mac TV — Studio de Ofertas 1920×1080" },
      {
        name: "description",
        content: "Converta artes de ofertas de supermercado em telas 1920×1080 para TV.",
      },
      { property: "og:title", content: "Mac TV — Studio de Ofertas 1920×1080" },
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
  const [activeScreenIndex, setActiveScreenIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [capabilities, setCapabilities] = useState<ServerCapabilities | null>(null);
  const [selectedTarget, setSelectedTarget] = useState<string | null>(null);
  const [drawTarget, setDrawTarget] = useState<string | "new-product">("new-product");
  const [segmentationNotice, setSegmentationNotice] = useState<string | null>(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const analysisCacheRef = useRef<Record<string, AiAnalysisResult>>({});
  const fileRef = useRef<HTMLInputElement>(null);
  const cropSectionRef = useRef<HTMLElement>(null);

  const active = sources.find((s) => s.id === activeId) ?? sources[0];
  const activePreviews = active ? (previews[active.id] ?? []) : [];

  useEffect(() => {
    void getCapabilitiesFn()
      .then((cap) => setCapabilities(cap))
      .catch(() => setCapabilities(null));
  }, []);

  useEffect(() => {
    if (activeScreenIndex >= activePreviews.length && activePreviews.length > 0) {
      setActiveScreenIndex(0);
    }
  }, [activePreviews.length, activeScreenIndex]);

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
      toast.success(
        `Análise concluída: ${res.analysis.products.length} oferta(s) identificada(s).`,
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Não foi possível completar a análise visual com IA.";
      updateSource(src.id, {
        analysisStatus: "error",
        analysisError: { code: "REQUEST_ERROR", message: msg },
      });
      toast.error(msg);
    }
  };

  const addFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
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
        mode: "recreate",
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
      setActiveScreenIndex(0);
      setSelectedTarget(null);
      setDrawTarget("new-product");
      setMobileSidebarOpen(false);
      toast.success(
        `${added.length} ${added.length === 1 ? "arte adicionada" : "artes adicionadas"}.`,
      );
    } else {
      toast.error("Selecione imagens nos formatos JPG, PNG ou WebP.");
    }
    setBusy(false);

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
        next[s.id] = composeSource(s, settings).map((c) => c.toDataURL("image/jpeg", 0.8));
      }
      setPreviews(next);
    }, 100);
    return () => clearTimeout(t);
  }, [sources, settings]);

  const exportOne = async (s: Source, fmt: "jpg" | "png") => {
    setBusy(true);
    try {
      const pages = composeSource(s, settings);
      for (const [i, c] of pages.entries()) {
        downloadBlob(
          await canvasToBlob(c, fmt),
          `${s.name}-tv${pages.length > 1 ? `-${i + 1}` : ""}.${fmt}`,
        );
      }
      toast.success(`${pages.length} arquivo(s) ${fmt.toUpperCase()} 1920×1080 exportado(s).`);
    } catch {
      toast.error("Erro ao exportar imagem.");
    } finally {
      setBusy(false);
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
      toast.success(`Pacote ZIP (${n} tela(s) ${fmt.toUpperCase()} 1920×1080) baixado.`);
    } catch {
      toast.error("Erro ao gerar pacote ZIP.");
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
      toast.error(res.message);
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
    toast.success("Fundo removido do recorte.");
  };

  const totalScreens = Object.values(previews).reduce((a, p) => a + p.length, 0);

  const sidebarProps = {
    sources,
    activeId: active?.id ?? null,
    settings,
    busy,
    onAddFiles: (files: FileList | null) => void addFiles(files),
    onSelectSource: (id: string) => {
      setActiveId(id);
      setActiveScreenIndex(0);
      setSelectedTarget(null);
      setMobileSidebarOpen(false);
    },
    onRemoveSource: (id: string) => {
      setSources((p) => p.filter((x) => x.id !== id));
      if (activeId === id) setSelectedTarget(null);
    },
    onUpdateSettings: setSettings,
    onTriggerFilePicker: () => fileRef.current?.click(),
  };

  const renderProcessingBadge = (s: Source) => {
    if (s.mode === "safe") {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2A3443] bg-[#1B2330] px-2.5 py-1 text-[11px] font-medium text-[#94A3B8]">
          <ShieldCheck className="h-3.5 w-3.5" /> Modo seguro ativo
        </span>
      );
    }
    if (s.analysisStatus === "analyzing") {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F43F4B]/40 bg-[#F43F4B]/15 px-2.5 py-1 text-[11px] font-medium text-[#F8FAFC]">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#F43F4B]" /> Analisando arte…
        </span>
      );
    }
    if (s.offers.some((o) => o.needsReview)) {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-medium text-amber-300">
          <AlertTriangle className="h-3.5 w-3.5" /> Revisão pendente
        </span>
      );
    }
    if (s.offers.length > 0) {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
          <Sparkles className="h-3.5 w-3.5" /> Pronto para exportar
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2A3443] bg-[#1B2330] px-2.5 py-1 text-[11px] font-medium text-[#94A3B8]">
        Aguardando produtos
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-[#0B0F17] text-[#F8FAFC]">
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

      <StudioHeader
        hasSources={sources.length > 0}
        hasActive={Boolean(active)}
        busy={busy}
        totalScreens={totalScreens}
        capabilities={capabilities}
        onToggleSidebar={() => setMobileSidebarOpen(true)}
        onExportActive={(fmt) => {
          if (active) void exportOne(active, fmt);
        }}
        onExportZip={(fmt) => void exportZip(fmt)}
      />

      {/* Collapsible sidebar drawer for tablet and mobile */}
      <Sheet open={mobileSidebarOpen} onOpenChange={setMobileSidebarOpen}>
        <SheetContent
          side="left"
          className="w-[310px] border-r border-[#2A3443] bg-[#141A24] p-0 text-[#F8FAFC] overflow-y-auto"
        >
          <SheetHeader className="border-b border-[#2A3443] px-4 py-3 text-left">
            <SheetTitle className="text-sm font-semibold text-[#F8FAFC]">
              Controles do Estúdio
            </SheetTitle>
          </SheetHeader>
          <StudioSidebar {...sidebarProps} />
        </SheetContent>
      </Sheet>

      <div className="grid lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[320px_minmax(0,1fr)]">
        {/* Fixed independent-scrolling sidebar on desktop/notebook */}
        <aside className="hidden border-r border-[#2A3443] bg-[#141A24] lg:block lg:sticky lg:top-16 lg:h-[calc(100vh-4rem)] lg:overflow-y-auto">
          <StudioSidebar {...sidebarProps} />
        </aside>

        {/* Main Studio Workspace */}
        <main className="min-w-0 p-4 sm:p-5 lg:p-6">
          {!active ? (
            <EmptyStudioHero
              busy={busy}
              onSelectImages={() => fileRef.current?.click()}
              onDropFiles={(files) => void addFiles(files)}
            />
          ) : (
            <div className="mx-auto max-w-[1440px] space-y-5">
              {/* Internal Workspace Header */}
              <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#2A3443] bg-[#141A24] px-4 py-3.5 shadow-sm">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-base font-bold text-[#F8FAFC]">{active.name}</h2>
                    {renderProcessingBadge(active)}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
                    <span>
                      {active.offers.length}{" "}
                      {active.offers.length === 1
                        ? "produto identificado"
                        : "produtos identificados"}
                    </span>
                    <span className="text-[#2A3443]">•</span>
                    <span>
                      {activePreviews.length}{" "}
                      {activePreviews.length === 1 ? "tela gerada" : "telas geradas"}
                    </span>
                    <span className="text-[#2A3443]">•</span>
                    <span>
                      {active.img.naturalWidth} × {active.img.naturalHeight}px
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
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
                      "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm",
                      active.mode === "recreate"
                        ? "bg-[#F43F4B] text-white shadow-sm hover:bg-[#E13340]"
                        : "border border-[#F43F4B] bg-[#F43F4B]/10 text-[#F43F4B] hover:bg-[#F43F4B]/20",
                    )}
                  >
                    {active.analysisStatus === "analyzing" ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Analisando com IA…
                      </>
                    ) : active.mode === "recreate" && active.analysis ? (
                      <>
                        <RefreshCw className="h-4 w-4" />
                        Recriar para TV
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" />
                        Recriar para TV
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
                      "inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors",
                      active.mode === "safe"
                        ? "border-[#F8FAFC]/40 bg-[#1B2330] text-[#F8FAFC]"
                        : "border-[#2A3443] bg-[#1B2330] text-[#94A3B8] hover:border-[#3A4659] hover:text-[#F8FAFC]",
                    )}
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    {active.mode === "safe" ? "Modo seguro ativo" : "Modo seguro"}
                  </button>
                </div>
              </section>

              {/* Real status / error alerts */}
              {active.analysisError && (
                <div className="flex items-start gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  <div className="space-y-0.5">
                    <p className="font-semibold text-amber-100">
                      {active.analysisError.code === "MISSING_AI_KEY"
                        ? "Análise automática indisponível no momento"
                        : "Erro na análise automática com IA"}
                    </p>
                    <p className="text-amber-200/90">{active.analysisError.message}</p>
                  </div>
                </div>
              )}

              {segmentationNotice && (
                <div className="flex items-center justify-between gap-2 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
                  <span>{segmentationNotice}</span>
                  <button
                    type="button"
                    onClick={() => setSegmentationNotice(null)}
                    className="font-medium underline hover:text-white"
                  >
                    Fechar
                  </button>
                </div>
              )}

              {/* Studio Panels: Result Preview (prominent) + Source Crop Editor */}
              <div className="grid gap-5 xl:grid-cols-[minmax(320px,0.82fr)_minmax(0,1.18fr)] xl:items-start">
                {/* Painel de origem */}
                <section
                  ref={cropSectionRef}
                  className="order-2 rounded-2xl border border-[#2A3443] bg-[#141A24] p-4 space-y-3 xl:order-1"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="grid h-8 w-8 place-items-center rounded-xl border border-[#2A3443] bg-[#1B2330] text-[#94A3B8]">
                        <Crop className="h-4 w-4" />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-[#F8FAFC]">Arte original</h3>
                        <p className="text-xs text-[#94A3B8]">
                          Arraste para marcar ou corrigir recortes
                        </p>
                      </div>
                    </div>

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
                      className="inline-flex items-center gap-1 rounded-xl border border-[#2A3443] bg-[#1B2330] px-2.5 py-1.5 text-xs text-[#94A3B8] transition-colors hover:border-[#3A4659] hover:text-[#F8FAFC]"
                    >
                      <Trash2 className="h-3 w-3" /> Limpar recortes
                    </button>
                  </div>

                  {active.mode === "safe" && (
                    <p className="rounded-xl border border-[#2A3443] bg-[#1B2330] px-3 py-2 text-xs text-[#94A3B8]">
                      Modo seguro ativo: a arte original inteira será mantida centralizada. Clique
                      em <strong className="text-[#F8FAFC]">Recriar para TV</strong> para usar a
                      grade horizontal.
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

                {/* Painel de resultado (16:9 monitor frame) */}
                <div className="order-1 xl:order-2">
                  <TvPreviewStage
                    previews={activePreviews}
                    activeIndex={activeScreenIndex}
                    grid={settings.grid}
                    busy={busy}
                    onSelectIndex={setActiveScreenIndex}
                    onExportOne={(fmt) => void exportOne(active, fmt)}
                  />
                </div>
              </div>

              {/* Conference & Review Cards */}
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
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
