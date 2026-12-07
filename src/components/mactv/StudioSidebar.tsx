import { useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  ImagePlus,
  LayoutGrid,
  Loader2,
  Palette,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { BACKGROUNDS } from "@/lib/mactv/backgrounds";
import { loadImage } from "@/lib/mactv/image-utils";
import type { Settings, Source } from "@/lib/mactv/types";
import { cn } from "@/lib/utils";

interface StudioSidebarProps {
  sources: Source[];
  activeId: string | null;
  settings: Settings;
  busy: boolean;
  onAddFiles: (files: FileList | null) => void;
  onSelectSource: (id: string) => void;
  onRemoveSource: (id: string) => void;
  onUpdateSettings: (updater: (prev: Settings) => Settings) => void;
  onTriggerFilePicker: () => void;
}

export function StudioSidebar({
  sources,
  activeId,
  settings,
  busy,
  onAddFiles,
  onSelectSource,
  onRemoveSource,
  onUpdateSettings,
  onTriggerFilePicker,
}: StudioSidebarProps) {
  const bgRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const renderStatus = (s: Source) => {
    if (s.mode === "safe") {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] text-[#94A3B8]">
          <ShieldCheck className="h-3 w-3" /> Modo seguro
        </span>
      );
    }
    if (s.analysisStatus === "analyzing") {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] text-[#F43F4B]">
          <Loader2 className="h-3 w-3 animate-spin" /> Analisando…
        </span>
      );
    }
    if (s.analysisStatus === "error" && s.offers.length === 0) {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] text-amber-300">
          <AlertTriangle className="h-3 w-3" /> Conferência manual
        </span>
      );
    }
    const reviewCount = s.offers.filter((o) => o.needsReview).length;
    return (
      <span className="inline-flex items-center gap-1 text-[11px] text-[#94A3B8]">
        <Sparkles className="h-3 w-3 text-[#F43F4B]" />
        {s.offers.length} {s.offers.length === 1 ? "oferta" : "ofertas"}
        {reviewCount > 0 ? ` • ${reviewCount} rev.` : ""}
      </span>
    );
  };

  return (
    <div className="flex flex-col gap-4 p-4">
      {/* 1. Minhas artes */}
      <section className="rounded-2xl border border-[#2A3443] bg-[#1B2330] p-3.5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#F8FAFC]">
            <Upload className="h-3.5 w-3.5 text-[#F43F4B]" />
            Minhas artes
          </h2>
          {sources.length > 0 && (
            <span className="rounded-full bg-[#141A24] px-2 py-0.5 text-[11px] font-medium text-[#94A3B8]">
              {sources.length}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onTriggerFilePicker}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            onAddFiles(e.dataTransfer.files);
          }}
          className={cn(
            "flex w-full items-center justify-center gap-2 rounded-xl border border-dashed px-3 py-3 text-xs font-medium transition-all",
            dragging
              ? "border-[#F43F4B] bg-[#F43F4B]/10 text-[#F8FAFC]"
              : "border-[#2A3443] bg-[#141A24]/70 text-[#94A3B8] hover:border-[#F43F4B]/60 hover:text-[#F8FAFC]",
          )}
        >
          {busy ? (
            <Loader2 className="h-4 w-4 animate-spin text-[#F43F4B]" />
          ) : (
            <Upload className="h-4 w-4 text-[#F43F4B]" />
          )}
          <span>{busy ? "Processando…" : "Enviar imagens (JPG, PNG, WebP)"}</span>
        </button>

        {sources.length > 0 && (
          <ul className="max-h-56 space-y-1.5 overflow-y-auto pr-0.5">
            {sources.map((s) => {
              const isSelected = activeId === s.id;
              return (
                <li key={s.id}>
                  <div
                    className={cn(
                      "group grid grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-2.5 rounded-xl border p-1.5 transition-all",
                      isSelected
                        ? "border-[#F43F4B] bg-[#F43F4B]/10 shadow-sm"
                        : "border-transparent bg-[#141A24]/60 hover:border-[#2A3443] hover:bg-[#141A24]",
                    )}
                  >
                    <img
                      src={s.url}
                      alt={s.name}
                      className="h-11 w-11 rounded-lg border border-[#2A3443] object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => onSelectSource(s.id)}
                      className="min-w-0 text-left"
                    >
                      <div className="truncate text-xs font-semibold text-[#F8FAFC]">{s.name}</div>
                      <div className="mt-0.5">{renderStatus(s)}</div>
                    </button>
                    <button
                      type="button"
                      aria-label={`Remover ${s.name}`}
                      onClick={() => onRemoveSource(s.id)}
                      className="rounded-lg p-1.5 text-[#94A3B8] opacity-75 transition-colors hover:bg-[#F43F4B]/15 hover:text-[#F43F4B] group-hover:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* 2. Personalização */}
      <section className="rounded-2xl border border-[#2A3443] bg-[#1B2330] p-3.5 space-y-3.5">
        <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#F8FAFC]">
          <Palette className="h-3.5 w-3.5 text-[#F43F4B]" />
          Personalização
        </h2>

        <div className="space-y-2">
          <span className="text-xs text-[#94A3B8]">Fundo da TV</span>
          <div className="grid grid-cols-5 gap-2">
            {BACKGROUNDS.map((b) => {
              const selected = !settings.customBg && settings.backgroundId === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  title={b.name}
                  aria-label={b.name}
                  onClick={() =>
                    onUpdateSettings((s) => ({ ...s, backgroundId: b.id, customBg: null }))
                  }
                  className={cn(
                    "relative aspect-video rounded-lg border-2 transition-transform hover:scale-105",
                    selected
                      ? "border-[#F8FAFC] ring-2 ring-[#F43F4B]/70"
                      : "border-[#2A3443] opacity-85 hover:opacity-100",
                  )}
                  style={{ background: b.swatch }}
                >
                  {selected && (
                    <span className="absolute inset-0 grid place-items-center bg-black/25">
                      <Check className="h-3 w-3 text-white" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => bgRef.current?.click()}
              className={cn(
                "inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors",
                settings.customBg
                  ? "border-[#F43F4B] bg-[#F43F4B]/10 text-[#F8FAFC]"
                  : "border-[#2A3443] bg-[#141A24] text-[#94A3B8] hover:border-[#3A4659] hover:text-[#F8FAFC]",
              )}
            >
              <ImagePlus className="h-3.5 w-3.5" />
              {settings.customBg ? "Fundo próprio ativo" : "Enviar fundo próprio"}
            </button>
            {settings.customBg && (
              <button
                type="button"
                title="Voltar ao fundo padrão"
                aria-label="Voltar ao fundo padrão"
                onClick={() => onUpdateSettings((s) => ({ ...s, customBg: null }))}
                className="rounded-xl border border-[#2A3443] bg-[#141A24] px-2.5 text-[#94A3B8] hover:text-[#F8FAFC]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <input
            ref={bgRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              const img = await loadImage(URL.createObjectURL(f));
              onUpdateSettings((s) => ({ ...s, customBg: img }));
              e.target.value = "";
            }}
          />
        </div>

        <div className="border-t border-[#2A3443] pt-3 space-y-2.5">
          <label className="block space-y-1">
            <span className="text-xs text-[#94A3B8]">Identificação do supermercado</span>
            <input
              value={settings.storeName}
              placeholder="Nome padrão se não houver logo"
              onChange={(e) => onUpdateSettings((s) => ({ ...s, storeName: e.target.value }))}
              className="w-full rounded-xl border border-[#2A3443] bg-[#141A24] px-3 py-2 text-xs text-[#F8FAFC] placeholder:text-[#94A3B8]/60 focus:border-[#F43F4B] focus:outline-none"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[#94A3B8]">Validade das ofertas</span>
            <input
              value={settings.validityText}
              placeholder="Ofertas válidas até…"
              onChange={(e) => onUpdateSettings((s) => ({ ...s, validityText: e.target.value }))}
              className="w-full rounded-xl border border-[#2A3443] bg-[#141A24] px-3 py-2 text-xs text-[#F8FAFC] placeholder:text-[#94A3B8]/60 focus:border-[#F43F4B] focus:outline-none"
            />
          </label>
        </div>
      </section>

      {/* 3. Distribuição */}
      <section className="rounded-2xl border border-[#2A3443] bg-[#1B2330] p-3.5 space-y-3">
        <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#F8FAFC]">
          <LayoutGrid className="h-3.5 w-3.5 text-[#F43F4B]" />
          Distribuição
        </h2>

        <div className="grid grid-cols-2 gap-2.5">
          {([4, 6] as const).map((g) => {
            const active = settings.grid === g;
            return (
              <button
                key={g}
                type="button"
                aria-pressed={active}
                onClick={() => onUpdateSettings((s) => ({ ...s, grid: g }))}
                className={cn(
                  "flex flex-col items-center gap-2 rounded-xl border p-3 text-center transition-all",
                  active
                    ? "border-[#F43F4B] bg-[#F43F4B]/12 text-[#F8FAFC] shadow-sm"
                    : "border-[#2A3443] bg-[#141A24]/70 text-[#94A3B8] hover:border-[#3A4659] hover:text-[#F8FAFC]",
                )}
              >
                <div
                  className={cn("grid gap-1", g === 4 ? "grid-cols-2 w-10" : "grid-cols-3 w-12")}
                >
                  {Array.from({ length: g }).map((_, i) => (
                    <span
                      key={i}
                      className={cn(
                        "h-2.5 rounded-[3px]",
                        active ? "bg-[#F43F4B]" : "bg-[#2A3443]",
                      )}
                    />
                  ))}
                </div>
                <span className="text-xs font-semibold">{g} produtos</span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
