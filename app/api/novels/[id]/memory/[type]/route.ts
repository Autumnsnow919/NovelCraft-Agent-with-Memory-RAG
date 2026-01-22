import { NextResponse } from "next/server";
import { FileSystemMemory } from "@/lib/memory/file-system";

export async function GET(req: Request, props: { params: Promise<{ id: string, type: string }> }) {
  const params = await props.params;
  const content = FileSystemMemory.readCoreMemory(params.id, params.type as any);
  return NextResponse.json({ content: content || "" });
}

export async function POST(req: Request, props: { params: Promise<{ id: string, type: string }> }) {
  const params = await props.params;
  try {
    const { content } = await req.json();
    FileSystemMemory.updateCoreMemory(params.id, params.type as any, content);
    
    // Create Backup/Checkpoint specifically for memory update?
    // Maybe later.
    
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: "Failed to update memory" }, { status: 500 });
  }
}
