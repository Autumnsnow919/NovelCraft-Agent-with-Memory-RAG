import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { FileSystemMemory } from "@/lib/memory/file-system";

export async function POST(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    const { title, content } = await req.json();
    
    // 1. Get Next Chapter Number
    const lastChapter = await prisma.chapter.findFirst({
      where: { novelId: params.id },
      orderBy: { chapterNo: 'desc' }
    });
    const nextNo = (lastChapter?.chapterNo || 0) + 1;
    const initialContent = content || "";

    // 2. Create in DB
    const chapter = await prisma.chapter.create({
      data: {
        novelId: params.id,
        chapterNo: nextNo,
        title: title || `Chapter ${nextNo}`,
        content: initialContent
      }
    });

    // 3. Create File
    FileSystemMemory.saveChapter(params.id, nextNo, initialContent);

    return NextResponse.json({ chapter });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Failed to create chapter" }, { status: 500 });
  }
}
