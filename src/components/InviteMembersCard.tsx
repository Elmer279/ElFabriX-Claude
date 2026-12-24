import { useState } from 'react';
import { TeamMember } from '../types';

interface InviteMembersCardProps {
  members: TeamMember[];
  onOpenInvite: () => void;
}

export function InviteMembersCard({ members, onOpenInvite }: InviteMembersCardProps) {
  const [hovered, setHovered] = useState<TeamMember | null>(null);

  return (
    <section
      className="pt-2"
      aria-label="Workspace team members"
    >
      <div className="flex items-baseline justify-between gap-2 mb-3">
        <h2 className="font-display text-[17.5px] font-medium text-white tracking-tight">
          Invite members
        </h2>
        <span className="text-[12px] text-slate-500 font-mono-tabular">
          {members.length} active
        </span>
      </div>

      {/* Concentric Orbital Radar Surface */}
      <div
        className="relative h-[168px] rounded-[18px] bg-[#0e1118]/90 border border-white/[0.05] overflow-hidden flex items-end justify-center group"
      >
        {/* Concentric rings */}
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none"
          viewBox="0 0 380 170"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <circle cx="190" cy="112" r="54" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
          <circle cx="190" cy="112" r="96" fill="none" stroke="rgba(255,255,255,0.055)" strokeWidth="1" />
          <circle cx="190" cy="112" r="142" fill="none" stroke="rgba(255,255,255,0.045)" strokeWidth="1" />
          <circle cx="190" cy="112" r="192" fill="none" stroke="rgba(255,255,255,0.03)" strokeWidth="1" />
        </svg>

        {/* Soft center vignette */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(220px 100px at 50% 96%, rgba(8, 11, 15, 0.92), transparent 72%)',
          }}
          aria-hidden="true"
        />

        {/* Member Avatars */}
        {members.slice(0, 7).map((member) => {
          const isHovered = hovered?.id === member.id;
          return (
            <button
              key={member.id}
              type="button"
              onMouseEnter={() => setHovered(member)}
              onMouseLeave={() => setHovered(null)}
              onFocus={() => setHovered(member)}
              onBlur={() => setHovered(null)}
              onClick={onOpenInvite}
              aria-label={`${member.name}, ${member.role}`}
              style={{
                left: `${member.ringX}%`,
                top: `${member.ringY}%`,
                width: `${member.size}px`,
                height: `${member.size}px`,
                opacity: isHovered ? 1 : member.opacity ?? 0.95,
                background: `linear-gradient(135deg, ${member.accentFrom}, ${member.accentTo})`,
              }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full flex items-center justify-center font-display font-semibold text-[12px] text-white border transition-transform duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18f0ea] ${
                isHovered
                  ? 'scale-115 border-white shadow-[0_0_18px_rgba(24,240,234,0.35)] z-20'
                  : 'border-white/25 z-10'
              }`}
            >
              {member.initials}
            </button>
          );
        })}

        {/* Bottom Scrim & Action Label */}
        <div className="relative z-20 w-full pb-4 pt-8 bg-gradient-to-t from-[#090c11] via-[#090c11]/75 to-transparent flex justify-center">
          <button
            type="button"
            onClick={onOpenInvite}
            className="text-[13px] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18f0ea]/60 rounded px-2 py-0.5"
          >
            {hovered ? (
              <span className="text-slate-100">
                <strong className="font-medium text-white">{hovered.name}</strong>
                <span className="mx-1.5 text-slate-500">·</span>
                <span className="text-[#18f0ea]">{hovered.role}</span>
              </span>
            ) : (
              <span className="text-slate-400 hover:text-white">
                Find and <strong className="font-medium text-slate-200">invite team members</strong>
              </span>
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
