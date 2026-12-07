const GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
const DEFAULT_MODEL = "openai/gpt-oss-120b";
const REQUEST_TIMEOUT_MS = 25_000;

export class GroqError extends Error {
  constructor(
    message: string,
    public readonly status: number
  ) {
    super(message);
    this.name = "GroqError";
  }
}

interface ChatOptions {
  system: string;
  user: string;
  temperature?: number;
  jsonMode?: boolean;
  maxTokens?: number;
}

function extractErrorMessage(raw: string): string {
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: string } };
    if (parsed.error?.message) return parsed.error.message;
  } catch {
    // Non-JSON response body
  }
  return raw.trim().slice(0, 180);
}

function buildModelOptions(model: string, maxTokens: number): Record<string, unknown> {
  // Reasoning models spend completion tokens on internal chain-of-thought before writing content,
  // so give them extra token headroom and keep reasoning minimal/hidden.
  if (model.startsWith("openai/gpt-oss")) {
    return {
      max_completion_tokens: Math.max(maxTokens + 512, 1024),
      reasoning_effort: "low",
    };
  }
  if (model.startsWith("qwen/")) {
    return {
      max_completion_tokens: Math.max(maxTokens + 512, 1024),
      reasoning_format: "hidden",
    };
  }
  return { max_tokens: maxTokens };
}

export async function callGroq({
  system,
  user,
  temperature = 0.2,
  jsonMode = false,
  maxTokens = 450,
}: ChatOptions): Promise<string> {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    throw new GroqError(
      "GROQ_API_KEY is not configured. Add a free key from console.groq.com to .env.local.",
      503
    );
  }

  const model = process.env.GROQ_MODEL?.trim() || DEFAULT_MODEL;

  let res: Response;
  try {
    res = await fetch(GROQ_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      body: JSON.stringify({
        model,
        temperature,
        ...buildModelOptions(model, maxTokens),
        ...(jsonMode ? { response_format: { type: "json_object" } } : {}),
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "TimeoutError") {
      throw new GroqError("AI request timed out. Please try again.", 504);
    }
    throw new GroqError("Could not reach AI provider. Check your internet connection.", 502);
  }

  if (!res.ok) {
    if (res.status === 429) {
      throw new GroqError(
        "Groq free-tier rate limit reached. Wait a few seconds and retry.",
        429
      );
    }
    const detail = await res.text().catch(() => "");
    const message = extractErrorMessage(detail);
    throw new GroqError(
      message
        ? `AI request failed (${res.status}): ${message}`
        : `AI request failed (${res.status}).`,
      502
    );
  }

  const data = (await res.json()) as {
    choices?: Array<{
      message?: { content?: string };
      finish_reason?: string;
    }>;
  };

  const choice = data.choices?.[0];
  const content = choice?.message?.content?.trim();
  if (!content) {
    if (choice?.finish_reason === "length") {
      throw new GroqError("AI response ran out of tokens. Please try again.", 502);
    }
    throw new GroqError("Empty response returned by AI provider.", 502);
  }
  return content;
}

export async function callGroqJson<T extends object>(
  options: Omit<ChatOptions, "jsonMode">
): Promise<Partial<T>> {
  const raw = await callGroq({ ...options, jsonMode: true });
  const cleaned = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    // Fallback: extract the outermost JSON object if the model added surrounding text
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        parsed = JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        throw new GroqError("AI returned an invalid JSON response. Please retry.", 502);
      }
    } else {
      throw new GroqError("AI returned an invalid JSON response. Please retry.", 502);
    }
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new GroqError("AI returned an unexpected response format. Please retry.", 502);
  }
  return parsed as Partial<T>;
}

export async function readJsonBody(
  request: Request
): Promise<Record<string, unknown> | null> {
  try {
    const body = (await request.json()) as unknown;
    if (!body || typeof body !== "object" || Array.isArray(body)) return null;
    return body as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function errorStatus(err: unknown): number {
  return err instanceof GroqError ? err.status : 500;
}
