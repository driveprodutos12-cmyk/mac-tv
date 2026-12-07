import {
  ChevronDown,
  Download,
  FileArchive,
  ImageDown,
  Loader2,
  PanelLeft,
  Tv,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { ServerCapabilities } from "@/lib/mactv/types";
import { cn } from "@/lib/utils";

interface StudioHeaderProps {
  hasSources: boolean;
  hasActive: boolean;
  busy: boolean;
  totalScreens: number;
  capabilities: ServerCapabilities | null;
  onToggleSidebar: () => void;
  onExportActive: (fmt: "jpg" | "png") => void;
  onExportZip: (fmt: "jpg" | "png") => void;
}

export function StudioHeader({
  hasSources,
  hasActive,
  busy,
  totalScreens,
  capabilities,
  onToggleSidebar,
  onExportActive,
  onExportZip,
}: StudioHeaderProps) {
  const canExport = hasSources && !busy;

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[#2A3443] bg-[#141A24]/95 px-4 backdrop-blur-md lg:px-6">
      {/* Left identity */}
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label="Abrir painel lateral"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#2A3443] bg-[#1B2330] text-[#F8FAFC] transition-colors hover:border-[#3A4659] hover:bg-[#232D3D] lg:hidden"
        >
          <PanelLeft className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2.5">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#F43F4B] text-white shadow-sm">
            <Tv className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold tracking-tight text-[#F8FAFC]">Mac TV</h1>
              <span className="hidden rounded-full border border-[#2A3443] bg-[#1B2330] px-2.5 py-0.5 text-[11px] font-medium text-[#94A3B8] sm:inline-flex">
                1920 × 1080 • Full HD
              </span>
            </div>
            <p className="truncate text-xs text-[#94A3B8]">Studio de Ofertas</p>
          </div>
        </div>
      </div>

      {/* Right actions */}
      <div className="flex items-center gap-2">
        {capabilities && (
          <span
            className={cn(
              "hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium xl:inline-flex",
              capabilities.aiConfigured
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                : "border-[#2A3443] bg-[#1B2330] text-[#94A3B8]",
            )}
          >
            <span
              className={cn(
                "h-1.5 w-1.5 rounded-full",
                capabilities.aiConfigured ? "bg-emerald-400" : "bg-amber-400",
              )}
            />
            {capabilities.aiConfigured
              ? `IA ativa: ${capabilities.aiProvider}`
              : "Modo manual • IA não configurada"}
          </span>
        )}

        <button
          type="button"
          disabled={!hasActive || busy}
          onClick={() => onExportActive("png")}
          className="hidden items-center gap-1.5 rounded-xl border border-[#2A3443] bg-[#1B2330] px-3.5 py-2 text-xs font-medium text-[#F8FAFC] transition-colors hover:border-[#3B485C] hover:bg-[#222C3C] disabled:cursor-not-allowed disabled:opacity-40 sm:inline-flex"
        >
          <ImageDown className="h-3.5 w-3.5 text-[#94A3B8]" />
          Exportar PNG
        </button>

        <div className="flex items-center">
          <button
            type="button"
            disabled={!canExport}
            onClick={() => onExportZip("jpg")}
            className="inline-flex items-center gap-2 rounded-l-xl bg-[#F43F4B] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#E13340] disabled:cursor-not-allowed disabled:opacity-40 sm:text-sm"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            <span>Exportar ofertas</span>
            {hasSources && totalScreens > 0 && (
              <span className="hidden rounded-md bg-black/20 px-1.5 py-0.5 text-[10px] font-semibold sm:inline">
                {totalScreens}
              </span>
            )}
          </button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                disabled={!canExport}
                aria-label="Opções de exportação JPG e ZIP"
                className="inline-flex h-9 items-center justify-center rounded-r-xl border-l border-white/20 bg-[#F43F4B] px-2.5 text-white transition-colors hover:bg-[#E13340] disabled:cursor-not-allowed disabled:opacity-40 sm:h-[38px]"
              >
                <ChevronDown className="h-4 w-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="w-56 rounded-xl border-[#2A3443] bg-[#141A24] p-1.5 text-[#F8FAFC] shadow-xl"
            >
              <DropdownMenuItem
                disabled={!hasActive || busy}
                onClick={() => onExportActive("jpg")}
                className="cursor-pointer rounded-lg px-2.5 py-2 text-xs focus:bg-[#1B2330] focus:text-[#F8FAFC]"
              >
                <ImageDown className="mr-2 h-4 w-4 text-[#94A3B8]" />
                Baixar JPG (arte atual)
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={!hasActive || busy}
                onClick={() => onExportActive("png")}
                className="cursor-pointer rounded-lg px-2.5 py-2 text-xs focus:bg-[#1B2330] focus:text-[#F8FAFC]"
              >
                <ImageDown className="mr-2 h-4 w-4 text-[#94A3B8]" />
                Baixar PNG (arte atual)
              </DropdownMenuItem>
              <DropdownMenuSeparator className="bg-[#2A3443]" />
              <DropdownMenuItem
                disabled={!canExport}
                onClick={() => onExportZip("jpg")}
                className="cursor-pointer rounded-lg px-2.5 py-2 text-xs focus:bg-[#1B2330] focus:text-[#F8FAFC]"
              >
                <FileArchive className="mr-2 h-4 w-4 text-[#F43F4B]" />
                Baixar ZIP (JPG • todas as telas)
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={!canExport}
                onClick={() => onExportZip("png")}
                className="cursor-pointer rounded-lg px-2.5 py-2 text-xs focus:bg-[#1B2330] focus:text-[#F8FAFC]"
              >
                <FileArchive className="mr-2 h-4 w-4 text-[#94A3B8]" />
                Baixar ZIP (PNG • todas as telas)
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}
