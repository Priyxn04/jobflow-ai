import { createOllama } from 'ollama-ai-provider';
import { generateObject, embed } from 'ai';
import { z } from 'zod';
import { db } from '@/lib/db/client';
import { analyticsEvents } from '@/lib/db/schema';

/**
 * Local Ollama setup — fully free, no API keys, no spend caps.
 *
 * Models (pull these first):
 *   ollama pull qwen2.5:7b        # quality + fast (structured output)
 *   ollama pull nomic-embed-text  # embeddings (768 dims)
 *
 * To swap models, change OLLAMA_CHAT_MODEL in .env.local. If you want to try
 * your existing llama3.2, set it to 'llama3.2' — but expect more JSON parse
 * errors on the resume-parsing step.
 */
const ollama = createOllama({
  baseURL: (process.env.OLLAMA_HOST ?? 'http://localhost:11434') + '/api',
});

const CHAT_MODEL = process.env.OLLAMA_CHAT_MODEL ?? 'qwen2.5:7b';
const EMBED_MODEL = process.env.OLLAMA_EMBED_MODEL ?? 'nomic-embed-text';

type ModelChoice = 'quality' | 'fast';

const MODELS = {
  quality: ollama(CHAT_MODEL, { structuredOutputs: true }),
  fast: ollama(CHAT_MODEL, { structuredOutputs: true }),
} as const;

interface GenerateOpts<T extends z.ZodTypeAny> {
  model: ModelChoice;
  schema: T;
  system: string;
  prompt: string;
  userId?: string;
  operation: string;
  temperature?: number;
}

export async function generateStructured<T extends z.ZodTypeAny>(
  opts: GenerateOpts<T>,
): Promise<z.infer<T>> {
  const started = Date.now();
  try {
    const result = await generateObject({
      model: MODELS[opts.model],
      schema: opts.schema,
      system: opts.system,
      prompt: opts.prompt,
      temperature: opts.temperature ?? 0.3,
    });

    await db.insert(analyticsEvents).values({
      userId: opts.userId,
      eventType: 'ai_call',
      properties: {
        operation: opts.operation,
        model: CHAT_MODEL,
        provider: 'ollama',
        latency_ms: Date.now() - started,
        success: true,
      },
    }).catch(() => {});

    return result.object;
  } catch (error) {
    await db.insert(analyticsEvents).values({
      userId: opts.userId,
      eventType: 'ai_call',
      properties: {
        operation: opts.operation,
        model: CHAT_MODEL,
        provider: 'ollama',
        latency_ms: Date.now() - started,
        success: false,
        error: String(error),
      },
    }).catch(() => {});
    throw error;
  }
}

export async function embedText(text: string): Promise<number[]> {
  const { embedding } = await embed({
    model: ollama.embedding(EMBED_MODEL),
    value: text.slice(0, 8000),
  });
  return embedding;
}

/** Cosine similarity between two embeddings. */
export function cosine(a: number[], b: number[]): number {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}
