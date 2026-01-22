import { processAgentRequestStream } from "@/lib/agent";
import { getAllSkills } from "@/lib/skills";
import { prisma } from "@/lib/prisma";
import { FileSystemMemory } from "@/lib/memory/file-system";

export async function POST(req: Request) {
  try {
    const { message, editor_context, skill_args, sessionId, messages } = await req.json();
    
    // 0. Hydrate Memory Snapshot if Novel ID is present
    if (editor_context?.novel_id) {
        const nid = editor_context.novel_id;
        const bible = FileSystemMemory.readCoreMemory(nid, 'bible') || "";
        const style = FileSystemMemory.readCoreMemory(nid, 'style') || "";
        const charsStr = FileSystemMemory.readCoreMemory(nid, 'characters') || "[]";
        const timeStr = FileSystemMemory.readCoreMemory(nid, 'timeline') || "[]";
        const ledgerStr = FileSystemMemory.readCoreMemory(nid, 'ledger') || "[]";

        editor_context.memory_snapshot = {
            bible,
            style_guide: style,
            characters: JSON.parse(charsStr),
            timeline: JSON.parse(timeStr),
            ledger: JSON.parse(ledgerStr)
        };
    }

    // 1. Save User Message if Session ID provided
    if (sessionId) {
       await prisma.chatMessage.create({
         data: {
           sessionId,
           role: 'user',
           content: message
         }
       });
    }

    // Skill Routing (Simple)
    let skill;
    if (message.startsWith('/')) {
        const skillName = message.split(' ')[0].substring(1);
        const skills = getAllSkills();
        skill = skills.find(s => s.name === skillName);
    }

    // Pass sessionId and history to agent
    const stream = await processAgentRequestStream(message, skill, editor_context, skill_args, sessionId, messages);
    
    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        "Connection": "keep-alive",
        ...(skill ? { "X-Skill-Name": skill.name } : {})
      }
    });
  } catch (error: any) {
    console.error(error);
    return new Response(error.message, { status: 500 });
  }
}
