import { NextResponse } from "next/server";
import { OpenAICompatibleProvider } from "@/lib/llm/providers/openai_compatible";

export async function POST(req: Request) {
    try {
        const { baseUrl, apiKey, model } = await req.json();
        const provider = new OpenAICompatibleProvider({
            provider: 'openai', // Generic
            baseUrl,
            apiKey,
            model
        });
        
        const result = await provider.generate({
            systemPrompt: "You are a test bot.",
            userPrompt: "Say 'Hello World' if you can hear me."
        });
        
        return NextResponse.json({ success: true, message: result.content });
    } catch (e: any) {
        return NextResponse.json({ success: false, error: e.message });
    }
}
