import { useEffect, useRef, useState } from 'react';
import type { SoundEngine } from '../audio/sound';
import { downloadCertificate } from '../game/certificate';
import { DownloadIcon } from './icons';
import { ShareButton } from './ShareButton';

interface FinalCelebrationProps {
  pass: boolean;
  /** Highest level fully passed; null if the player cleared none. */
  certLevel: number | null;
  clearedCount: number;
  scorePercent: number;
  reference: string;
  practiceMode: boolean;
  soundEnabled: boolean;
  sound: SoundEngine;
  onPlayAgain: () => void;
  onHome: () => void;
}

export function FinalCelebration({
  pass,
  certLevel,
  clearedCount,
  scorePercent,
  reference,
  practiceMode,
  soundEnabled,
  sound,
  onPlayAgain,
  onHome,
}: FinalCelebrationProps) {
  const played = useRef(false);
  const [awarded] = useState(() => {
    const d = new Date();
    const date = d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    return `${date} · ${time}`;
  });

  const hasCert = certLevel !== null;

  useEffect(() => {
    if (played.current) return;
    played.current = true;
    if (!soundEnabled) return;
    sound.resume();
    if (pass) sound.playFinale();
    else if (hasCert) sound.playComplete();
  }, [soundEnabled, pass, hasCert, sound]);

  // Cleared nothing (failed the very first level) — no certificate to award.
  if (!hasCert) {
    return (
      <div className="stage stage--fit stage--complete" role="region" aria-label="Run over">
        <div className="card center-col result-panel">
          <p className="eyebrow">Out of hearts</p>
          <h1 className="title-xl" style={{ fontSize: 'clamp(1.8rem, 6vw, 2.6rem)' }}>
            So close — try again!
          </h1>
          <p className="lede" style={{ textAlign: 'center' }}>
            Clear a level to earn your certificate.
          </p>
          <div className="btn-row result-actions">
            <button type="button" className="btn btn--primary" onClick={onPlayAgain}>
              Play again
            </button>
            <button type="button" className="btn btn--ghost" onClick={onHome}>
              Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  const levelWord = clearedCount === 1 ? 'level' : 'levels';
  const verdict = practiceMode
    ? pass
      ? 'Practice Mode · Full challenge complete'
      : 'Practice Mode'
    : pass
      ? 'Full challenge complete'
      : '';

  return (
    <div className="stage stage--fit stage--complete" role="region" aria-label="Certificate">
      <div className="card center-col result-panel result-panel--certificate">
        <p className="eyebrow verdict">
          {verdict || 'Certificate earned'}
        </p>
        <h1 className="cert__level">Level {certLevel}</h1>
        {reference && <p className="reference">{reference}</p>}

        <div className="result-panel__metrics">
          <div className="stat">
            <div className="stat__num">{scorePercent}%</div>
            <div className="stat__label">hearts kept</div>
          </div>
          <div className="stat">
            <div className="stat__num">{clearedCount}</div>
            <div className="stat__label">{levelWord} cleared</div>
          </div>
        </div>

        <div className="btn-row result-actions result-actions--certificate">
          <ShareButton text={`Challenge · Level ${certLevel} · ${clearedCount} ${levelWord} cleared · ${scorePercent}% hearts kept${practiceMode ? ' · Practice Mode' : ''}${reference ? `\n${reference}` : ''}`} />
          <button
            type="button"
            className="btn btn--ghost"
            aria-label="Save certificate"
            onClick={() =>
              downloadCertificate({
                pass,
                certLevel: certLevel as number,
                clearedCount,
                scorePercent,
                reference,
                awarded,
                practiceMode,
              })
            }
          >
            <span aria-hidden="true" style={{ display: 'inline-flex' }}>
              <DownloadIcon />
            </span>
            Save
          </button>
          <button type="button" className="btn btn--primary" onClick={onPlayAgain}>
            Play again
          </button>
          <button type="button" className="btn btn--quiet" onClick={onHome}>
            Home
          </button>
        </div>
      </div>
    </div>
  );
}
