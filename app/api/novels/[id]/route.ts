import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const novel = await prisma.novel.findUnique({
    where: { id: params.id },
    include: { chapters: true }
  });
  return NextResponse.json({ novel });
}

export async function PATCH(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const { title } = await req.json();
  const novel = await prisma.novel.update({
    where: { id: params.id },
    data: { title }
  });
  return NextResponse.json({ novel });
}

export async function DELETE(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  await prisma.novel.delete({
    where: { id: params.id }
  });
  // Should delete files too
  return NextResponse.json({ success: true });
}
