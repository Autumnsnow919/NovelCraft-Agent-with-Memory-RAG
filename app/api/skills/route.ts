import { NextResponse } from "next/server";
import { getAllSkills } from "@/lib/skills";

export async function GET() {
  try {
    const skills = getAllSkills();
    return NextResponse.json({ skills });
  } catch (error) {
    return NextResponse.json({ error: "Failed to fetch skills" }, { status: 500 });
  }
}
