import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { FileSystemMemory } from "@/lib/memory/file-system";
import { RAGManager } from "@/lib/memory/rag/manager";

export async function GET(req: Request, props: { params: Promise<{ id: string, chapterNo: string }> }) {
  const params = await props.params;
  const chapterNo = parseInt(params.chapterNo);
  
  // Try read from disk first (source of truth for content)
  const content = FileSystemMemory.readChapter(params.id, chapterNo);
  
  if (content !== null) {
      return NextResponse.json({ content });
  }

  // Fallback to DB if file missing (should sync)
  const chapter = await prisma.chapter.findFirst({
    where: { novelId: params.id, chapterNo }
  });

  return NextResponse.json({ content: chapter?.content || "" });
}

export async function POST(req: Request, props: { params: Promise<{ id: string, chapterNo: string }> }) {
  const params = await props.params;
  try {
    const { content, title } = await req.json();
    const chapterNo = parseInt(params.chapterNo);

    // 1. Update DB Meta
    await prisma.chapter.updateMany({
        where: { novelId: params.id, chapterNo },
        data: { title, content } // We also save content to DB as backup/search index
    });

    // 2. Write to Disk
    FileSystemMemory.saveChapter(params.id, chapterNo, content);

    // 3. Update Vector Index (Background)
    const rag = new RAGManager(params.id);
    // We don't await this to keep UI responsive
    rag.indexChapter(chapterNo, content).catch(console.error);

    return NextResponse.json({ success: true, shouldTriggerMemory: true });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Failed to save chapter" }, { status: 500 });
  }
}

export async function DELETE(req: Request, props: { params: Promise<{ id: string, chapterNo: string }> }) {
    const params = await props.params;
    const chapterNo = parseInt(params.chapterNo);
    
    try {
        await prisma.chapter.deleteMany({
            where: { novelId: params.id, chapterNo }
        });
        
        FileSystemMemory.deleteChapter(params.id, chapterNo);
        
        return NextResponse.json({ success: true });
    } catch (e) {
        return NextResponse.json({ error: "Delete failed" }, { status: 500 });
    }
}
