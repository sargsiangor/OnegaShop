import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';

export interface GeminiFunctionDeclaration {
  name: string;
  description: string;
  parameters?: Record<string, any>;
}

export interface GeminiPart {
  text?: string;
  thought?: boolean;
  thoughtSignature?: string;
  functionCall?: {
    name: string;
    args?: Record<string, any>;
  };
  functionResponse?: {
    name: string;
    response: Record<string, any>;
  };
}

export interface GeminiContent {
  role: 'user' | 'model';
  parts: GeminiPart[];
}

export interface GeminiToolResponse {
  text: string;
  functionCalls: Array<{ name: string; args: Record<string, any> }>;
  rawParts: GeminiPart[];
  finishReason?: string;
}

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const REQUEST_TIMEOUT_MS = 28_000;

@Injectable()
export class GeminiClient {
  private readonly logger = new Logger(GeminiClient.name);

  getApiKey(): string {
    return (process.env.GEMINI_API_KEY || '').trim();
  }

  getModel(): string {
    return (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim() || 'gemini-2.5-flash';
  }

  isConfigured(): boolean {
    return this.getApiKey().length >= 10;
  }

  private async postGenerateContent(
    model: string,
    body: Record<string, any>,
  ): Promise<any> {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      throw new ServiceUnavailableException(
        'Annie AI is not configured yet (missing GEMINI_API_KEY).',
      );
    }

    const url = `${GEMINI_API_BASE}/${encodeURIComponent(model)}:generateContent`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const errMsg =
          data?.error?.message || `Gemini API error (${res.status})`;
        this.logger.error(`Gemini API request failed (${res.status}): ${errMsg}`);
        throw new ServiceUnavailableException(
          'Annie is temporarily unable to reach the AI service. Please try again shortly.',
        );
      }

      return data;
    } catch (err: any) {
      if (err instanceof ServiceUnavailableException) {
        throw err;
      }
      if (err?.name === 'AbortError') {
        this.logger.error('Gemini API request timed out');
        throw new ServiceUnavailableException(
          'Annie took too long to respond. Please try again.',
        );
      }
      this.logger.error(`Gemini API network error: ${err?.message}`);
      throw new ServiceUnavailableException(
        'Annie is temporarily unavailable. Please try again shortly.',
      );
    } finally {
      clearTimeout(timer);
    }
  }

  async generateWithTools(options: {
    systemInstruction: string;
    contents: GeminiContent[];
    functionDeclarations?: GeminiFunctionDeclaration[];
    temperature?: number;
    maxOutputTokens?: number;
  }): Promise<GeminiToolResponse> {
    const model = this.getModel();

    const body: Record<string, any> = {
      system_instruction: {
        parts: [{ text: options.systemInstruction }],
      },
      contents: options.contents,
      generationConfig: {
        temperature: options.temperature ?? 0.55,
        maxOutputTokens: options.maxOutputTokens ?? 1400,
      },
    };

    if (options.functionDeclarations && options.functionDeclarations.length > 0) {
      body.tools = [
        {
          functionDeclarations: options.functionDeclarations,
        },
      ];
      body.toolConfig = {
        functionCallingConfig: {
          mode: 'AUTO',
        },
      };
    }

    const data = await this.postGenerateContent(model, body);
    const candidate = data?.candidates?.[0];
    const rawParts: GeminiPart[] = Array.isArray(candidate?.content?.parts)
      ? candidate.content.parts
      : [];

    const textParts: string[] = [];
    const functionCalls: Array<{ name: string; args: Record<string, any> }> = [];

    for (const part of rawParts) {
      if (part.functionCall && part.functionCall.name) {
        functionCalls.push({
          name: part.functionCall.name,
          args:
            part.functionCall.args && typeof part.functionCall.args === 'object'
              ? part.functionCall.args
              : {},
        });
      } else if (typeof part.text === 'string' && !part.thought) {
        textParts.push(part.text);
      }
    }

    return {
      text: textParts.join('').trim(),
      functionCalls,
      rawParts,
      finishReason: candidate?.finishReason,
    };
  }

  /**
   * Dedicated Google Search grounded lookup for cosmetic ingredients, fragrance notes,
   * skin-type compatibility, and beauty usage tips. Never exposes competitor links/prices.
   */
  async groundedBeautySearch(
    query: string,
    lang: 'en' | 'ru' | 'arm' = 'en',
  ): Promise<{ summary: string; grounded: boolean }> {
    const model = this.getModel();
    const cleanedQuery = query.trim().slice(0, 260);
    if (!cleanedQuery) {
      return { summary: 'No search query provided.', grounded: false };
    }

    const body = {
      system_instruction: {
        parts: [
          {
            text: [
              'You are a cosmetics, perfumery, and skincare research assistant supporting an online beauty shop called OnegaShop.',
              'Use Google Search to answer factual beauty questions: fragrance notes (top/heart/base), key skincare ingredients, skin-type suitability, texture/finish, and how to apply cosmetic products.',
              'STRICT RULES:',
              '- NEVER mention competing retail shops, external store URLs, or competitor prices.',
              '- NEVER give medical diagnoses or prescription advice; stick to cosmetic/beauty facts.',
              '- Keep the answer concise (4-6 factual bullet points or 1 short paragraph).',
              `- Prefer writing the summary in language code "${lang}" (arm = Armenian, ru = Russian, en = English).`,
            ].join('\n'),
          },
        ],
      },
      contents: [
        {
          role: 'user',
          parts: [{ text: cleanedQuery }],
        },
      ],
      tools: [{ google_search: {} }],
      generationConfig: {
        temperature: 0.25,
        maxOutputTokens: 600,
      },
    };

    try {
      const data = await this.postGenerateContent(model, body);
      const candidate = data?.candidates?.[0];
      const parts: GeminiPart[] = Array.isArray(candidate?.content?.parts)
        ? candidate.content.parts
        : [];
      const text = parts
        .filter((p) => typeof p.text === 'string' && !p.thought)
        .map((p) => p.text)
        .join('')
        .trim();

      const hasGrounding = Boolean(
        candidate?.groundingMetadata?.webSearchQueries?.length ||
          candidate?.groundingMetadata?.groundingChunks?.length,
      );

      return {
        summary: text || 'No additional external cosmetic details found.',
        grounded: hasGrounding,
      };
    } catch (err: any) {
      this.logger.warn(`Grounded beauty search fallback: ${err?.message}`);
      return {
        summary: 'External beauty search is momentarily unavailable; rely on catalog information.',
        grounded: false,
      };
    }
  }

  /**
   * Compresses older storefront chat turns into a compact rolling shopper-memory summary
   * (~80 words) so long conversations keep preferences/budget without growing prompt tokens.
   */
  async compressShopperMemory(
    previousSummary: string | undefined,
    turnsToCompress: Array<{ role: 'user' | 'assistant'; text: string }>,
  ): Promise<string> {
    if (!turnsToCompress.length) return (previousSummary || '').trim();

    const transcript = turnsToCompress
      .map((t) => `${t.role === 'user' ? 'Customer' : 'Annie'}: ${t.text.slice(0, 350)}`)
      .join('\n');

    const prompt = [
      previousSummary?.trim()
        ? `Existing shopper summary:\n${previousSummary.trim()}`
        : 'Existing shopper summary: (none yet)',
      '',
      'Older conversation turns to fold into the summary:',
      transcript,
    ].join('\n');

    try {
      const res = await this.generateWithTools({
        systemInstruction: [
          'Compress a cosmetics-store customer chat into a concise factual memory note (maximum 85 words).',
          'Preserve ONLY useful shopping details: skin/hair type, favorite or disliked scent notes/brands, AMD budget, gift recipient/occasion, and product IDs/names already discussed or rejected.',
          'Output plain concise sentences or compact bullet phrases in English (so it works across all languages). No greetings, no fluff, no invented facts.',
        ].join('\n'),
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        temperature: 0.1,
        maxOutputTokens: 220,
      });

      return (res.text || previousSummary || '').trim().slice(0, 1200);
    } catch (err: any) {
      this.logger.warn(`Shopper memory compression skipped: ${err?.message}`);
      return (previousSummary || '').trim().slice(0, 1200);
    }
  }
}
