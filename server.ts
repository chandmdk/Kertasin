import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '20mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // Server-side Gemini handwriting-to-text recognition endpoint
  app.post('/api/recognize-handwriting', async (req, res) => {
    try {
      const { imageDataUrl, languageHint } = req.body as {
        imageDataUrl?: string;
        languageHint?: 'id' | 'en';
      };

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

      if (base64Data.length > 12_000_000) {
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
        res.json({ text: '', detectedLanguage: languageHint === 'en' ? 'English' : 'Indonesian' });
        return;
      }

      let parsed: { text?: string; detectedLanguage?: string };
      try {
        parsed = JSON.parse(rawOutput);
      } catch {
        parsed = { text: rawOutput, detectedLanguage: languageHint === 'en' ? 'English' : 'Indonesian' };
      }

      res.json({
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
  });

  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });

    // Serve a clean zero-WebSocket /@vite/client shim in dev middleware mode
    // so CSS injection works seamlessly while preventing HMR WebSocket errors.
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript').send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (!url.startsWith('.') && !url.startsWith('/')) return url;
  const [pathname, search] = url.split('?');
  return pathname + '?' + queryToInject + (search ? '&' + search : '');
}
export class ErrorOverlay {}
`);
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Kertas server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
