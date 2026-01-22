import fs from 'fs';
import path from 'path';
import matter from 'gray-matter';

const SKILLS_DIR = path.join(process.cwd(), 'skills');

export interface Skill {
  name: string;
  description: string;
  content: string;
  inputs?: Record<string, any>;
  outputs?: Record<string, any>;
}

export function getAllSkills(): Skill[] {
  if (!fs.existsSync(SKILLS_DIR)) return [];
  
  const dirs = fs.readdirSync(SKILLS_DIR);
  const skills: Skill[] = [];

  for (const dir of dirs) {
    const skillPath = path.join(SKILLS_DIR, dir, 'SKILL.md');
    if (fs.existsSync(skillPath)) {
      const fileContent = fs.readFileSync(skillPath, 'utf8');
      const { data, content } = matter(fileContent);
      
      skills.push({
        name: dir,
        description: data.description || "",
        content: content,
        inputs: data.inputs,
        outputs: data.outputs
      });
    }
  }
  return skills;
}
