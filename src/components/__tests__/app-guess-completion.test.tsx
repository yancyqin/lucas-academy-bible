import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../audio/speech', () => ({
  narrator: { supported: true, speak: vi.fn(), stop: vi.fn() },
}));

import App from '../../App';
import { narrator } from '../../audio/speech';
import { defaultProgress, loadProgress, saveProgress } from '../../game/progress';
import { LOCAL_BOOK_CACHE_FOR_TESTS } from '../../local-bible';

function assets() {
  const fetcher = vi.fn(async (input: unknown) => {
    const path = String(input);
    if (!/^\/(web|cuv)\/(index|JHN)\.json$/.test(path)) {
      throw new Error(`Unexpected request ${path}`);
    }
    return Response.json(JSON.parse(readFileSync(resolve('public', path.slice(1)), 'utf8')));
  });
  vi.stubGlobal('fetch', fetcher);
  return fetcher;
}

beforeEach(() => {
  localStorage.clear();
  saveProgress({ ...defaultProgress(), soundEnabled: false });
  LOCAL_BOOK_CACHE_FOR_TESTS.clear();
  vi.spyOn(window.history, 'back').mockImplementation(() => undefined);
  vi.mocked(narrator.speak).mockClear();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  LOCAL_BOOK_CACHE_FOR_TESTS.clear();
});

describe('one completion screen for every verse game', () => {
  it('takes the final letter directly to the shared success page with accurate mistakes, speech and game sharing', async () => {
    window.history.replaceState({}, '', '/?passage=JHN.11.35&translation=WEB&game=letters');
    const fetcher = assets();
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const originalProgress = loadProgress();
    render(<App />);
    await screen.findByRole('region', { name: 'Guess the Letters: John 11:35' });

    const wrong = screen.getAllByRole('button', { name: /^Choice: / })
      .find((button) => button.textContent !== 'u')!;
    fireEvent.click(wrong);
    for (const letter of ['u', 's', 't']) {
      fireEvent.click(screen.getByRole('button', { name: `Choice: ${letter}` }));
    }

    expect(await screen.findByRole('region', { name: 'Guess Letters complete' })).toBeInTheDocument();
    expect(screen.getByText('1 mistake')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: '2 of 3 stars' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Guess the Letters: John 11:35' })).not.toBeInTheDocument();
    expect(screen.queryByText('Read verse')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Continue to Level/ })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '▶ Listen' }));
    expect(narrator.speak).toHaveBeenCalledWith('Jesus wept.', expect.any(Object));
    fireEvent.click(screen.getByRole('button', { name: 'Share result' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    expect(writeText.mock.calls[0][0]).toContain('2/3 stars · 1 mistake');
    expect(writeText.mock.calls[0][0]).toContain('passage=JHN.11.35');
    expect(writeText.mock.calls[0][0]).toContain('game=letters');

    fireEvent.click(screen.getByRole('button', { name: 'Pick another verse' }));
    expect(await screen.findByRole('main', { name: 'Welcome' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Pick a Verse' })).toHaveAttribute('aria-selected', 'true');
    expect(loadProgress()).toEqual(originalProgress);
    expect(fetcher.mock.calls.every(([url]) => !String(url).includes('/api/'))).toBe(true);
  });

  it('uses the same success page for Chinese Next Word without awarding Challenge progress', async () => {
    window.history.replaceState({}, '', '/?passage=JHN.11.35&translation=CUV&game=words');
    assets();
    const originalProgress = loadProgress();
    render(<App />);
    await screen.findByRole('region', { name: /猜下一个词/ });
    fireEvent.click(screen.getByRole('button', { name: '选项：哭了' }));

    expect(await screen.findByRole('region', { name: 'Next Word complete' })).toBeInTheDocument();
    expect(screen.getByText('0 mistakes')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: '3 of 3 stars' })).toBeInTheDocument();
    expect(screen.queryByText('查看经文')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '▶ Listen' }));
    expect(narrator.speak).toHaveBeenCalledWith('耶稣哭了。', expect.any(Object));
    fireEvent.click(screen.getByRole('button', { name: 'Pick another verse' }));
    expect(await screen.findByRole('main', { name: 'Welcome' })).toBeInTheDocument();
    expect(loadProgress()).toEqual(originalProgress);
  });
});
