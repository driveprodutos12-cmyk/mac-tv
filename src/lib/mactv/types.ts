export type BoxKind = "product" | "logo" | "campaign" | "validity";

export interface PixelBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Box extends PixelBox {
  id: string;
  kind: BoxKind;
}

export type SegmentationStatus = "original" | "segmented" | "custom";

export interface AnalyzedProduct {
  id: string;
  description: string;
  brand: string;
  weightOrMeasure: string;
  price: string;
  unit: string;
  imageBox: PixelBox;
  confidence: number;
  needsReview: boolean;
  reviewReason?: string;
  segmentationStatus: SegmentationStatus;
  imageScale: number; // 0.7 to 1.25 zoom inside contain slot
}

export interface OfferItem extends AnalyzedProduct {
  customImageUrl?: string;
  customImg?: HTMLImageElement;
}

export interface AiAnalysisResult {
  provider: string;
  analyzedAt: string;
  imageHash: string;
  storeName: string;
  campaignTitle: string;
  campaignBadgeText: string;
  logoBox: PixelBox | null;
  logoConfidence: number;
  campaignBox: PixelBox | null;
  campaignConfidence: number;
  validityText: string;
  validityBox: PixelBox | null;
  validityConfidence: number;
  legalNotes: string;
  storeContact: string;
  products: AnalyzedProduct[];
  overallConfidence: number;
  warnings: string[];
}

export type AnalysisStatus = "idle" | "analyzing" | "done" | "error";

export interface AnalysisError {
  code: string;
  message: string;
}

export interface Source {
  id: string;
  name: string;
  url: string;
  dataUrl: string;
  imageHash: string;
  img: HTMLImageElement;
  mode: "recreate" | "safe";
  analysisStatus: AnalysisStatus;
  analysisError: AnalysisError | null;
  analysis: AiAnalysisResult | null;
  // Editable extracted elements (initialized from analysis, cached across layout/bg/text edits)
  storeName: string;
  campaignTitle: string;
  campaignBadgeText: string;
  logoBox: PixelBox | null;
  customLogoUrl?: string;
  customLogoImg?: HTMLImageElement;
  campaignBox: PixelBox | null;
  validityBox: PixelBox | null;
  validityText: string;
  legalNotes: string;
  storeContact: string;
  offers: OfferItem[];
}

export interface Settings {
  backgroundId: string;
  customBg: HTMLImageElement | null;
  grid: 4 | 6;
  storeName: string;
  validityText: string;
}

export interface ServerCapabilities {
  aiConfigured: boolean;
  aiProvider: string | null;
  segmentationConfigured: boolean;
  segmentationProvider: string | null;
}

export const OUT_W = 1920;
export const OUT_H = 1080;
export const SAFE_MARGIN = 40;
