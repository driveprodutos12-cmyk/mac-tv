import "@tanstack/react-start/server-only";
import { normalizeToPixelBox } from "./layout";
import type { AiAnalysisResult, AnalyzedProduct, PixelBox, ServerCapabilities } from "./types";

export interface AnalyzeRequest {
  imageDataUrl: string;
  width: number;
  height: number;
  imageHash: string;
}

export type AnalyzeResponse =
  { ok: true; analysis: AiAnalysisResult } | { ok: false; errorCode: string; message: string };

export type SegmentResponse =
  | { ok: true; imageDataUrl: string; provider: string }
  | { ok: false; errorCode: string; message: string };

interface RawNormBox {
  x?: unknown;
  y?: unknown;
  w?: unknown;
  h?: unknown;
}

interface RawProduct {
  description?: unknown;
  brand?: unknown;
  weightOrMeasure?: unknown;
  price?: unknown;
  unit?: unknown;
  imageBox?: unknown;
  confidence?: unknown;
  needsReview?: unknown;
  reviewReason?: unknown;
}

interface RawAnalysisJson {
  storeName?: unknown;
  campaignTitle?: unknown;
  campaignBadgeText?: unknown;
  logoBox?: unknown;
  logoConfidence?: unknown;
  campaignBox?: unknown;
  campaignConfidence?: unknown;
  validityText?: unknown;
  validityBox?: unknown;
  validityConfidence?: unknown;
  legalNotes?: unknown;
  storeContact?: unknown;
  products?: unknown;
  overallConfidence?: unknown;
  warnings?: unknown;
}

function getEnv(name: string): string | undefined {
  if (typeof process === "undefined" || !process.env) return undefined;
  const val = process.env[name];
  return typeof val === "string" && val.trim().length > 0 ? val.trim() : undefined;
}

export function getCapabilitiesServer(): ServerCapabilities {
  const lovableKey = getEnv("LOVABLE_API_KEY");
  const geminiKey = getEnv("GEMINI_API_KEY");
  const openAiKey = getEnv("OPENAI_API_KEY");
  const removeBgKey = getEnv("REMOVEBG_API_KEY");

  const aiProvider = lovableKey
    ? "lovable-ai (google/gemini-2.5-flash)"
    : geminiKey
      ? "google-gemini (gemini-2.5-flash)"
      : openAiKey
        ? "openai (gpt-4o)"
        : null;

  return {
    aiConfigured: Boolean(aiProvider),
    aiProvider,
    segmentationConfigured: Boolean(removeBgKey),
    segmentationProvider: removeBgKey ? "remove.bg" : null,
  };
}

const SYSTEM_PROMPT = `Você é um especialista em extração estruturada de encartes promocionais de supermercados brasileiros (Varejo / Hortifruti / Açougue / Mercearia).

Sua tarefa é analisar visualmente a imagem enviada e retornar APENAS um JSON válido com as coordenadas e textos exatos de cada elemento para reconstrução em TV horizontal 1920x1080.

REGRAS CRÍTICAS DE FIDELIDADE (NUNCA VIOLE):
1. NUNCA invente, arredonde ou modifique preços. Copie exatamente como impresso (ex: "8,99", "12,49").
2. NUNCA troque unidades de venda (KG, CADA, UND, UNID, PCT, BDJ, CX, L, ML, G). Copie exatamente a unidade associada a cada oferta.
3. NUNCA invente nomes de produtos, marcas ou gramaturas.
4. Para cada produto, o campo "imageBox" deve enquadrar APENAS a foto/embalagem daquele produto individual, excluindo etiqueta de preço, texto de descrição, bordas decorativas e partes de produtos vizinhos.
5. Para "logoBox", enquadre a logomarca INTEIRA do supermercado, sem cortar letras ou símbolos.
6. Para "campaignBox", enquadre o selo ou título gráfico da campanha (ex: "Hortifruti Natal Verde"), sem incluir os produtos abaixo.
7. Para "validityBox", enquadre a faixa/área de validade e ressalvas no rodapé quando presente.
8. Todas as coordenadas (x, y, w, h) devem usar escala NORMALIZADA de 0 a 1000 relativa à largura (x, w) e altura (y, h) da imagem original, onde (0,0) é o canto superior esquerdo e (1000,1000) é o canto inferior direito.
9. Ordene os produtos na ordem de leitura (cima para baixo, esquerda para direita).
10. Se qualquer texto, preço, unidade ou recorte estiver ambíguo, cortado ou com baixa legibilidade, defina "confidence" abaixo de 0.8 e "needsReview": true explicando em "reviewReason".`;

const USER_PROMPT = `Analise esta arte promocional e devolva exclusivamente um objeto JSON no seguinte formato:
{
  "storeName": "string (nome do supermercado)",
  "campaignTitle": "string (nome ou título da campanha)",
  "campaignBadgeText": "string (subtítulo ou selo secundário da campanha, se houver)",
  "logoBox": { "x": 0, "y": 0, "w": 0, "h": 0 } | null,
  "logoConfidence": 0.0,
  "campaignBox": { "x": 0, "y": 0, "w": 0, "h": 0 } | null,
  "campaignConfidence": 0.0,
  "validityText": "string (datas de validade exatas)",
  "validityBox": { "x": 0, "y": 0, "w": 0, "h": 0 } | null,
  "validityConfidence": 0.0,
  "legalNotes": "string (ressalvas obrigatórias como 'Imagens meramente ilustrativas', limite por cliente etc.)",
  "storeContact": "string (endereço, loja, telefone, WhatsApp, Instagram, quando presentes)",
  "overallConfidence": 0.0,
  "warnings": ["string"],
  "products": [
    {
      "description": "string (nome/descrição do produto)",
      "brand": "string (marca se houver, senão '')",
      "weightOrMeasure": "string (gramatura/volume se houver, senão '')",
      "price": "string (preço exato sem R$, ex: '8,99')",
      "unit": "string (unidade exata: 'KG', 'CADA', 'UND', 'PCT', etc.)",
      "imageBox": { "x": 0, "y": 0, "w": 0, "h": 0 },
      "confidence": 0.0,
      "needsReview": false,
      "reviewReason": ""
    }
  ]
}`;

function parseNormBox(raw: unknown, imgW: number, imgH: number): PixelBox | null {
  if (!raw || typeof raw !== "object") return null;
  const b = raw as RawNormBox;
  const x = Number(b.x);
  const y = Number(b.y);
  const w = Number(b.w);
  const h = Number(b.h);
  if (![x, y, w, h].every(Number.isFinite) || w <= 0 || h <= 0) return null;
  return normalizeToPixelBox({ x, y, w, h }, imgW, imgH);
}

function asStr(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

function asConf(v: unknown, fallback = 0.7): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(1, n));
}

function stripJsonFences(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return match?.[1] ? match[1].trim() : trimmed;
}

function buildAnalysisResult(
  parsed: RawAnalysisJson,
  provider: string,
  req: AnalyzeRequest,
): AiAnalysisResult {
  const rawProducts = Array.isArray(parsed.products) ? parsed.products : [];
  const products: AnalyzedProduct[] = rawProducts.map((item, idx) => {
    const p = (item ?? {}) as RawProduct;
    const description = asStr(p.description);
    const brand = asStr(p.brand);
    const weightOrMeasure = asStr(p.weightOrMeasure);
    const price = asStr(p.price)
      .replace(/^R\$\s*/i, "")
      .trim();
    const unit = asStr(p.unit).toUpperCase();
    const confidence = asConf(p.confidence, 0.75);
    const imageBox =
      parseNormBox(p.imageBox, req.width, req.height) ??
      normalizeToPixelBox({ x: 100, y: 150 + idx * 80, w: 220, h: 160 }, req.width, req.height);

    const missingFields: string[] = [];
    if (!description) missingFields.push("descrição");
    if (!price) missingFields.push("preço");
    if (!unit) missingFields.push("unidade");
    if (!parseNormBox(p.imageBox, req.width, req.height)) missingFields.push("recorte da foto");

    const needsReview = Boolean(p.needsReview) || confidence < 0.8 || missingFields.length > 0;
    const explicitReason = asStr(p.reviewReason);
    const reviewReason =
      explicitReason ||
      (missingFields.length > 0
        ? `Campos pendentes: ${missingFields.join(", ")}.`
        : confidence < 0.8
          ? `Confiança de leitura baixa (${Math.round(confidence * 100)}%).`
          : undefined);

    const offer: AnalyzedProduct = {
      id: `offer-${idx + 1}-${crypto.randomUUID().slice(0, 6)}`,
      description: description || `Produto ${idx + 1}`,
      brand,
      weightOrMeasure,
      price,
      unit,
      imageBox,
      confidence,
      needsReview,
      segmentationStatus: "original",
      imageScale: 1,
    };
    if (reviewReason) {
      offer.reviewReason = reviewReason;
    }
    return offer;
  });

  const warnings = Array.isArray(parsed.warnings)
    ? parsed.warnings.map((w) => asStr(w)).filter(Boolean)
    : [];

  return {
    provider,
    analyzedAt: new Date().toISOString(),
    imageHash: req.imageHash,
    storeName: asStr(parsed.storeName),
    campaignTitle: asStr(parsed.campaignTitle),
    campaignBadgeText: asStr(parsed.campaignBadgeText),
    logoBox: parseNormBox(parsed.logoBox, req.width, req.height),
    logoConfidence: asConf(parsed.logoConfidence, 0.8),
    campaignBox: parseNormBox(parsed.campaignBox, req.width, req.height),
    campaignConfidence: asConf(parsed.campaignConfidence, 0.8),
    validityText: asStr(parsed.validityText),
    validityBox: parseNormBox(parsed.validityBox, req.width, req.height),
    validityConfidence: asConf(parsed.validityConfidence, 0.8),
    legalNotes: asStr(parsed.legalNotes),
    storeContact: asStr(parsed.storeContact),
    products,
    overallConfidence: asConf(parsed.overallConfidence, 0.8),
    warnings,
  };
}

async function callOpenAiCompatibleVision(
  endpoint: string,
  apiKey: string,
  model: string,
  imageDataUrl: string,
): Promise<string> {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        {
          role: "user",
          content: [
            { type: "text", text: USER_PROMPT },
            { type: "image_url", image_url: { url: imageDataUrl } },
          ],
        },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`HTTP ${res.status}: ${errText.slice(0, 300)}`);
  }

  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string | Array<{ text?: string }> } }>;
  };
  const content = json.choices?.[0]?.message?.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content.map((c) => c.text ?? "").join("");
  }
  throw new Error("Resposta vazia do modelo de visão.");
}

async function callGeminiDirectVision(apiKey: string, imageDataUrl: string): Promise<string> {
  const match = imageDataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
  if (!match?.[1] || !match[2]) {
    throw new Error("Formato de imagem inválido para análise.");
  }
  const mimeType = match[1];
  const base64Data = match[2];

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: [
        {
          role: "user",
          parts: [{ text: USER_PROMPT }, { inlineData: { mimeType, data: base64Data } }],
        },
      ],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: "application/json",
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Gemini HTTP ${res.status}: ${errText.slice(0, 300)}`);
  }

  const json = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error("Resposta vazia da API Gemini.");
  return text;
}

export async function analyzeOfferImageServer(req: AnalyzeRequest): Promise<AnalyzeResponse> {
  const lovableKey = getEnv("LOVABLE_API_KEY");
  const geminiKey = getEnv("GEMINI_API_KEY");
  const openAiKey = getEnv("OPENAI_API_KEY");

  if (!lovableKey && !geminiKey && !openAiKey) {
    return {
      ok: false,
      errorCode: "MISSING_AI_KEY",
      message:
        "Nenhuma chave de IA configurada no servidor (LOVABLE_API_KEY). Configure LOVABLE_API_KEY no ambiente para ativar a leitura automática ou utilize o editor manual de recortes e cards abaixo.",
    };
  }

  try {
    let rawText = "";
    let provider = "";

    if (lovableKey) {
      provider = "lovable-ai:google/gemini-2.5-flash";
      rawText = await callOpenAiCompatibleVision(
        "https://ai.gateway.lovable.dev/v1/chat/completions",
        lovableKey,
        "google/gemini-2.5-flash",
        req.imageDataUrl,
      );
    } else if (geminiKey) {
      provider = "gemini:gemini-2.5-flash";
      rawText = await callGeminiDirectVision(geminiKey, req.imageDataUrl);
    } else if (openAiKey) {
      provider = "openai:gpt-4o";
      rawText = await callOpenAiCompatibleVision(
        "https://api.openai.com/v1/chat/completions",
        openAiKey,
        "gpt-4o",
        req.imageDataUrl,
      );
    }

    const parsed = JSON.parse(stripJsonFences(rawText)) as RawAnalysisJson;
    const analysis = buildAnalysisResult(parsed, provider, req);
    return { ok: true, analysis };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erro desconhecido na análise visual.";
    return {
      ok: false,
      errorCode: "AI_ANALYSIS_FAILED",
      message: `Falha na análise multimodal com IA: ${msg}`,
    };
  }
}

export async function removeBackgroundServer(imageDataUrl: string): Promise<SegmentResponse> {
  const removeBgKey = getEnv("REMOVEBG_API_KEY");
  if (!removeBgKey) {
    return {
      ok: false,
      errorCode: "SEGMENTATION_NOT_CONFIGURED",
      message:
        "Serviço de segmentação (REMOVEBG_API_KEY) não conectado no servidor. O recorte original foi preservado; você pode substituir a imagem do produto manualmente por um PNG transparente.",
    };
  }

  try {
    const match = imageDataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
    if (!match?.[1] || !match[2]) {
      return {
        ok: false,
        errorCode: "INVALID_IMAGE",
        message: "Imagem inválida para segmentação.",
      };
    }
    const bytes = Uint8Array.from(atob(match[2]), (c) => c.charCodeAt(0));
    const form = new FormData();
    form.append("image_file", new Blob([bytes], { type: match[1] }), "crop.png");
    form.append("size", "auto");
    form.append("format", "png");

    const res = await fetch("https://api.remove.bg/v1.0/removebg", {
      method: "POST",
      headers: { "X-Api-Key": removeBgKey },
      body: form,
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      return {
        ok: false,
        errorCode: "SEGMENTATION_FAILED",
        message: `Erro no serviço de remoção de fundo (HTTP ${res.status}): ${errText.slice(0, 200)}`,
      };
    }

    const outBuf = new Uint8Array(await res.arrayBuffer());
    let bin = "";
    for (let i = 0; i < outBuf.length; i++) {
      bin += String.fromCharCode(outBuf[i] ?? 0);
    }
    const outUrl = `data:image/png;base64,${btoa(bin)}`;
    return { ok: true, imageDataUrl: outUrl, provider: "remove.bg" };
  } catch (err) {
    return {
      ok: false,
      errorCode: "SEGMENTATION_FAILED",
      message: err instanceof Error ? err.message : "Erro ao remover fundo.",
    };
  }
}
