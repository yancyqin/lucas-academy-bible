import { useEffect, useReducer, useRef, useState } from 'react';
import type { BuiltLevel } from '../game/build';
import { initRecall, recallReducer } from '../game/recall';
import type { SoundEngine } from '../audio/sound';
import type { Narrator } from '../audio/speech';
import { Hearts } from './Hearts';
import { Tile } from './Tile';
import { joinChunks } from '../game/chunk';

interface RecallPhaseProps {
  level: BuiltLevel;
  sound: SoundEngine;
  announce: (msg: string, assertive?: boolean) => void;
  /** Level cleared: reports mistakes + hearts remaining (for the run score). */
  onComplete: (mistakes: number, hearts: number) => void;
  /** Ran out of hearts — the run ends. */
  onFail: () => void;
  modeLabel?: string;
  practiceMode?: boolean;
  /** Use the browser's matching-language voice for a short win phrase. */
  narrator?: Narrator;
  voiceEnabled?: boolean;
}

export function RecallPhase({
  level,
  sound,
  announce,
  onComplete,
  onFail,
  modeLabel,
  practiceMode = false,
}: RecallPhaseProps) {
  const [state, dispatch] = useReducer(recallReducer, level, initRecall);
  const [wrongId, setWrongId] = useState<string | null>(null);
  const [heartLossSeq, setHeartLossSeq] = useState(0);
  const resolved = useRef(false);
  const wrongTimer = useRef<number | undefined>(undefined);

  // Challenge timer: you get twice the memorize (prep) time to rebuild. When it
  // runs out you bleed ¼ heart every 1.5s until the level is done or hearts hit 0.
  const timeBudget = Math.max(1, level.memorizeSeconds * 2);
  const [timeLeft, setTimeLeft] = useState(timeBudget);

  // Warm the note clips the moment recall opens — narration has just stopped,
  // and on iOS the first clip after speech synthesis is otherwise swallowed.
  // This covers the automatic timer transition (which has no tap of its own):
  // notes unlocked by an earlier gesture re-warm silently; on a still-locked
  // fresh session it quietly no-ops and the first in-gesture tap unlocks the
  // note itself.
  useEffect(() => {
    sound.primeCorrectAudio();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const section = state.level.sections[state.sectionIndex];
  const singleWord = level.sections.every((s) => s.correct.every((c) => !c.includes(' ')));
  const hearts = level.hearts;
  const remainingSlots = section.correct.length - state.placed.length;
  const overtime =
    !practiceMode && timeLeft <= 0 && state.status === 'playing';

  // React to game events: sound, heart/tile effects, and screen-reader announcements.
  useEffect(() => {
    const ev = state.lastEvent;
    if (!ev) return;
    switch (ev.kind) {
      case 'correct':
        // Played synchronously inside the tap gesture for mobile reliability.
        break;
      case 'wrong': {
        if (ev.belongsToVerse) {
          announce('Right word, but out of order. Half a heart lost.', true);
        } else {
          announce('That word is not in the verse. One heart lost.', true);
        }
        break;
      }
      case 'section-advance':
        sound.playSection();
        announce(
          `Verse complete. Now verse ${ev.sectionIndex + 1} of ${state.level.sections.length}.`,
        );
        break;
      case 'undo':
        sound.playClick();
        break;
      case 'drain':
        sound.playHeartDrain();
        setHeartLossSeq((seq) => seq + 1);
        break;
      case 'failed':
        if (ev.cause === 'drain') {
          sound.playHeartDrain();
          setHeartLossSeq((seq) => seq + 1);
        }
        announce('Out of hearts. The run is over.', true);
        break;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.eventSeq]);

  // Challenge countdown (1s tick). Stops once the level resolves.
  useEffect(() => {
    if (practiceMode || state.status !== 'playing') return undefined;
    const id = window.setInterval(() => setTimeLeft((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(id);
  }, [practiceMode, state.status]);

  // Overtime: once the clock hits zero, bleed ¼ heart every 1.5s.
  useEffect(() => {
    if (!overtime) return undefined;
    announce('Time is up. Rebuild quickly — you are losing hearts.', true);
    const id = window.setInterval(() => dispatch({ type: 'drain', amount: 0.25 }), 1500);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [overtime]);

  // Failure keeps its damage feedback; success resolves in the final tap,
  // without rendering a finished board or waiting for an effect/timer.
  useEffect(() => {
    if (resolved.current) return;
    if (state.status === 'failed') {
      resolved.current = true;
      const id = window.setTimeout(() => onFail(), 700);
      return () => window.clearTimeout(id);
    }
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.status]);

  useEffect(() => () => window.clearTimeout(wrongTimer.current), []);

  const select = (id: string) => {
    if (resolved.current || state.status !== 'playing') return;
    sound.resume();
    const tile = state.bank.find((candidate) => candidate.id === id);
    const isWrong = tile !== undefined && tile.text !== section.correct[state.placed.length];
    if (isWrong) {
      // Keep damage audio inside the user gesture for reliable mobile playback.
      sound.playWrong();
      navigator.vibrate?.(55);
      setHeartLossSeq((seq) => seq + 1);
      setWrongId(id);
      window.clearTimeout(wrongTimer.current);
      wrongTimer.current = window.setTimeout(() => setWrongId(null), 480);
    } else if (tile) {
      // Play the correct chime INSIDE the tap gesture too (same reliable path as
      // the damage cue) — a deferred effect drops the first note on mobile after
      // narration. A tap that finishes a section defers to its section/complete
      // cue in the event effect instead.
      const finishesSection = state.placed.length + 1 >= section.correct.length;
      if (!finishesSection) sound.playCorrect(state.placed.length + 1);
      else if (state.sectionIndex === level.sections.length - 1) sound.playComplete();
    }
    const action = { type: 'select', tileId: id } as const;
    const next = recallReducer(state, action);
    if (next.status === 'complete') {
      resolved.current = true;
      onComplete(next.mistakes, next.hearts);
      announce('Passage restored! Level complete.', true);
      return;
    }
    dispatch(action);
  };

  return (
    <div className="stage stage--recall" role="region" aria-label={`Rebuild ${level.reference}`}>
      <div className="recall">
        <div className="recall__top">
          <span className="eyebrow">{modeLabel ?? `Level ${level.level}`} · Recall</span>
          <span style={{ display: 'inline-flex', gap: 12, alignItems: 'center' }}>
            {level.sectioned && <span className="recall__sectionlabel">{section.label}</span>}
            <Hearts total={hearts} remaining={state.hearts} lossSeq={heartLossSeq} />
          </span>
        </div>

        <p className="reference" style={{ display: 'block' }}>
          {level.reference}
        </p>

        {practiceMode ? (
          <div className="memo memo--practice memo--practice-recall" role="status">
            <span className="memo__practice-mark" aria-hidden="true">∞</span>
            <span className="memo__practice-label">Practice Mode · No timer</span>
          </div>
        ) : (
          <div
            className={`memo ${overtime ? 'memo--urgent' : timeLeft / timeBudget <= 0.25 ? 'memo--urgent' : ''}`}
            role="timer"
            aria-label={overtime ? 'Time is up, hearts draining' : `${timeLeft} seconds left`}
          >
            <div className="memo__track">
              <div
                className="memo__fill"
                style={{ width: `${Math.max(0, Math.min(1, timeLeft / timeBudget)) * 100}%` }}
              />
            </div>
            <span className="memo__digits" aria-hidden="true">
              {overtime ? "Time's up!" : `${Math.floor(timeLeft / 60)}:${String(timeLeft % 60).padStart(2, '0')}`}
            </span>
          </div>
        )}

        {/* Answer area — assembled sequence, always visible above the bank. */}
        <div className="answer" aria-label="Assembled passage so far" aria-live="off">
          {state.completedSections.length > 0 && (
            <p className="answer__prior">{joinChunks(state.completedSections)}</p>
          )}
          <div className="answer__tiles">
            {state.placed.length === 0 && remainingSlots > 0 && level.hintLevel !== 'slots' && (
              <span className="answer__placeholder">Tap the first word&hellip;</span>
            )}
            {state.placed.map((t) => (
              <span key={t.id} className="placed-tile">
                {t.text}
              </span>
            ))}
            {level.hintLevel === 'slots' &&
              Array.from({ length: remainingSlots }, (_, i) => (
                <span key={`slot-${i}`} className={`slot ${i === 0 ? 'slot--next' : ''}`}>
                  {state.placed.length + i + 1}
                </span>
              ))}
          </div>
          {level.hintLevel === 'count' && (
            <p className="progress-caption" style={{ marginTop: 10, color: 'var(--on-navy-soft)' }}>
              {state.placed.length} of {section.correct.length} placed
            </p>
          )}
        </div>

        {/* Tile bank */}
        <div className="bank" role="group" aria-label="Word tiles — choose the next one in the passage">
          {state.bank.map((t) => (
            <Tile key={t.id} tile={t} wrong={wrongId === t.id} onSelect={select} singleWord={singleWord} />
          ))}
        </div>

      </div>
    </div>
  );
}
