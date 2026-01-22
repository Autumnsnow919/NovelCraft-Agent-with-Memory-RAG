import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { encrypt } from "@/lib/crypto";

export async function GET() {
  const providers = await prisma.lLMProvider.findMany();
  // Don't return full API keys
  const safe = providers.map(p => ({
    ...p,
    apiKey: p.apiKey ? "********" : null
  }));
  return NextResponse.json({ providers: safe });
}

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { name, baseUrl, apiKey, model, isActive } = body;
        
        if (isActive) {
            // Deactivate others
            await prisma.lLMProvider.updateMany({
                data: { isActive: false }
            });
        }

        const provider = await prisma.lLMProvider.create({
            data: {
                name,
                baseUrl,
                apiKey: apiKey ? encrypt(apiKey) : undefined,
                model,
                isActive
            }
        });
        
        return NextResponse.json({ provider });
    } catch (e) {
        return NextResponse.json({ error: "Failed to add provider" }, { status: 500 });
    }
}
