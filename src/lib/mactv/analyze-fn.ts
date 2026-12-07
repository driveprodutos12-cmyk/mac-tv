import { createServerFn } from "@tanstack/react-start";
import type { AnalyzeRequest, AnalyzeResponse, SegmentResponse } from "./ai.server";
import type { ServerCapabilities } from "./types";

export const getCapabilitiesFn = createServerFn({ method: "GET" }).handler(
  async (): Promise<ServerCapabilities> => {
    const { getCapabilitiesServer } = await import("./ai.server");
    return getCapabilitiesServer();
  },
);

export const analyzeOfferFn = createServerFn({ method: "POST" })
  .validator((raw: unknown): AnalyzeRequest => {
    const d = (raw ?? {}) as Partial<AnalyzeRequest>;
    if (typeof d.imageDataUrl !== "string" || !d.imageDataUrl.startsWith("data:image/")) {
      throw new Error("imageDataUrl inválido");
    }
    const width = Number(d.width);
    const height = Number(d.height);
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
      throw new Error("Dimensões da imagem inválidas");
    }
    const imageHash = typeof d.imageHash === "string" ? d.imageHash : "";
    return { imageDataUrl: d.imageDataUrl, width, height, imageHash };
  })
  .handler(async ({ data }): Promise<AnalyzeResponse> => {
    const { analyzeOfferImageServer } = await import("./ai.server");
    return analyzeOfferImageServer(data);
  });

export const removeBackgroundFn = createServerFn({ method: "POST" })
  .validator((raw: unknown): { imageDataUrl: string } => {
    const d = (raw ?? {}) as { imageDataUrl?: unknown };
    if (typeof d.imageDataUrl !== "string" || !d.imageDataUrl.startsWith("data:image/")) {
      throw new Error("imageDataUrl inválido");
    }
    return { imageDataUrl: d.imageDataUrl };
  })
  .handler(async ({ data }): Promise<SegmentResponse> => {
    const { removeBackgroundServer } = await import("./ai.server");
    return removeBackgroundServer(data.imageDataUrl);
  });
