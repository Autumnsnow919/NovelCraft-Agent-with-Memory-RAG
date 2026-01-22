import OpenAI from 'openai';
import { LLMConfig, LLMRequest, LLMResponse } from '../types';

export class OpenAICompatibleProvider {
  private client: OpenAI;
  private model: string;

  constructor(config: LLMConfig) {
    this.client = new OpenAI({
      baseURL: config.baseUrl,
      apiKey: config.apiKey,
    });
    this.model = config.model;
  }

  private prepareMessages(request: LLMRequest): any[] {
    if (request.messages && request.messages.length > 0) {
        return request.messages.map(m => {
            // Map 'tool' role to 'user' or 'system' if provider doesn't support it, 
            // but OpenAI supports 'tool' in recent versions if using tool calling API.
            // However, we are doing manual tool calling via XML.
            // So we should map 'tool' to 'user' or 'assistant' to keep context.
            // Let's map 'tool' to 'user' with a prefix for clarity.
            if (m.role === 'tool') {
                return { role: 'user', content: m.content }; 
            }
            return { role: m.role, content: m.content };
        });
    }

    const messages: any[] = [];
    if (request.systemPrompt) {
        messages.push({ role: 'system', content: request.systemPrompt });
    }
    if (request.userPrompt) {
        messages.push({ role: 'user', content: request.userPrompt });
    }
    return messages;
  }

  async generate(request: LLMRequest): Promise<LLMResponse> {
    const messages = this.prepareMessages(request);

    const completion = await this.client.chat.completions.create({
      model: this.model,
      messages,
      temperature: request.temperature ?? 0.7,
    });

    return {
      content: completion.choices[0]?.message?.content || '',
      usage: {
        promptTokens: completion.usage?.prompt_tokens || 0,
        completionTokens: completion.usage?.completion_tokens || 0,
        totalTokens: completion.usage?.total_tokens || 0,
      }
    };
  }

  async stream(request: LLMRequest): Promise<ReadableStream> {
    const messages = this.prepareMessages(request);

    const stream = await this.client.chat.completions.create({
      model: this.model,
      messages,
      temperature: request.temperature ?? 0.7,
      stream: true,
    });

    const encoder = new TextEncoder();
    return new ReadableStream({
      async start(controller) {
        for await (const chunk of stream) {
          const content = chunk.choices[0]?.delta?.content || '';
          if (content) {
            controller.enqueue(encoder.encode(content));
          }
        }
        controller.close();
      },
    });
  }
}
