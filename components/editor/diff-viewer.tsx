import * as React from 'react';
import * as Diff from 'diff';

interface DiffViewerProps {
  oldText: string;
  newText: string;
}

export function DiffViewer({ oldText, newText }: DiffViewerProps) {
  const diff = React.useMemo(() => {
    return Diff.diffLines(oldText, newText);
  }, [oldText, newText]);

  return (
    <div className="font-mono text-sm whitespace-pre-wrap leading-relaxed">
      {diff.map((part, index) => {
        const color = part.added ? 'bg-green-500/20 text-green-700 dark:text-green-300' :
                      part.removed ? 'bg-red-500/20 text-red-700 dark:text-red-300 line-through decoration-red-500/50' :
                      'text-muted-foreground';
        
        return (
          <span key={index} className={`${color} block px-1`}>
            {part.value.replace(/\n$/, '')} {/* Remove trailing newline for block display */}
          </span>
        );
      })}
    </div>
  );
}
