import { Download, Monitor, Tv } from "lucide-react";
import { cn } from "@/lib/utils";

interface TvPreviewStageProps {
  previews: string[];
  activeIndex: number;
  grid: 4 | 6;
  busy: boolean;
  onSelectIndex: (index: number) => void;
  onExportOne: (fmt: "jpg" | "png") => void;
}

export function TvPreviewStage({
  previews,
  activeIndex,
  grid,
  busy,
  onSelectIndex,
  onExportOne,
}: TvPreviewStageProps) {
  const safeIndex = Math.max(0, Math.min(activeIndex, Math.max(0, previews.length - 1)));
  const currentUrl = previews[safeIndex];

  return (
    <section className="flex flex-col rounded-2xl border border-[#2A3443] bg-[#141A24] p-4 shadow-xl space-y-3.5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="grid h-8 w-8 place-items-center rounded-xl border border-[#2A3443] bg-[#1B2330] text-[#F43F4B]">
            <Monitor className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[#F8FAFC]">Prévia para TV (16:9)</h3>
            <p className="text-xs text-[#94A3B8]">
              {previews.length > 0
                ? `Tela ${safeIndex + 1} de ${previews.length} • Grade ${grid} produtos • 1920 × 1080`
                : "Renderizando composição horizontal…"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!previews.length || busy}
            onClick={() => onExportOne("jpg")}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#F43F4B] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#E13340] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            JPG
          </button>
          <button
            type="button"
            disabled={!previews.length || busy}
            onClick={() => onExportOne("png")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#2A3443] bg-[#1B2330] px-3 py-1.5 text-xs font-medium text-[#F8FAFC] transition-colors hover:border-[#3B485C] hover:bg-[#222C3C] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5 text-[#94A3B8]" />
            PNG
          </button>
        </div>
      </div>

      {/* Monitor stage */}
      <div className="rounded-2xl border border-[#2A3443] bg-[#0B0F17] p-3 sm:p-4">
        <div className="relative mx-auto aspect-video w-full overflow-hidden rounded-xl border border-[#2A3443] bg-[#141A24] shadow-2xl">
          {currentUrl ? (
            <img
              src={currentUrl}
              alt={`Tela ${safeIndex + 1}`}
              className="h-full w-full object-contain"
            />
          ) : (
            <div className="grid h-full w-full place-items-center text-xs text-[#94A3B8]">
              <div className="flex items-center gap-2">
                <Tv className="h-4 w-4 text-[#F43F4B]" />
                <span>Gerando prévia Full HD…</span>
              </div>
            </div>
          )}
        </div>
        {/* Subtle monitor stand indicator */}
        <div className="mx-auto mt-2.5 flex w-24 flex-col items-center gap-1 opacity-60">
          <div className="h-1 w-8 rounded-full bg-[#2A3443]" />
          <div className="h-1 w-20 rounded-full bg-[#1B2330]" />
        </div>
      </div>

      {/* Multi-screen numbered thumbnails */}
      {previews.length > 1 && (
        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Telas geradas ({previews.length})</span>
            <span>Clique para alternar</span>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
            {previews.map((url, idx) => {
              const selected = idx === safeIndex;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onSelectIndex(idx)}
                  className={cn(
                    "group overflow-hidden rounded-xl border bg-[#1B2330] text-left transition-all",
                    selected
                      ? "border-[#F43F4B] ring-2 ring-[#F43F4B]/40"
                      : "border-[#2A3443] opacity-80 hover:border-[#3A4659] hover:opacity-100",
                  )}
                >
                  <div className="relative aspect-video w-full bg-[#0B0F17]">
                    <img src={url} alt={`Tela ${idx + 1}`} className="h-full w-full object-cover" />
                    <span
                      className={cn(
                        "absolute top-1.5 left-1.5 rounded-md px-1.5 py-0.5 text-[10px] font-bold",
                        selected ? "bg-[#F43F4B] text-white" : "bg-[#0B0F17]/85 text-[#F8FAFC]",
                      )}
                    >
                      #{idx + 1}
                    </span>
                  </div>
                  <div className="px-2.5 py-1.5 text-[11px] font-medium text-[#F8FAFC]">
                    Tela {idx + 1}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
