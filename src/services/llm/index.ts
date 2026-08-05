import { simulatedProvider } from './simulatedProvider'
import { createOllamaProvider, DEFAULT_OLLAMA_CONFIG, type OllamaConfig } from './ollamaProvider'
import type { LlmProvider } from './types'

export type ProviderId = 'simulated' | 'ollama'

let ollamaConfig: OllamaConfig = { ...DEFAULT_OLLAMA_CONFIG }

/** Called by the settings store whenever the user edits the Ollama base URL / model, so the
 * provider (created once below) always reads the latest values without needing to be rebuilt. */
export function setOllamaConfig(config: Partial<OllamaConfig>): void {
  ollamaConfig = { ...ollamaConfig, ...config }
}

export function getOllamaConfig(): OllamaConfig {
  return ollamaConfig
}

export const ollamaProvider: LlmProvider = createOllamaProvider(() => ollamaConfig)

const PROVIDERS: Record<ProviderId, LlmProvider> = {
  simulated: simulatedProvider,
  ollama: ollamaProvider,
}

export function getProvider(id: ProviderId): LlmProvider {
  return PROVIDERS[id]
}

export type { GroundingPackage, LlmProvider, ProviderAvailability, GenerateOptions, ToolResultFact, ToolFailureFact } from './types'
export { DEFAULT_OLLAMA_CONFIG } from './ollamaProvider'
