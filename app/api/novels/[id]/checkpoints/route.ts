import { NextResponse } from "next/server";
import { FileSystemMemory } from "@/lib/memory/file-system";

export async function POST(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    const { message } = await req.json();
    const hash = await FileSystemMemory.createCheckpoint(params.id, message || "Manual Save");
    return NextResponse.json({ hash });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Failed to create checkpoint" }, { status: 500 });
  }
}

export async function GET(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    const history = await FileSystemMemory.getCheckpoints(params.id);
    return NextResponse.json({ history });
  } catch (error) {
    return NextResponse.json({ error: "Failed to fetch checkpoints" }, { status: 500 });
  }
}
