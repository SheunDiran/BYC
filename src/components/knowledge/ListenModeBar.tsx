import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  Headphones,
  Loader2,
  Music,
  Pause,
  Play,
  SlidersHorizontal,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import type { VoiceChoice } from '../../lib/knowledgeAudio.ts';
import { ThemeToggle } from '../ThemeToggle.tsx';
import { getFollowAlongStatus } from './FollowAlongText.tsx';

interface ListenModeBarProps {
  isPlaying: boolean;
  isLoadingAudio: boolean;
  currentSectionTitle: string;
  currentSectionIndex: number;
  totalSections: number;
  currentSegmentIndex: number;
  totalSegments: number;
  activeSegmentText?: string;
  speechCharIndex?: number;
  activeVoiceName?: string;
  playbackSpeed: number;
  onChangeSpeed: (speed: number) => void;
  volume: number;
  muted: boolean;
  onChangeVolume: (vol: number) => void;
  onToggleMute: () => void;
  ambientMuted?: boolean;
  onToggleAmbientMute?: () => void;
  selectedVoiceId: string;
  voiceChoices: VoiceChoice[];
  onSelectVoice: (voiceId: string) => void;
  autoFollowScroll: boolean;
  pausedByManualScroll: boolean;
  onToggleAutoFollow: () => void;
  onJumpToActiveParagraph: () => void;
  onTogglePlayPause: () => void;
  onStop: () => void;
  onPrevSection: () => void;
  onNextSection: () => void;
  onCloseListenMode: () => void;
  audioError: string | null;
}

const SPEED_OPTIONS = [0.85, 1, 1.15, 1.3, 1.5];

export const ListenModeBar: React.FC<ListenModeBarProps> = ({
  isPlaying,
  isLoadingAudio,
  currentSectionTitle,
  currentSectionIndex,
  totalSections,
  currentSegmentIndex,
  totalSegments,
  activeSegmentText = '',
  speechCharIndex = 0,
  activeVoiceName,
  playbackSpeed,
  onChangeSpeed,
  volume,
  muted,
  onChangeVolume,
  onToggleMute,
  ambientMuted = false,
  onToggleAmbientMute,
  selectedVoiceId,
  voiceChoices,
  onSelectVoice,
  autoFollowScroll,
  pausedByManualScroll,
  onToggleAutoFollow,
  onJumpToActiveParagraph,
  onTogglePlayPause,
  onStop,
  onPrevSection,
  onNextSection,
  onCloseListenMode,
  audioError,
}) => {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const shouldReduceMotion = useReducedMotion();
  const progressRatio = totalSegments > 0 ? (currentSegmentIndex + 1) / totalSegments : 0;

  const {
    totalChunks,
    activeChunkIdx,
    activeChunk,
    relWordStart,
    relWordEnd,
  } = React.useMemo(
    () => getFollowAlongStatus(activeSegmentText, speechCharIndex),
    [activeSegmentText, speechCharIndex]
  );

  return (
    <aside
      aria-label="Article Listen Mode audio controls"
      className="fixed bottom-16 md:bottom-4 left-2 right-2 md:left-1/2 md:-translate-x-1/2 md:max-w-4xl z-30 rounded-2xl border border-[#0F766E]/40 bg-[#06231B]/96 text-[#FFFFFF] shadow-[0_18px_48px_rgba(6,35,27,0.45)] backdrop-blur-md"
    >
      {/* Top thin real progress indicator */}
      <div className="h-[3px] w-full bg-[#FFFFFF]/12 rounded-t-2xl overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-[#10B981] via-[#34D399] to-[#FF6B4A] transition-transform duration-200 origin-left"
          style={{ transform: `scaleX(${Math.max(0.02, progressRatio)})` }}
        />
      </div>

      {/* Expandable Voice, Speed, Ambient & Theme Popover Panel */}
      {settingsOpen && (
        <div className="px-4 py-3.5 border-b border-[#FFFFFF]/12 bg-[#082B21] rounded-t-2xl space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
            <label className="space-y-1 block">
              <span className="text-[11px] font-semibold text-[#A7F3D0] block">
                Narrator Voice
              </span>
              <select
                value={selectedVoiceId}
                onChange={(e) => onSelectVoice(e.target.value)}
                className="w-full min-h-[38px] rounded-lg bg-[#051B15] border border-[#FFFFFF]/20 px-2.5 text-xs text-[#FFFFFF]"
              >
                {voiceChoices.map((voice) => (
                  <option key={voice.id} value={voice.id}>
                    {voice.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="space-y-1">
              <span className="text-[11px] font-semibold text-[#A7F3D0] block">
                Playback Speed
              </span>
              <div className="flex items-center gap-1">
                {SPEED_OPTIONS.map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => onChangeSpeed(spd)}
                    className={`flex-1 min-h-[36px] rounded-lg font-mono text-[11px] font-semibold transition-colors ${
                      playbackSpeed === spd
                        ? 'bg-[#10B981] text-[#052E24]'
                        : 'bg-[#051B15] text-[#E2E8F0] hover:bg-[#0D3D30]'
                    }`}
                  >
                    {spd}x
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] text-[#A7F3D0]">
                <span className="font-semibold">Volume</span>
                <span className="font-mono tabular-nums">
                  {muted ? 'Muted' : `${Math.round(volume * 100)}%`}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleMute}
                  aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                  className="min-h-[36px] min-w-[36px] rounded-lg bg-[#051B15] flex items-center justify-center text-[#E2E8F0] hover:text-[#FFFFFF]"
                >
                  {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={muted ? 0 : volume}
                  onChange={(e) => onChangeVolume(Number(e.target.value))}
                  aria-label="Audio volume"
                  className="w-full accent-[#10B981]"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[#FFFFFF]/10">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onToggleAutoFollow}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                  autoFollowScroll && !pausedByManualScroll
                    ? 'bg-[#10B981]/20 text-[#A7F3D0] border border-[#10B981]/40'
                    : 'bg-[#051B15] text-[#CBD5E1] border border-[#FFFFFF]/15'
                }`}
              >
                <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {pausedByManualScroll
                    ? 'Auto-follow paused (manual scroll)'
                    : autoFollowScroll
                      ? 'Auto-follow active'
                      : 'Auto-follow off'}
                </span>
              </button>

              {onToggleAmbientMute && (
                <button
                  type="button"
                  onClick={onToggleAmbientMute}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                    !ambientMuted
                      ? 'bg-[#10B981]/20 text-[#A7F3D0] border border-[#10B981]/40'
                      : 'bg-[#051B15] text-[#CBD5E1] border border-[#FFFFFF]/15'
                  }`}
                >
                  <Music className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{ambientMuted ? 'Ambience off' : 'Ambience on'}</span>
                </button>
              )}

              <ThemeToggle
                showLabel
                className="!min-h-[34px] !rounded-lg !border-[#FFFFFF]/18 !bg-[#051B15] !text-[#FFFFFF] hover:!bg-[#0D3D30]"
              />
            </div>

            <button
              type="button"
              onClick={onJumpToActiveParagraph}
              className="min-h-[34px] px-3 rounded-lg bg-[#FFFFFF]/12 hover:bg-[#FFFFFF]/22 text-[#FFFFFF] text-xs font-medium"
            >
              Scroll to active line
            </button>
          </div>
        </div>
      )}

      {/* Live Spoken Line Caption Strip (Bible-style current-line mirror even when scrolled near visuals) */}
      {activeChunk?.text && (
        <button
          type="button"
          onClick={onJumpToActiveParagraph}
          title="Jump to active line in article"
          className="w-full text-left px-3 sm:px-4 py-1.5 border-b border-[#FFFFFF]/10 bg-[#051E17] hover:bg-[#082C22] transition-colors flex items-center gap-2.5"
        >
          <span aria-hidden="true" className="inline-flex items-end gap-0.5 h-3.5 shrink-0">
            {[0.55, 1, 0.45, 0.85].map((h, idx) => (
              <motion.span
                key={idx}
                animate={
                  isPlaying && !shouldReduceMotion
                    ? { scaleY: [0.3, h, 0.35] }
                    : { scaleY: isPlaying ? h : 0.35 }
                }
                transition={{
                  duration: 0.52,
                  repeat: isPlaying ? Infinity : 0,
                  delay: idx * 0.09,
                  ease: 'easeInOut',
                }}
                className={`w-0.5 h-full origin-bottom rounded-full ${
                  isPlaying ? 'bg-[#FDE047]' : 'bg-[#5EEAD4]/55'
                }`}
              />
            ))}
          </span>
          <p className="text-xs leading-snug text-[#E2E8F0] line-clamp-2 flex-1">
            <span className="text-[#A7F3D0]">{activeChunk.text.slice(0, relWordStart)}</span>
            {relWordEnd > relWordStart && (
              <mark className="bg-[#FDE047] text-[#051B15] font-semibold rounded px-1 py-0.5 mx-0.5">
                {activeChunk.text.slice(relWordStart, relWordEnd)}
              </mark>
            )}
            <span>{activeChunk.text.slice(relWordEnd)}</span>
          </p>
          <span className="hidden sm:inline font-mono tabular-nums text-[10px] text-[#5EEAD4]/85 shrink-0">
            Line {activeChunkIdx + 1}/{totalChunks}
          </span>
        </button>
      )}

      {/* Main Compact Player Bar (Safe height on mobile <= 15%) */}
      <div className="px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2 sm:gap-4">
        {/* Left: Section & Status */}
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="hidden sm:flex w-9 h-9 rounded-xl bg-[#0E3F31] border border-[#34D399]/30 items-center justify-center shrink-0">
            {isLoadingAudio ? (
              <Loader2 className="w-4 h-4 text-[#5EEAD4] animate-spin" aria-hidden="true" />
            ) : isPlaying ? (
              <span aria-hidden="true" className="inline-flex items-end gap-0.5 h-4">
                {[0.5, 1, 0.6, 0.9].map((h, idx) => (
                  <motion.span
                    key={idx}
                    animate={!shouldReduceMotion ? { scaleY: [0.3, h, 0.35] } : { scaleY: h }}
                    transition={{
                      duration: 0.5,
                      repeat: Infinity,
                      delay: idx * 0.08,
                      ease: 'easeInOut',
                    }}
                    className="w-0.5 h-full origin-bottom rounded-full bg-[#5EEAD4]"
                  />
                ))}
              </span>
            ) : (
              <Headphones className="w-4 h-4 text-[#5EEAD4]" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-mono tabular-nums text-[#A7F3D0] whitespace-nowrap overflow-hidden">
              <span>
                Sec {currentSectionIndex + 1}/{totalSections}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {currentSegmentIndex + 1}/{totalSegments}
              </span>
              {activeChunk?.text && (
                <>
                  <span aria-hidden="true" className="sm:hidden">·</span>
                  <span className="sm:hidden text-[#FDE047]">
                    L{activeChunkIdx + 1}/{totalChunks}
                  </span>
                </>
              )}
              {activeVoiceName && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#5EEAD4] font-semibold truncate">{activeVoiceName}</span>
                </>
              )}
            </div>
            <p className="text-xs sm:text-sm font-semibold truncate text-[#FFFFFF]">
              {audioError || currentSectionTitle}
            </p>
          </div>
        </div>

        {/* Center/Right Controls */}
        <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
          {pausedByManualScroll && (
            <button
              type="button"
              onClick={onJumpToActiveParagraph}
              className="hidden md:inline-flex min-h-[36px] px-2.5 rounded-lg bg-[#10B981]/20 text-[#A7F3D0] text-[11px] font-semibold hover:bg-[#10B981]/30 transition-colors"
            >
              Follow
            </button>
          )}

          <button
            type="button"
            onClick={onPrevSection}
            aria-label="Previous section"
            className="min-h-[40px] min-w-[34px] sm:min-w-[38px] rounded-xl hover:bg-[#FFFFFF]/12 flex items-center justify-center text-[#E2E8F0] transition-colors"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onTogglePlayPause}
            aria-label={isPlaying ? 'Pause narration' : 'Play narration'}
            className="min-h-[40px] px-3 sm:px-3.5 rounded-xl bg-[#FF6B4A] hover:bg-[#E85738] text-[#FFFFFF] font-semibold text-xs inline-flex items-center gap-1.5 transition-colors shadow-sm"
          >
            {isPlaying ? (
              <Pause className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Play className="w-4 h-4" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{isPlaying ? 'Pause' : 'Play'}</span>
          </button>

          <button
            type="button"
            onClick={onStop}
            aria-label="Stop narration"
            className="hidden sm:flex min-h-[40px] min-w-[38px] rounded-xl hover:bg-[#FFFFFF]/12 items-center justify-center text-[#E2E8F0] transition-colors"
          >
            <Square className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onNextSection}
            aria-label="Next section"
            className="min-h-[40px] min-w-[34px] sm:min-w-[38px] rounded-xl hover:bg-[#FFFFFF]/12 flex items-center justify-center text-[#E2E8F0] transition-colors"
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen((prev) => !prev)}
            aria-expanded={settingsOpen}
            aria-label="Audio settings: voice, speed, volume, theme"
            className={`min-h-[40px] px-2.5 rounded-xl flex items-center gap-1 text-xs font-mono font-semibold transition-colors ${
              settingsOpen ? 'bg-[#FFFFFF]/18 text-[#FFFFFF]' : 'hover:bg-[#FFFFFF]/12 text-[#A7F3D0]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{playbackSpeed}x</span>
          </button>

          <button
            type="button"
            onClick={onCloseListenMode}
            aria-label="Exit listen mode bar"
            className="min-h-[40px] min-w-[36px] rounded-xl hover:bg-[#FFFFFF]/12 flex items-center justify-center text-[#CBD5E1] transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </aside>
  );
};
