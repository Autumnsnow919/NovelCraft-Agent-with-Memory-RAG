import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { FileSystemMemory } from "@/lib/memory/file-system";
import path from 'path';
import fs from 'fs';

export async function POST(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    const { title } = await req.json();
    
    // 1. Get Original
    const original = await prisma.novel.findUnique({
      where: { id: params.id },
      include: { chapters: true }
    });
    
    if (!original) throw new Error("Novel not found");

    // 2. Create Copy DB
    const copy = await prisma.novel.create({
      data: {
        title: title || `${original.title} (Fork)`,
      }
    });

    // 3. Init Copy FS
    FileSystemMemory.initNovel(copy.id);

    // 4. Copy Chapters DB & FS
    for (const chap of original.chapters) {
        await prisma.chapter.create({
            data: {
                novelId: copy.id,
                chapterNo: chap.chapterNo,
                title: chap.title,
                content: chap.content
            }
        });
        
        // Copy File
        const content = FileSystemMemory.readChapter(original.id, chap.chapterNo);
        if (content) {
            FileSystemMemory.saveChapter(copy.id, chap.chapterNo, content);
        }
    }

    // 5. Copy Memory Files
    const memories = ['bible', 'style', 'characters', 'timeline', 'ledger'] as const;
    for (const type of memories) {
        const content = FileSystemMemory.readCoreMemory(original.id, type);
        if (content) {
            FileSystemMemory.updateCoreMemory(copy.id, type, content);
        }
    }

    return NextResponse.json({ novel: copy });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Fork failed" }, { status: 500 });
  }
}
