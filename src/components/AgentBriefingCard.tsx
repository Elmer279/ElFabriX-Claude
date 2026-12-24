import { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Mic, MicOff, Pause, Play, Sparkles } from 'lucide-react';
import { ClaudeAgent } from '../types';
import { generateGeminiBriefing } from '../services/geminiClient';
import { ClaudeAgentEmblem } from './ToolIcon';

interface AgentBriefingCardProps {
  workspaceName: string;
  agents: ClaudeAgent[];
  activeAgentsCount: number;
  avgSuccessRate: number;
  totalTokensK: number;
  topAgentName: string;
  topErrorAgentName: string;
  voiceEnabled: boolean;
  focusTrigger: number;
  onQuickAction: (action: 'top-error' | 'project' | 'agents' | 'advisor') => void;
}

const WAVE_BARS = [
  16, 28, 42, 60, 32, 74, 92, 54, 80, 44, 62, 34, 48, 26, 38, 22, 30, 18, 26, 14,
  20, 16, 24, 18, 12,
];

export function AgentBriefingCard({
  workspaceName,
  agents,
  activeAgentsCount,
  avgSuccessRate,
  totalTokensK,
  topAgentName,
  topErrorAgentName,
  voiceEnabled,
  focusTrigger,
  onQuickAction,
}: AgentBriefingCardProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [progress, setProgress] = useState(0.28); // matches reference partial highlight
  const [customBriefing, setCustomBriefing] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [briefingError, setBriefingError] = useState<string | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  const defaultTranscript = useMemo(
    () =>
      `Welcome back, Bakar I have prepared an overview for ${workspaceName}. ${activeAgentsCount} Claude agents are active at ${avgSuccessRate}% average success across ${totalTokensK.toLocaleString()}k tokens.`,
    [workspaceName, activeAgentsCount, avgSuccessRate, totalTokensK]
  );

  const transcript = customBriefing ?? defaultTranscript;
  const words = useMemo(() => transcript.split(' '), [transcript]);

  useEffect(() => {
    if (focusTrigger > 0 && cardRef.current) {
      cardRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      setIsPlaying(true);
    }
  }, [focusTrigger]);

  useEffect(() => {
    if (!isPlaying) {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      return;
    }

    if (voiceEnabled && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(transcript);
      utterance.rate = 1.02;
      window.speechSynthesis.speak(utterance);
    }

    const startTime = Date.now() - (progress >= 0.99 ? 0 : progress * 8000);
    const interval = window.setInterval(() => {
      const elapsed = Date.now() - startTime;
      const next = Math.min(elapsed / 8000, 1);
      setProgress(next);
      if (next >= 1) {
        setIsPlaying(false);
      }
    }, 60);

    return () => {
      window.clearInterval(interval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, transcript, voiceEnabled]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const highlightedCount = Math.max(4, Math.round(progress * words.length));

  const handleTogglePlay = () => {
    if (!isPlaying && progress >= 0.98) {
      setProgress(0);
    }
    setIsListening(false);
    setIsPlaying((prev) => !prev);
  };

  const handleWaveformSeek = (index: number) => {
    const next = Math.min(1, Math.max(0.08, (index + 1) / WAVE_BARS.length));
    setProgress(next);
  };

  const handleToggleListen = () => {
    setIsPlaying(false);
    setIsListening((prev) => !prev);
  };

  const handleGenerateBriefing = async () => {
    if (isGenerating) return;
    setIsGenerating(true);
    setBriefingError(null);
    setIsPlaying(false);
    try {
      const { briefing } = await generateGeminiBriefing({
        workspaceName,
        activeAgentsCount,
        avgSuccessRate,
        totalTokensK,
        topAgentName,
        topErrorAgentName,
        agents,
      });
      setCustomBriefing(briefing);
      setProgress(0.32);
      setIsPlaying(true);
    } catch (err) {
      setBriefingError(
        err instanceof Error ? err.message : 'Unable to generate Gemini briefing.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <section
      ref={cardRef}
      className="panel-briefing rounded-[22px] p-5 sm:p-6 flex flex-col justify-between min-h-[268px] relative overflow-hidden"
      aria-label="Claude Agent Briefing"
    >
      {/* Header Row: Avatar + Title + Audio Waveform Control */}
      <div className="flex items-center justify-between gap-3 flex-wrap sm:flex-nowrap">
        <div className="flex items-center gap-3 min-w-0">
          <ClaudeAgentEmblem size={44} />
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-slate-400 tracking-[0.06em]">
              Claude Agent
            </div>
            <div className="font-display text-[17px] font-medium text-white tracking-tight truncate">
              ElFabriX Lead
            </div>
          </div>
        </div>

        {/* Interactive Waveform Pill + Gemini Refresh + Play Button */}
        <div className="flex items-center gap-2 bg-[#20202e]/85 border border-white/[0.06] rounded-full pl-3 pr-1.5 py-1.5 shrink-0">
          <div className="flex items-center gap-[2.5px] h-6" role="group" aria-label="Briefing progress scrubber">
            {WAVE_BARS.map((heightPct, idx) => {
              const barRatio = (idx + 1) / WAVE_BARS.length;
              const isPast = barRatio <= progress;
              const isCoralAccent = idx === Math.floor(progress * WAVE_BARS.length) - 1;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleWaveformSeek(idx)}
                  aria-label={`Jump briefing to ${Math.round(barRatio * 100)}%`}
                  className={`w-[2.5px] rounded-full transition-colors cursor-pointer ${
                    isPlaying ? 'animate-wave-active' : ''
                  } ${
                    isCoralAccent
                      ? 'bg-[#ff7c52]'
                      : isPast
                        ? 'bg-[#7c9eff]'
                        : 'bg-slate-500/45 hover:bg-slate-400/70'
                  }`}
                  style={{
                    height: `${Math.max(20, heightPct)}%`,
                    animationDelay: isPlaying ? `${(idx % 6) * 110}ms` : undefined,
                  }}
                />
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => void handleGenerateBriefing()}
            disabled={isGenerating}
            title="Generate live Gemini briefing"
            aria-label="Generate live Gemini briefing"
            className="w-7 h-7 rounded-full bg-white/[0.06] border border-white/10 text-[#18f0ea] flex items-center justify-center hover:bg-white/[0.12] disabled:opacity-50 transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18f0ea]"
          >
            {isGenerating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={handleTogglePlay}
            aria-label={isPlaying ? 'Pause briefing' : 'Play briefing'}
            className="w-8 h-8 rounded-full bg-[#eef2ff] text-[#11131b] flex items-center justify-center hover:bg-white transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18f0ea]"
          >
            {isPlaying ? (
              <Pause className="w-3.5 h-3.5 fill-current" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
            )}
          </button>
        </div>
      </div>

      {/* Progressive Highlighted Briefing Transcript */}
      <div className="mt-5 mb-5">
        <p className="font-display text-[17.5px] sm:text-[18.5px] leading-[1.48] font-normal tracking-[-0.01em] max-w-[36ch]">
          {words.map((word, i) => {
            const lit = i < highlightedCount;
            return (
              <span
                key={`${word}-${i}`}
                className={`transition-colors duration-200 ${
                  lit ? 'text-white' : 'text-[#6c7089]'
                }`}
              >
                {word}{' '}
              </span>
            );
          })}
        </p>

        {briefingError && (
          <p
            role="alert"
            className="mt-2.5 text-[12px] text-[#ffb199] bg-[#3f2018]/70 border border-[#ff7c52]/35 rounded-lg px-3 py-1.5"
          >
            {briefingError}
          </p>
        )}

        {isListening && (
          <div className="mt-3.5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setIsListening(false);
                onQuickAction('advisor');
              }}
              className="inline-flex items-center gap-1.5 text-[12px] px-2.5 py-1 rounded-md bg-[#18f0ea]/12 border border-[#18f0ea]/40 text-[#18f0ea] hover:bg-[#18f0ea]/20 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Sparkles className="w-3 h-3" />
              Ask Gemini Advisor
            </button>
            <button
              type="button"
              onClick={() => {
                setIsListening(false);
                onQuickAction('top-error');
              }}
              className="text-[12px] px-2.5 py-1 rounded-md bg-white/[0.06] border border-white/10 text-slate-200 hover:border-[#ff7c52]/60 hover:text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              Inspect {topErrorAgentName}
            </button>
            <button
              type="button"
              onClick={() => {
                setIsListening(false);
                onQuickAction('agents');
              }}
              className="text-[12px] px-2.5 py-1 rounded-md bg-white/[0.06] border border-white/10 text-slate-200 hover:border-[#18f0ea]/60 hover:text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              Open {topAgentName}
            </button>
            <button
              type="button"
              onClick={() => {
                setIsListening(false);
                onQuickAction('project');
              }}
              className="text-[12px] px-2.5 py-1 rounded-md bg-white/[0.06] border border-white/10 text-slate-200 hover:border-[#8576f5]/60 hover:text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              New multi-agent project
            </button>
          </div>
        )}
      </div>

      {/* Bottom Luminous Voice Trigger Orb */}
      <div className="flex flex-col items-center justify-center pt-1">
        <button
          type="button"
          onClick={handleToggleListen}
          aria-pressed={isListening}
          aria-label={isListening ? 'Stop voice prompt' : 'Activate quick voice actions'}
          className={`w-[54px] h-[54px] rounded-full flex items-center justify-center text-white transition-transform duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#141320] focus-visible:ring-[#18f0ea] cursor-pointer ${
            isListening ? 'animate-mic-active scale-105' : 'hover:scale-105'
          }`}
          style={{
            background:
              'radial-gradient(circle at 50% 24%, #b4baff 0%, #6d62e8 46%, #453a9e 100%)',
            boxShadow: isListening
              ? '0 0 36px rgba(133, 118, 245, 0.7), 0 0 70px rgba(100, 82, 232, 0.35), inset 0 1px 2px rgba(255,255,255,0.65)'
              : '0 0 26px rgba(124, 108, 245, 0.5), 0 0 56px rgba(100, 82, 232, 0.22), inset 0 1px 1.5px rgba(255,255,255,0.5)',
          }}
        >
          {isListening ? (
            <MicOff className="w-[21px] h-[21px]" />
          ) : (
            <Mic className="w-[21px] h-[21px]" />
          )}
        </button>
      </div>
    </section>
  );
}
