// Pre-registered TV backgrounds, drawn procedurally at 1920x1080 (no AI generation).
export interface Background { id: string; name: string; draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void; swatch: string }

function radial(c1: string, c2: string, accent: string) {
  return (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    const g = ctx.createRadialGradient(w * 0.7, h * 0.4, 50, w * 0.6, h * 0.5, w * 0.9);
    g.addColorStop(0, c1); g.addColorStop(1, c2);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = accent; ctx.globalAlpha = 0.18;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(640, 0); ctx.lineTo(520, h); ctx.lineTo(0, h); ctx.fill();
    ctx.globalAlpha = 1;
  };
}
export const BACKGROUNDS: Background[] = [
  { id: "vermelho", name: "Vermelho Oferta", swatch: "#c8102e", draw: radial("#e8263f", "#7a0617", "#ffd400") },
  { id: "azul", name: "Azul Noite", swatch: "#0b3d91", draw: radial("#1d5fd1", "#071a44", "#ffffff") },
  { id: "verde", name: "Verde Fresco", swatch: "#138a3d", draw: radial("#22b357", "#06401b", "#fff27a") },
  { id: "amarelo", name: "Amarelo Promo", swatch: "#ffc400", draw: radial("#ffd84d", "#e08a00", "#c8102e") },
  { id: "grafite", name: "Grafite", swatch: "#222", draw: radial("#3a3a3f", "#0d0d10", "#ff6a00") },
];
