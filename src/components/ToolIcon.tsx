import {
  Calendar,
  Code2,
  Database,
  FileText,
  GitBranch,
  Globe,
  MessageSquare,
  ShieldCheck,
  Terminal,
  Workflow,
} from 'lucide-react';
import { ToolKey } from '../types';

export const TOOL_META: Record<ToolKey, { label: string }> = {
  github: { label: 'GitHub' },
  terminal: { label: 'Terminal' },
  search: { label: 'Web Search' },
  database: { label: 'Postgres' },
  slack: { label: 'Slack' },
  docs: { label: 'Docs RAG' },
  calendar: { label: 'Calendar' },
  shield: { label: 'Guardrail' },
  code: { label: 'Code Diff' },
  workflow: { label: 'Workflow' },
};

export function ToolIcon({
  tool,
  className = 'w-3.5 h-3.5',
}: {
  tool: ToolKey;
  className?: string;
}) {
  switch (tool) {
    case 'github':
      return <GitBranch className={className} />;
    case 'terminal':
      return <Terminal className={className} />;
    case 'search':
      return <Globe className={className} />;
    case 'database':
      return <Database className={className} />;
    case 'slack':
      return <MessageSquare className={className} />;
    case 'docs':
      return <FileText className={className} />;
    case 'calendar':
      return <Calendar className={className} />;
    case 'shield':
      return <ShieldCheck className={className} />;
    case 'code':
      return <Code2 className={className} />;
    case 'workflow':
      return <Workflow className={className} />;
  }
}

export function ClaudeAgentEmblem({ size = 40 }: { size?: number }) {
  return (
    <div
      style={{ width: size, height: size }}
      className="relative rounded-full flex items-center justify-center shrink-0 border border-white/15 bg-gradient-to-br from-[#2a2438] via-[#1c1a27] to-[#11151d] overflow-hidden"
      aria-hidden="true"
    >
      <svg
        width={Math.round(size * 0.56)}
        height={Math.round(size * 0.56)}
        viewBox="0 0 24 24"
        fill="none"
      >
        <path
          d="M12 2.5V21.5M2.5 12H21.5M5.3 5.3L18.7 18.7M18.7 5.3L5.3 18.7"
          stroke="url(#claude-spoke)"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <circle cx="12" cy="12" r="2.6" fill="#18f0ea" />
        <defs>
          <linearGradient id="claude-spoke" x1="3" y1="3" x2="21" y2="21" gradientUnits="userSpaceOnUse">
            <stop stopColor="#ff9b75" />
            <stop offset="0.55" stopColor="#ff7c52" />
            <stop offset="1" stopColor="#18f0ea" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}
