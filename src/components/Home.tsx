import { useEffect, useId, useRef, useState } from 'react';
import type { WelcomeProps, WelcomeTab } from './Welcome';
import { BookMark } from './icons';
import { APP_NAME, APP_VERSION } from '../build-config';
import { chapterVerses, findBook } from '../books';
import { MAX_VERSE_SPAN } from '../verse-request';
import { TOTAL_LEVELS } from '../game/levels';
import { VERSE_DIFFICULTIES, VERSE_MODES } from '../game/verse-modes';
import { currentDailyDate } from '../daily';
import { openExternalLink } from '../platform';
import type { VerseGame } from '../verse-request';
import { TRANSLATIONS, type BibleLanguage } from '../translation-config';
import { BibleAttribution } from './BibleAttribution';

const TABS: { key: WelcomeTab; label: string }[] = [
  { key: 'daily', label: 'Daily Verse' },
  { key: 'verse', label: 'Pick a Verse' },
  { key: 'journey', label: 'Challenge' },
];
const GAMES: { key: VerseGame; label: string }[] = [
  { key: 'sequence', label: 'Rebuild' },
  { key: 'letters', label: 'Guess Letters' },
  { key: 'words', label: 'Next Word' },
];

/** A single-screen home. Advanced choices live in a sheet, beside their task. */
export function Home(props: WelcomeProps) {
  const {
    activeTab, onSelectTab, translation, onSelectTranslation, versePicker: picker,
    dailyVerse, dailyLoading, dailyError, onRetryDaily, onBeginDaily,
    onBegin, journeyError, practiceMode, onTogglePracticeMode,
    soundEnabled, onToggleSound, translationApiEnabled, attribution,
    onBeginScrabble, onBeginWordSearch,
  } = props;
  const [sheet, setSheet] = useState<'settings' | 'options' | 'language' | null>(null);
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'manual'>('idle');
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const language = TRANSLATIONS[translation].language;
  const chinese = language === 'zh';
  const dailyTab = activeTab === 'daily' || activeTab === 'scrabble' || activeTab === 'word-search';
  const selectedTab = dailyTab ? 'daily' : activeTab;
  const languageNames: Record<BibleLanguage, string> = { en: 'English', zh: '中文', ko: '한국어' };
  const translations = Object.values(TRANSLATIONS).filter((edition) =>
    edition.language === language && (translationApiEnabled || !edition.requiresApi),
  );
  const book = picker.books ? findBook(picker.books, picker.request.book) : undefined;
  const verses = book ? chapterVerses(book, picker.request.chapter) : [];
  const through = verses.filter((verse) => verse > picker.request.verse && verse - picker.request.verse < MAX_VERSE_SPAN);
  const pickReady = !!book && !picker.loading;
  const dailyReady = !!dailyVerse && dailyVerse.translation.key === translation && dailyVerse.date === currentDailyDate();
  const date = dailyReady ? new Date(`${dailyVerse.date}T12:00:00`) : new Date();
  const problem = dailyTab ? dailyError : activeTab === 'verse' ? picker.playError || picker.error : journeyError;
  const canStart = dailyTab ? dailyReady && !dailyLoading : activeTab === 'verse' ? pickReady : true;

  useEffect(() => {
    if (!sheet) return;
    const element = dialog.current;
    const previous = document.activeElement;
    if (element) {
      if (typeof element.showModal === 'function') element.showModal();
      else element.setAttribute('open', '');
      element.querySelector<HTMLElement>('button, select, input, a')?.focus();
    }
    return () => {
      if (typeof element?.close === 'function') element.close();
      else element?.removeAttribute('open');
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, [sheet]);

  useEffect(() => setCopyState('idle'), [picker.shareUrl]);

  const start = () => {
    if (dailyTab) {
      if (dailyError) onRetryDaily();
      else if (activeTab === 'scrabble') onBeginScrabble();
      else if (activeTab === 'word-search') onBeginWordSearch();
      else onBeginDaily();
    } else if (activeTab === 'verse') picker.onPlay();
    else onBegin();
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(picker.shareUrl);
      setCopyState('copied');
    } catch {
      setCopyState('manual');
    }
  };

  const optionsLabel = activeTab === 'journey'
    ? practiceMode ? 'No timer' : 'Timed challenge'
    : dailyTab
      ? translationApiEnabled
        ? activeTab === 'scrabble' ? 'Daily Scrabble' : activeTab === 'word-search' ? 'Word Search' : 'Rebuild'
        : VERSE_MODES[picker.difficulty].label
      : `${GAMES.find((game) => game.key === picker.game)?.label}${picker.game === 'sequence' ? ` · ${VERSE_MODES[picker.difficulty].label}` : ''}`;

  return (
    <main className="home" aria-label="Welcome">
      <header className="home__header">
        <h1><span className="home__mark"><BookMark /></span>{APP_NAME}</h1>
        <div className="home__tools">
          <button className="home__language" type="button" onClick={() => translationApiEnabled ? setSheet('language') : onSelectTranslation(chinese ? 'WEB' : 'CUV')} aria-label={translationApiEnabled ? 'Bible language and translation' : chinese ? 'Switch to English' : 'Switch to Chinese'}>
            {translationApiEnabled ? language === 'en' ? 'EN' : language === 'zh' ? '中' : '한' : chinese ? 'EN' : '中文'}
          </button>
          <button className="home__settings" type="button" aria-label="Settings" onClick={() => setSheet('settings')}>
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <path d="M4 7h16M4 17h16" /><circle cx="9" cy="7" r="3" fill="currentColor" /><circle cx="15" cy="17" r="3" fill="currentColor" />
            </svg>
          </button>
        </div>
      </header>

      <nav className="home__tabs" role="tablist" aria-label="Choose a game">
        {TABS.map((tab, index) => (
          <button key={tab.key} id={`home-tab-${tab.key}`} role="tab" type="button" aria-selected={selectedTab === tab.key} aria-controls="home-panel" tabIndex={selectedTab === tab.key ? 0 : -1}
            onClick={() => onSelectTab(tab.key)}
            onKeyDown={(event) => {
              const next = event.key === 'ArrowRight' ? (index + 1) % TABS.length : event.key === 'ArrowLeft' ? (index + TABS.length - 1) % TABS.length : event.key === 'Home' ? 0 : event.key === 'End' ? TABS.length - 1 : -1;
              if (next < 0) return;
              event.preventDefault();
              onSelectTab(TABS[next].key);
              document.getElementById(`home-tab-${TABS[next].key}`)?.focus();
            }}>
            {tab.label}
          </button>
        ))}
      </nav>

      <section id="home-panel" className="home__content" role="tabpanel" aria-labelledby={`home-tab-${selectedTab}`} aria-busy={dailyTab ? dailyLoading : activeTab === 'verse' ? picker.loading : false}>
        {dailyTab ? (
          <div className="home__daily" aria-live="polite">
            <p className="home__date">{date.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}</p>
            {dailyReady ? <>
              <blockquote lang={chinese ? 'zh-Hans' : language}>{dailyVerse.text}</blockquote>
              <h2>{dailyVerse.reference}</h2>
            </> : <p className="home__muted">{dailyError ? 'Verse unavailable' : 'Loading…'}</p>}
          </div>
        ) : activeTab === 'verse' ? (
          <div className="home__picker">
            <label className="home-field home-field--book">Book
              <select value={picker.request.book} disabled={!pickReady} onChange={(event) => picker.onChangeRequest({ book: event.target.value, chapter: 1, verse: 1 })}>
                {picker.books?.map((entry) => <option key={entry.id} value={entry.id}>{entry.title}</option>)}
              </select>
            </label>
            <label className="home-field">Chapter
              <select value={picker.request.chapter} disabled={!pickReady} onChange={(event) => picker.onChangeRequest({ book: picker.request.book, chapter: Number(event.target.value), verse: 1 })}>
                {book?.chapters.map((_, index) => <option key={index + 1} value={index + 1}>{index + 1}</option>)}
              </select>
            </label>
            <label className="home-field">Verse
              <select value={picker.request.verse} disabled={!pickReady} onChange={(event) => picker.onChangeRequest({ book: picker.request.book, chapter: picker.request.chapter, verse: Number(event.target.value) })}>
                {verses.map((verse) => <option key={verse} value={verse}>{verse}</option>)}
              </select>
            </label>
            <label className="home-field">Through
              <select value={picker.request.endVerse ?? picker.request.verse} disabled={!pickReady || !through.length} onChange={(event) => {
                const end = Number(event.target.value);
                picker.onChangeRequest({ book: picker.request.book, chapter: picker.request.chapter, verse: picker.request.verse, ...(end > picker.request.verse ? { endVerse: end } : {}) });
              }}>
                <option value={picker.request.verse}>—</option>
                {through.map((verse) => <option key={verse} value={verse}>{verse}</option>)}
              </select>
            </label>
            {!pickReady && <p className="home__muted home-field--book">{picker.error ? <button type="button" onClick={picker.onRetry}>Retry</button> : 'Loading…'}</p>}
          </div>
        ) : (
          <div className="home__challenge">
            <span aria-hidden="true">{TOTAL_LEVELS}</span>
            <h2>levels</h2>
          </div>
        )}
        {problem && <p className="home__error" role="alert">{problem}</p>}
      </section>

      <footer className="home__actions">
        <button type="button" className="home__options" aria-label="Practice options" onClick={() => setSheet('options')}>
          {optionsLabel}<span aria-hidden="true">⌄</span>
        </button>
        <button type="button" className="home__start" onClick={start} disabled={!canStart && !(dailyTab && !!dailyError)}>
          {dailyTab ? dailyError ? 'Retry' : activeTab === 'daily' ? 'Practice verse' : 'Play' : activeTab === 'verse' ? 'Start' : 'Begin challenge'}
          <span aria-hidden="true">→</span>
        </button>
        {TRANSLATIONS[translation].requiresApi
          ? attribution && <BibleAttribution attributions={[attribution]} />
          : <p className="home__edition">{translation} · Public domain</p>}
      </footer>

      <dialog ref={dialog} className="home-sheet" aria-modal="true" aria-labelledby={titleId} onCancel={(event) => { event.preventDefault(); setSheet(null); }} onClick={(event) => { if (event.target === dialog.current) setSheet(null); }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') { event.preventDefault(); setSheet(null); return; }
          if (event.key !== 'Tab') return;
          const controls = dialog.current?.querySelectorAll<HTMLElement>('button, select, input, a');
          if (!controls?.length) return;
          const first = controls[0]; const last = controls[controls.length - 1];
          if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
          else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
        }}>
        <div className="home-sheet__body" onClick={(event) => event.stopPropagation()}>
          <header><h2 id={titleId}>{sheet === 'settings' ? 'Settings' : sheet === 'language' ? 'Bible edition' : 'Practice options'}</h2><button type="button" onClick={() => setSheet(null)}>Done</button></header>
          {sheet === 'settings' ? <>
            <label className="home-sheet__switch">Sound<input type="checkbox" role="switch" checked={soundEnabled} onChange={onToggleSound} /></label>
            <a href="https://lucasacademy.org/privacy#bible-sequence-app" target="_blank" rel="noreferrer" onClick={openExternalLink}>Privacy policy <span aria-hidden="true">↗</span></a>
            <a href="https://lucasacademy.org/contact" target="_blank" rel="noreferrer" onClick={openExternalLink}>Help &amp; contact <span aria-hidden="true">↗</span></a>
            <a href={attribution?.sourceUrl || `https://ebible.org/details.php?id=${chinese ? 'cmn-cu89s' : 'eng-web'}`} target="_blank" rel="noreferrer" onClick={openExternalLink}>Scripture source <span aria-hidden="true">↗</span></a>
            <p className="home__muted">Lucas Academy · {APP_VERSION}</p>
          </> : sheet === 'language' ? <>
            <label className="home-field">Language<select value={language} onChange={(event) => onSelectTranslation(event.target.value === 'zh' ? 'CUV' : event.target.value === 'ko' ? 'KLB' : 'WEB')}>
              {(['en', 'zh', 'ko'] as const).filter((key) => translationApiEnabled || key !== 'ko').map((key) => <option key={key} value={key}>{languageNames[key]}</option>)}
            </select></label>
            <label className="home-field">Translation<select value={translation} onChange={(event) => onSelectTranslation(event.target.value as typeof translation)}>
              {translations.map((edition) => <option key={edition.key} value={edition.key}>{edition.label} — {edition.name}</option>)}
            </select></label>
          </> : activeTab === 'journey' ? (
            <label className="home-sheet__switch">No timer<input type="checkbox" role="switch" checked={practiceMode} onChange={onTogglePracticeMode} /></label>
          ) : <>
            {activeTab === 'verse' && <label className="home-field">Game<select value={picker.game} onChange={(event) => picker.onChangeGame(event.target.value as VerseGame)}>
              {GAMES.map((game) => <option key={game.key} value={game.key}>{game.label}</option>)}
            </select></label>}
            {dailyTab && translationApiEnabled && <label className="home-field">Game<select value={activeTab} onChange={(event) => onSelectTab(event.target.value as WelcomeTab)}>
              <option value="daily">Rebuild</option><option value="scrabble">Daily Scrabble</option><option value="word-search">Word Search</option>
            </select></label>}
            {((dailyTab && !translationApiEnabled) || (activeTab === 'verse' && picker.game === 'sequence')) && <label className="home-field">Difficulty<select value={picker.difficulty} onChange={(event) => picker.onChangeDifficulty(event.target.value as typeof picker.difficulty)}>
              {VERSE_DIFFICULTIES.map((difficulty) => <option key={difficulty} value={difficulty}>{VERSE_MODES[difficulty].label}</option>)}
            </select></label>}
            {activeTab === 'verse' && <button className="home-sheet__copy" type="button" onClick={copyLink}>{copyState === 'copied' ? 'Link copied' : 'Copy verse link'}</button>}
            {copyState === 'manual' && <input aria-label="Verse link" value={picker.shareUrl} readOnly onFocus={(event) => event.currentTarget.select()} />}
          </>}
        </div>
      </dialog>
    </main>
  );
}
