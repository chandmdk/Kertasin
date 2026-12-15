import { GoogleGenAI } from '@google/genai';

interface VercelLikeRequest {
  method?: string;
  body?: unknown;
}

interface VercelLikeResponse {
  status(code: number): VercelLikeResponse;
  json(payload: unknown): void;
  setHeader(name: string, value: string): void;
}

interface RecognizePayload {
  imageDataUrl?: string;
  languageHint?: 'id' | 'en';
}

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function parseBody(rawBody: unknown): RecognizePayload {
  if (!rawBody) return {};
  if (typeof rawBody === 'string') {
    try {
      return JSON.parse(rawBody) as RecognizePayload;
    } catch {
      return {};
    }
  }
  if (typeof rawBody === 'object') {
    return rawBody as RecognizePayload;
  }
  return {};
}

export default async function handler(req: VercelLikeRequest, res: VercelLikeResponse): Promise<void> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed.' });
    return;
  }

  try {
    const { imageDataUrl, languageHint } = parseBody(req.body);

    if (!imageDataUrl || typeof imageDataUrl !== 'string') {
      res.status(400).json({ error: 'Missing imageDataUrl payload.' });
      return;
    }

    const match = imageDataUrl.match(/^data:(image\/(?:png|jpeg|webp));base64,(.+)$/);
    if (!match) {
      res.status(400).json({ error: 'Invalid image data URL format.' });
      return;
    }

    const mimeType = match[1];
    const base64Data = match[2];

    if (base64Data.length > 4_000_000) {
      res.status(413).json({ error: 'Image payload exceeds size limit.' });
      return;
    }

    const ai = getGeminiClient();
    const langPrompt =
      languageHint === 'en'
        ? 'The notes are likely in English or Indonesian.'
        : 'Catatan kemungkinan besar berbahasa Indonesia atau Inggris.';

    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: [
        {
          type: 'image',
          mime_type: mimeType,
          data: base64Data,
        },
        {
          type: 'text',
          text: `Transcribe all handwritten notes, headings, bullet points, lists, and formulas visible in this notebook page image accurately into clean plain text. Preserve line breaks and list indentation. Ignore faint paper template rulings or grid dots. ${langPrompt} If no legible handwriting is visible, return an empty string for text.`,
        },
      ],
      system_instruction:
        'You are an accurate handwriting transcription engine for a digital notebook app. Return valid JSON matching the schema with faithful transcription in the original language written by the user.',
      generation_config: {
        thinking_level: 'low',
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            text: {
              type: 'string',
              description: 'The accurately transcribed handwritten text preserving line breaks and structure.',
            },
            detectedLanguage: {
              type: 'string',
              description: 'Short language label such as Indonesian, English, or Mixed.',
            },
          },
          required: ['text', 'detectedLanguage'],
        },
      },
      store: false,
    });

    const rawOutput = interaction.output_text?.trim() ?? '';
    if (!rawOutput) {
      res.status(200).json({ text: '', detectedLanguage: languageHint === 'en' ? 'English' : 'Indonesian' });
      return;
    }

    let parsed: { text?: string; detectedLanguage?: string };
    try {
      parsed = JSON.parse(rawOutput);
    } catch {
      parsed = { text: rawOutput, detectedLanguage: languageHint === 'en' ? 'English' : 'Indonesian' };
    }

    res.status(200).json({
      text: typeof parsed.text === 'string' ? parsed.text.trim() : '',
      detectedLanguage: typeof parsed.detectedLanguage === 'string' ? parsed.detectedLanguage : 'Mixed',
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to recognize handwriting.';
    console.error('[API /api/recognize-handwriting] Error:', message);
    const status =
      message.includes('429') || message.includes('RESOURCE_EXHAUSTED')
        ? 429
        : message.includes('403') || message.includes('API_KEY')
          ? 403
          : 500;
    res.status(status).json({ error: message });
  }
}
