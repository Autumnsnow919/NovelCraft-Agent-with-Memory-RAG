import path from 'path';

export const DATA_ROOT = path.join(process.cwd(), 'data', 'novels');

export function getNovelRoot(novelId: string) {
  return path.join(DATA_ROOT, novelId);
}
