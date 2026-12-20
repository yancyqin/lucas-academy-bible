import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Home as NativeWelcome } from '../Home';
import type { WelcomeProps } from '../Welcome';

const noop = vi.fn();
function props(overrides: Partial<WelcomeProps> = {}): WelcomeProps {
  return {
    soundEnabled: true, onToggleSound: noop, onBegin: noop,
    practiceMode: false, onTogglePracticeMode: noop, activeTab: 'daily', onSelectTab: noop,
    dailyVerse: {
      date: '2026-12-11', dayOfYear: 345, passageId: 'JHN.11.35', reference: 'John 11:35',
      text: 'Jesus wept.', cache: 'HIT',
      translation: { key: 'WEB', label: 'WEB', id: 206, abbreviation: 'WEB', title: 'World English Bible Classic', copyright: 'Public Domain', promotionalContent: '', youVersionDeepLink: 'https://ebible.org/details.php?id=eng-web', source: 'bundled' },
    },
    dailyLoading: false, dailyError: '', onRetryDaily: noop, onBeginDaily: noop,
    onBeginScrabble: noop, onBeginWordSearch: noop, dailyEnabled: true,
    pickVerseEnabled: true, localTranslationsEnabled: true, translation: 'WEB',
    onSelectTranslation: noop, journeyError: '', translationApiEnabled: false,
    versePicker: {
      books: [{ id: 'JHN', title: 'John', canon: 'new_testament', chapters: [51, 25, 36] }],
      loading: false, error: '', onRetry: noop,
      request: { book: 'JHN', chapter: 3, verse: 16 }, onChangeRequest: noop,
      difficulty: 'normal', onChangeDifficulty: noop, game: 'sequence', onChangeGame: noop,
      onPlay: noop, playError: '', shareUrl: 'https://bible.lucasacademy.org/?passage=JHN.3.16',
    },
    ...overrides,
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 11, 12));
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { configurable: true, value: function (this: HTMLDialogElement) { this.setAttribute('open', ''); } });
  Object.defineProperty(HTMLDialogElement.prototype, 'close', { configurable: true, value: function (this: HTMLDialogElement) { this.removeAttribute('open'); } });
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.clearAllMocks(); });

describe('native home', () => {
  it('shows the complete daily verse with one primary action and keeps secondary controls closed', () => {
    const begin = vi.fn();
    render(<NativeWelcome {...props({ onBeginDaily: begin })} />);
    expect(screen.getByText('Jesus wept.')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Daily Verse' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByText('Remember the Word. Restore the Verse.')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Practice verse' }));
    expect(begin).toHaveBeenCalledOnce();
  });

  it('offers daily difficulty including untimed Practice inside the options sheet', () => {
    const change = vi.fn(); const p = props(); p.versePicker.onChangeDifficulty = change;
    render(<NativeWelcome {...p} />);
    const trigger = screen.getByRole('button', { name: 'Practice options' }); trigger.focus();
    fireEvent.click(trigger);
    const sheet = screen.getByRole('dialog', { name: 'Practice options' });
    expect(within(sheet).queryByRole('combobox', { name: 'Game' })).not.toBeInTheDocument();
    fireEvent.change(within(sheet).getByRole('combobox', { name: 'Difficulty' }), { target: { value: 'practice' } });
    expect(change).toHaveBeenCalledWith('practice');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Done' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('preserves valid verse ranges and moves game selection out of the picker', () => {
    const change = vi.fn(); const p = props({ activeTab: 'verse' }); p.versePicker.onChangeRequest = change;
    render(<NativeWelcome {...p} />);
    expect(screen.getAllByRole('combobox')).toHaveLength(4);
    const through = screen.getByRole('combobox', { name: 'Through' });
    expect(within(through).queryByRole('option', { name: '24' })).not.toBeInTheDocument();
    fireEvent.change(through, { target: { value: '23' } });
    expect(change).toHaveBeenCalledWith({ book: 'JHN', chapter: 3, verse: 16, endVerse: 23 });
    expect(screen.queryByRole('combobox', { name: 'Game' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Practice options' }));
    const sheet = screen.getByRole('dialog');
    expect(within(sheet).getByRole('combobox', { name: 'Game' })).toHaveValue('sequence');
    expect(within(sheet).getByRole('button', { name: 'Copy verse link' })).toBeInTheDocument();
  });

  it('keeps sound and privacy reachable in Settings and switches only between bundled editions', () => {
    const select = vi.fn(); const sound = vi.fn();
    render(<NativeWelcome {...props({ onSelectTranslation: select, onToggleSound: sound })} />);
    fireEvent.click(screen.getByRole('button', { name: 'Switch to Chinese' }));
    expect(select).toHaveBeenCalledWith('CUV');
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    const sheet = screen.getByRole('dialog', { name: 'Settings' });
    fireEvent.click(within(sheet).getByRole('switch', { name: 'Sound' }));
    expect(sound).toHaveBeenCalledOnce();
    expect(within(sheet).getByRole('link', { name: 'Privacy policy' })).toHaveAttribute('href', 'https://lucasacademy.org/privacy#bible-sequence-app');
  });

  it('does not play yesterday’s or another language’s verse while the selection reloads', () => {
    const p = props({ translation: 'CUV' });
    const { rerender } = render(<NativeWelcome {...p} />);
    expect(screen.queryByText('Jesus wept.')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Practice verse' })).toBeDisabled();
    rerender(<NativeWelcome {...props({ dailyVerse: { ...p.dailyVerse!, date: '2026-12-10' } })} />);
    expect(screen.getByRole('button', { name: 'Practice verse' })).toBeDisabled();
  });

  it('preserves licensed editions and Korean in the shared web home', () => {
    const select = vi.fn();
    const { rerender } = render(<NativeWelcome {...props({ translationApiEnabled: true, onSelectTranslation: select })} />);
    fireEvent.click(screen.getByRole('button', { name: 'Bible language and translation' }));
    expect(screen.getByRole('combobox', { name: 'Translation' }).querySelector('option[value="NIV"]')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('combobox', { name: 'Language' }), { target: { value: 'ko' } });
    expect(select).toHaveBeenCalledWith('KLB');
    rerender(<NativeWelcome {...props({ translationApiEnabled: true, translation: 'KLB', onSelectTranslation: select })} />);
    expect(screen.getByRole('combobox', { name: 'Translation' })).toHaveValue('KLB');
    expect(screen.queryByText('KLB · Public domain')).not.toBeInTheDocument();
  });

  it('keeps daily word games accessible through options without adding home tabs', () => {
    const choose = vi.fn(); const play = vi.fn();
    const p = props({ activeTab: 'scrabble', translationApiEnabled: true, onSelectTab: choose, onBeginScrabble: play });
    render(<NativeWelcome {...p} />);
    expect(screen.getAllByRole('tab')).toHaveLength(3);
    expect(screen.getByRole('tab', { name: 'Daily Verse' })).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    expect(play).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Practice options' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Game' }), { target: { value: 'word-search' } });
    expect(choose).toHaveBeenCalledWith('word-search');
  });

  it('displays the required credit for licensed translations', () => {
    render(<NativeWelcome {...props({ translationApiEnabled: true, translation: 'NIV', attribution: {
      abbreviation: 'NIV', title: 'New International Version', copyright: 'Required NIV copyright.',
      sourceLabel: 'YouVersion', sourceUrl: 'https://www.bible.com/',
    } })} />);
    expect(screen.getByText(/Required NIV copyright/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'YouVersion' })).toHaveAttribute('href', 'https://www.bible.com/');
    expect(screen.queryByText('NIV · Public domain')).not.toBeInTheDocument();
  });
});
