import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const novelId = searchParams.get('novelId');

  try {
    const sessions = await prisma.chatSession.findMany({
      where: novelId ? { novelId } : {},
      orderBy: { updatedAt: 'desc' },
      include: {
        _count: {
          select: { messages: true }
        }
      }
    });
    return NextResponse.json(sessions);
  } catch (error) {
    console.error("Failed to fetch chat sessions:", error);
    return NextResponse.json({ error: "Failed to fetch chat sessions" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { novelId, title } = body;

    const session = await prisma.chatSession.create({
      data: {
        title: title || "New Chat",
        novelId: novelId || null,
      }
    });
    return NextResponse.json(session);
  } catch (error) {
    console.error("Failed to create chat session:", error);
    return NextResponse.json({ error: "Failed to create chat session" }, { status: 500 });
  }
}
