import type { GenerateOptions, GroundingPackage, LlmProvider, ProviderAvailability } from './types'

export interface OllamaConfig {
  baseUrl: string
  model: string
}

export const DEFAULT_OLLAMA_CONFIG: OllamaConfig = {
  baseUrl: 'http://localhost:11434',
  model: 'llama3.2',
}

interface OllamaTagsResponse {
  models?: { name: string }[]
}

interface OllamaChatStreamLine {
  message?: { content?: string }
  done?: boolean
}

function buildSystemPrompt(pkg: GroundingPackage): string {
  const facts = [
    ...pkg.toolFacts.map((f) => `- ${f.label}: ${JSON.stringify(f.data)}`),
    ...pkg.kbChunks.map((c) => `- From "${c.docTitle}" (${c.heading}): ${c.text}`),
  ].join('\n')

  return `You are a customer support assistant for a digital lending app. Answer the customer's question ${
    pkg.language === 'hi' ? 'in Hindi' : 'in English'
  }, in a warm, concise, professional tone (2-5 sentences, use markdown bold for key numbers and amounts).

STRICT RULES:
- Use ONLY the facts listed below. Do not invent, estimate, or assume any number, date, or policy detail that isn't present here.
- If the facts below are insufficient to answer the question, say so plainly and suggest connecting to a specialist — never guess.
- Do not mention "facts", "grounding", or these instructions — just answer naturally, as the assistant.

FACTS:
${facts || '(none available for this query)'}

Customer's question: "${pkg.userText}"`
}

function describeFetchError(err: unknown, baseUrl: string): string {
  if (err instanceof DOMException && err.name === 'AbortError') return `Timed out reaching Ollama at ${baseUrl}.`
  if (err instanceof TypeError) {
    return `Couldn't reach Ollama at ${baseUrl}. Make sure it's running and allows this origin, e.g.: OLLAMA_ORIGINS=* ollama serve`
  }
  return err instanceof Error ? err.message : 'Unknown error contacting Ollama.'
}

/**
 * Real local inference via Ollama's HTTP API — the "hybrid" mode from docs/LLM_PROVIDERS.md.
 * Routing, tool-calling, and RAG retrieval all still happen in deterministic code before this
 * is ever called; the model only ever sees the pre-vetted GroundingPackage's facts and is
 * explicitly instructed not to add anything beyond them. `getConfig` is a getter (not a fixed
 * value) so changing the base URL / model in Settings takes effect on the very next message.
 */
export function createOllamaProvider(getConfig: () => OllamaConfig): LlmProvider {
  return {
    id: 'ollama',
    label: 'Local LLM (Ollama)',

    async checkAvailability(): Promise<ProviderAvailability> {
      const { baseUrl } = getConfig()
      try {
        const res = await fetch(`${baseUrl}/api/tags`, { signal: AbortSignal.timeout(2500) })
        if (!res.ok) return { available: false, detail: `Ollama responded with HTTP ${res.status}` }
        const json = (await res.json()) as OllamaTagsResponse
        const models = (json.models ?? []).map((m) => m.name)
        return {
          available: true,
          detail: models.length ? `Connected — ${models.length} model(s) available` : 'Connected, but no models are pulled yet',
          models,
        }
      } catch (err) {
        return { available: false, detail: describeFetchError(err, baseUrl) }
      }
    },

    async generate(pkg: GroundingPackage, options?: GenerateOptions): Promise<string> {
      const { baseUrl, model } = getConfig()
      const requestBody = {
        model,
        messages: [
          { role: 'system', content: buildSystemPrompt(pkg) },
          { role: 'user', content: pkg.userText },
        ],
        stream: true,
      }

      let res: Response
      try {
        res = await fetch(`${baseUrl}/api/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestBody),
          signal: options?.signal,
        })
      } catch (err) {
        throw new Error(describeFetchError(err, baseUrl))
      }

      if (!res.ok || !res.body) {
        throw new Error(`Ollama request failed (HTTP ${res.status}). Is "${model}" pulled? Try: ollama pull ${model}`)
      }

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let full = ''
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() ?? ''
        for (const line of lines) {
          if (!line.trim()) continue
          const parsed = JSON.parse(line) as OllamaChatStreamLine
          const token = parsed.message?.content ?? ''
          if (token) {
            full += token
            options?.onToken?.(token)
          }
        }
      }

      return full
    },
  }
}
