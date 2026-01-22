export interface LLMConfig {
  provider: 'openai' | 'anthropic' | 'gemini' | 'ollama';
  baseUrl: string;
  apiKey: string;
  model: string;
  embeddingModel?: string;
}

export interface LLMMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
}

export interface LLMRequest {
  systemPrompt?: string; // Optional if messages are provided
  userPrompt?: string;   // Optional if messages are provided
  messages?: LLMMessage[]; // Full chat history support
  temperature?: number;
}

export interface LLMResponse {
  content: string;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}
