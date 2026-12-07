import { useState } from "react";
import { ArrowRight, Sparkles, Upload } from "lucide-react";
import { cn } from "@/lib/utils";

interface EmptyStudioHeroProps {
  busy: boolean;
  onSelectImages: () => void;
  onDropFiles: (files: FileList | null) => void;
}

export function EmptyStudioHero({ busy, onSelectImages, onDropFiles }: EmptyStudioHeroProps) {
  const [dragging, setDragging] = useState(false);

  return (
    <div className="flex min-h-[calc(100vh-8rem)] flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-2xl space-y-6">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            onDropFiles(e.dataTransfer.files);
          }}
          className={cn(
            "rounded-2xl border bg-[#141A24] p-6 shadow-2xl transition-all sm:p-10",
            dragging ? "border-[#F43F4B] ring-2 ring-[#F43F4B]/30" : "border-[#2A3443]",
          )}
        >
          <div
            className={cn(
              "flex flex-col items-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors",
              dragging ? "border-[#F43F4B] bg-[#F43F4B]/8" : "border-[#2A3443] bg-[#0B0F17]/55",
            )}
          >
            <div className="mb-5 grid h-16 w-16 place-items-center rounded-2xl border border-[#F43F4B]/30 bg-[#F43F4B]/12 text-[#F43F4B] shadow-inner">
              <Upload className="h-7 w-7" />
            </div>

            <h2 className="text-xl font-bold tracking-tight text-[#F8FAFC] sm:text-2xl">
              Transforme suas ofertas em imagens para TV
            </h2>
            <p className="mt-2 max-w-md text-sm text-[#94A3B8]">
              Envie suas artes e prepare versões horizontais em Full HD.
            </p>

            <div className="mt-6 flex flex-col items-center gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={onSelectImages}
                className="inline-flex items-center gap-2 rounded-xl bg-[#F43F4B] px-6 py-3 text-sm font-semibold text-white shadow-md transition-all hover:bg-[#E13340] active:scale-[0.99] disabled:opacity-50"
              >
                <Sparkles className="h-4 w-4" />
                {busy ? "Processando imagens…" : "Selecionar imagens"}
              </button>
              <span className="text-xs text-[#94A3B8]">ou arraste e solte os arquivos aqui</span>
            </div>

            <div className="mt-6 flex items-center gap-2">
              {["JPG", "PNG", "WebP"].map((fmt) => (
                <span
                  key={fmt}
                  className="rounded-lg border border-[#2A3443] bg-[#1B2330] px-2.5 py-1 text-[11px] font-medium text-[#94A3B8]"
                >
                  {fmt}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* 3 discrete workflow steps */}
        <div className="grid gap-3 sm:grid-cols-[1fr_auto_1fr_auto_1fr] sm:items-center">
          <div className="rounded-xl border border-[#2A3443] bg-[#141A24] px-4 py-3 text-center sm:text-left">
            <span className="text-[11px] font-bold tracking-wider text-[#F43F4B]">01</span>
            <p className="text-xs font-medium text-[#F8FAFC]">Envie suas artes</p>
          </div>
          <ArrowRight className="mx-auto hidden h-4 w-4 text-[#2A3443] sm:block" />
          <div className="rounded-xl border border-[#2A3443] bg-[#141A24] px-4 py-3 text-center sm:text-left">
            <span className="text-[11px] font-bold tracking-wider text-[#F43F4B]">02</span>
            <p className="text-xs font-medium text-[#F8FAFC]">Organize as ofertas</p>
          </div>
          <ArrowRight className="mx-auto hidden h-4 w-4 text-[#2A3443] sm:block" />
          <div className="rounded-xl border border-[#2A3443] bg-[#141A24] px-4 py-3 text-center sm:text-left">
            <span className="text-[11px] font-bold tracking-wider text-[#F43F4B]">03</span>
            <p className="text-xs font-medium text-[#F8FAFC]">Exporte para TV</p>
          </div>
        </div>
      </div>
    </div>
  );
}
