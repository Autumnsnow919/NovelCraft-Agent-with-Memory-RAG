import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { FileSystemMemory } from "@/lib/memory/file-system";

export async function GET() {
  try {
    const novels = await prisma.novel.findMany({
      include: { chapters: true },
      orderBy: { updatedAt: 'desc' }
    });
    return NextResponse.json({ novels });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Failed to fetch novels" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const { title } = await req.json();
    const novel = await prisma.novel.create({
      data: {
        title: title || "Untitled",
      }
    });
    
    // Init File System
    FileSystemMemory.initNovel(novel.id);

    return NextResponse.json({ novel });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Failed to create novel" }, { status: 500 });
  }
}
