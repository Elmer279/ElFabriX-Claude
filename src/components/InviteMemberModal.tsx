import { FormEvent, useState } from 'react';
import { X } from 'lucide-react';
import { TeamMember } from '../types';

interface InviteMemberModalProps {
  open: boolean;
  onClose: () => void;
  onInvite: (member: Omit<TeamMember, 'id' | 'ringX' | 'ringY' | 'size'>) => void;
}

const ACCENT_PAIRS: [string, string][] = [
  ['#2dd4bf', '#0f766e'],
  ['#a78bfa', '#5b21b6'],
  ['#fb923c', '#9a3412'],
  ['#38bdf8', '#0369a1'],
];

export function InviteMemberModal({ open, onClose, onInvite }: InviteMemberModalProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('Prompt Engineer');

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    if (!trimmedName || !trimmedEmail) return;

    const parts = trimmedName.split(/\s+/);
    const initials = (
      (parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? parts[0]?.[1] ?? '')
    ).toUpperCase();

    const pair = ACCENT_PAIRS[Math.floor(Math.random() * ACCENT_PAIRS.length)];
    onInvite({
      name: trimmedName,
      initials: initials || 'TM',
      email: trimmedEmail,
      role,
      accentFrom: pair[0],
      accentTo: pair[1],
    });
    setName('');
    setEmail('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Invite team member"
    >
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <form
        onSubmit={handleSubmit}
        className="relative z-10 w-full max-w-[420px] rounded-2xl bg-[#131620] border border-white/10 p-6 shadow-2xl space-y-4"
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display text-[18px] font-semibold text-white">
              Invite team member
            </h3>
            <p className="text-[12.5px] text-slate-400 mt-0.5">
              Grant access to Claude agent logs and prompt tuning.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3 pt-1">
          <div>
            <label className="block text-[12px] text-slate-400 mb-1.5">Full name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Elena Rostova"
              className="w-full h-10 px-3 rounded-lg bg-[#0b0e14] border border-white/[0.08] text-[13.5px] text-white placeholder:text-slate-600 focus:outline-none focus:border-[#18f0ea]/50"
            />
          </div>
          <div>
            <label className="block text-[12px] text-slate-400 mb-1.5">Work email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="elena@elfabrix.io"
              className="w-full h-10 px-3 rounded-lg bg-[#0b0e14] border border-white/[0.08] text-[13.5px] text-white placeholder:text-slate-600 focus:outline-none focus:border-[#18f0ea]/50"
            />
          </div>
          <div>
            <label className="block text-[12px] text-slate-400 mb-1.5">Workspace role</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full h-10 px-3 rounded-lg bg-[#0b0e14] border border-white/[0.08] text-[13.5px] text-white focus:outline-none focus:border-[#18f0ea]/50"
            >
              <option>Prompt Engineer</option>
              <option>Systems Engineer</option>
              <option>Eval Lead</option>
              <option>Read-Only Viewer</option>
            </select>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-[13px] text-slate-300 hover:text-white hover:bg-white/[0.05] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-[#18f0ea] text-[#052325] text-[13px] font-medium hover:bg-[#52fff9] transition-colors cursor-pointer"
          >
            Send invite
          </button>
        </div>
      </form>
    </div>
  );
}
