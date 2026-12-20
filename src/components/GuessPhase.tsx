import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { SoundEngine } from '../audio/sound';
import { splitToken, tallyGuesses, type GuessGame } from '../game/guess';

interface GuessPhaseProps {
  game: GuessGame;
  reference: string;
  /** Show the screen's own words in Chinese (the passage is Chinese). */
  chinese: boolean;
  sound: SoundEngine;
  announce: (message: string, assertive?: boolean) => void;
  onComplete: (mistakes: number) => void;
}

const TEXT = {
  en: {
    eyebrow: { words: 'Guess the Next Word', letters: 'Guess the Letters' },
    progress: {
      words: (n: number, total: number) => `Word ${n} of ${total}`,
      letters: (n: number, total: number) => `Letter ${n} of ${total}`,
    },
    prompt: { words: 'Which word comes next?', letters: 'Which letter is missing?' },
    choices: 'Choices',
    wrong: 'Not that one. Try again.',
    done: { words: 'You guessed the whole passage!', letters: 'Every word is complete!' },
    option: (o: string) => `Choice: ${o}`,
  },
  zh: {
    eyebrow: { words: '猜下一个词', letters: '猜字' },
    progress: {
      words: (n: number, total: number) => `第 ${n} 个词，共 ${total} 个`,
      letters: (n: number, total: number) => `第 ${n} 个字，共 ${total} 个`,
    },
    prompt: { words: '根据前面的词，下一个词是什么？', letters: '这个词缺的字是什么？' },
    choices: '选项',
    wrong: '不是这个，再猜一次。',
    done: { words: '整段经文猜完了！', letters: '每个词都补全了！' },
    option: (o: string) => `选项：${o}`,
  },
};

/** Colour class for a word or letter by how many tries it took. */
function heat(tries: number): string {
  if (tries <= 1) return 'guess-heat--first';
  if (tries === 2) return 'guess-heat--second';
  return 'guess-heat--more';
}

export function GuessPhase({
  game,
  reference,
  chinese,
  sound,
  announce,
  onComplete,
}: GuessPhaseProps) {
  const t = chinese ? TEXT.zh : TEXT.en;
  const kind = game.kind;
  const [stepIndex, setStepIndex] = useState(0);
  const [unitIndex, setUnitIndex] = useState(0);
  const [tries, setTries] = useState<number[]>([]);
  const [missed, setMissed] = useState<string[]>([]);
  const [shaking, setShaking] = useState<string | null>(null);
  const shakeTimer = useRef<number | undefined>(undefined);
  const streak = useRef(0);
  const resolved = useRef(false);
  const verseRef = useRef<HTMLParagraphElement>(null);
  const blankRef = useRef<HTMLSpanElement>(null);

  // Where each step's units start in the flat list of tries.
  const offsets: number[] = [];
  let totalUnits = 0;
  for (const s of game.steps) {
    offsets.push(totalUnits);
    totalUnits += s.units.length;
  }
  const step = game.steps[stepIndex];
  const unit = step ? step.units[unitIndex] : null;
  const shownTokens = step ? step.tokenIndex : game.tokens.length;
  const stepByToken = new Map(game.steps.map((s, i) => [s.tokenIndex, i]));
  const given = new Set(game.given);

  useEffect(() => () => window.clearTimeout(shakeTimer.current), []);

  // Only the growing passage scrolls. The heading and choices stay in place.
  useLayoutEffect(() => {
    const verse = verseRef.current;
    const blank = blankRef.current;
    if (!verse || !blank) return;
    const overflow = blank.getBoundingClientRect().bottom - (verse.getBoundingClientRect().bottom - 8);
    if (overflow > 0) verse.scrollTop += overflow;
  }, [stepIndex]);

  const choose = (value: string) => {
    if (resolved.current || !step || !unit || missed.includes(value)) return;
    sound.resume();
    if (value !== unit.answer) {
      streak.current = 0;
      sound.playWrong();
      navigator.vibrate?.(35);
      setMissed((list) => [...list, value]);
      setShaking(value);
      window.clearTimeout(shakeTimer.current);
      shakeTimer.current = window.setTimeout(() => setShaking(null), 420);
      announce(t.wrong, true);
      return;
    }
    const used = missed.length + 1;
    const finishesGame = unitIndex + 1 === step.units.length && stepIndex + 1 === game.steps.length;
    if (finishesGame) {
      // The parent swaps straight to the success screen. Never render a
      // completed guessing board, even for one commit before that swap.
      resolved.current = true;
      const tally = tallyGuesses([...tries, used]);
      onComplete(tally.guesses - tally.units);
      sound.playComplete();
      announce(t.done[kind], true);
      return;
    }
    streak.current = used === 1 ? streak.current + 1 : 1;
    setTries((list) => [...list, used]);
    setMissed([]);
    setShaking(null);
    if (unitIndex + 1 < step.units.length) {
      setUnitIndex(unitIndex + 1);
      sound.playCorrect(Math.min(streak.current, 6));
      return;
    }
    setUnitIndex(0);
    setStepIndex(stepIndex + 1);
    sound.playCorrect(Math.min(streak.current, 6));
    announce(step.word);
  };

  // On a laptop, 1–4 pick a choice, and typing a letter picks the choice that is that letter.
  const chooseRef = useRef(choose);
  chooseRef.current = choose;
  const unitRef = useRef(unit);
  unitRef.current = unit;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const options = unitRef.current?.options ?? [];
      const key = event.key.toLocaleLowerCase();
      const option = /^[1-9]$/.test(key)
        ? options[Number(key) - 1]
        : kind === 'letters'
          ? options.find((o) => o.toLocaleLowerCase() === key)
          : undefined;
      if (option) {
        event.preventDefault();
        chooseRef.current(option);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [kind]);

  /** A guessed word or letter, coloured by its tries. */
  const colored = (text: string, n: number, letter: boolean, key: string) => (
    <span key={key} className={`${letter ? 'guess-letter' : 'guess-word'} ${heat(n)}`}>{text}</span>
  );

  const renderShown = (token: string, index: number) => {
    const s = stepByToken.get(index);
    const { lead, word, trail } = splitToken(token);
    if (s === undefined) {
      if (!given.has(index)) return <Fragment key={index}><span>{token}</span>{game.separator}</Fragment>;
      return (
        <Fragment key={index}>
          <span>{lead}<span className="guess-word guess-word--given">{word}</span>{trail}</span>
          {game.separator}
        </Fragment>
      );
    }
    const st = game.steps[s];
    const body =
      kind === 'words'
        ? colored(st.word, tries[offsets[s]], false, 'w')
        : (
          <span className="guess-word guess-word--plain">
            {st.shown}
            {st.units.map((u, i) => colored(u.answer, tries[offsets[s] + i], true, `l${i}`))}
          </span>
        );
    return <Fragment key={index}><span>{lead}{body}{trail}</span>{game.separator}</Fragment>;
  };

  const renderCurrent = () => {
    if (!step) return null;
    const { lead } = splitToken(game.tokens[step.tokenIndex]);
    if (kind === 'words') {
      return (
        <span className="guess__blank" aria-label={t.prompt.words} ref={blankRef}>
          {lead}
          <span className="guess__blank-slot">?</span>
        </span>
      );
    }
    return (
      <span className="guess__blank" aria-label={t.prompt.letters} ref={blankRef}>
        {lead}
        <span className="guess-word guess-word--current">
          {step.shown}
          {step.units.map((u, i) =>
            i < unitIndex ? (
              colored(u.answer, tries[offsets[stepIndex] + i], true, `g${i}`)
            ) : (
              <span key={`s${i}`} className={`guess__slot ${i === unitIndex ? 'guess__slot--current' : ''}`}>
                {'\u00a0'}
              </span>
            ),
          )}
        </span>
      </span>
    );
  };

  const passage = (
    <p
      ref={verseRef}
      className={`guess__verse scripture ${chinese ? 'guess__verse--cjk' : ''}`}
      aria-label={t.prompt[kind]}
    >
      {game.tokens.slice(0, shownTokens).map(renderShown)}
      {renderCurrent()}
    </p>
  );

  return (
    <main
      className="stage stage--fit stage--guess"
      role="region"
      aria-label={`${t.eyebrow[kind]}: ${reference}`}
    >
      <div className="card guess">
        <div className="guess__heading">
          <div>
            <p className="eyebrow">{t.eyebrow[kind]}</p>
            <h1 className="guess__reference">{reference}</h1>
          </div>
          <span className="guess__progress" aria-label={t.progress[kind](tries.length + 1, totalUnits)}>
            {tries.length + 1} / {totalUnits}
          </span>
        </div>

        {passage}

        {step && unit && (
          <section className="guess__play" aria-label={t.prompt[kind]}>
            <div
              className={`guess__options ${kind === 'letters' ? 'guess__options--letters' : ''}`}
              role="group"
              aria-label={t.choices}
            >
              {unit.options.map((option) => {
                const out = missed.includes(option);
                return (
                  <button
                    key={`${stepIndex}-${unitIndex}-${option}`}
                    type="button"
                    className={`guess-option ${out ? 'guess-option--out' : ''} ${
                      shaking === option ? 'guess-option--wrong' : ''
                    }`}
                    onClick={() => choose(option)}
                    disabled={out}
                    aria-label={t.option(option)}
                  >
                    {option}
                  </button>
                );
              })}
            </div>
          </section>
        )}

      </div>
    </main>
  );
}
