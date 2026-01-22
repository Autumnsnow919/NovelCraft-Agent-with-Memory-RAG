import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    writing: {
      autoSaveEnabled: true,
      intervalMs: 30000,
      debounceMs: 1500
    }
  });
}
