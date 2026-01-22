import { NextResponse } from "next/server";
import { runMemoryUpdateAfterSave } from "@/lib/memory/auto-update";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    const { chapterNo, content, language } = await req.json();

    if (!chapterNo || !content) {
        return NextResponse.json({ error: "Missing chapterNo or content" }, { status: 400 });
    }

    // Run async analysis
    // Note: In Vercel serverless, this might be cut off if we return early.
    // But for a dedicated server/local app, we can await it or use waitUntil.
    // For robust user experience, we await it so the user sees "Updated" toast when done.
    // It might take 5-10s.
    
    const result = await runMemoryUpdateAfterSave({
        novelId: params.id,
        chapterId: "", // Optional if not needed for file ops
        chapterNo: chapterNo,
        chapterContent: content,
        language: language || "zh-CN"
    });

    return NextResponse.json({ success: true, result });
  } catch (error: any) {
    console.error("Auto-update failed:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
