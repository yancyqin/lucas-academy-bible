import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Profiler } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../audio/speech', () => ({
  narrator: { supported: false, speak: vi.fn(), stop: vi.fn() },
}));

import App from '../../App';
import { defaultProgress, saveProgress } from '../../game/progress';
import { LOCAL_BOOK_CACHE_FOR_TESTS } from '../../local-bible';

beforeEach(() => {
  localStorage.clear();
  saveProgress({ ...defaultProgress(), soundEnabled: false });
  LOCAL_BOOK_CACHE_FOR_TESTS.clear();
  vi.stubGlobal('fetch', async (input: unknown) => {
    const path = String(input);
    if (!/^\/web\/(index|JHN)\.json$/.test(path)) throw new Error(`Unexpected fetch ${path}`);
    return Response.json(JSON.parse(readFileSync(resolve('public', path.slice(1)), 'utf8')));
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  LOCAL_BOOK_CACHE_FOR_TESTS.clear();
});

describe('final-answer transition without an intermediate completed board', () => {
  it.each(['practice', 'challenge'] as const)('swaps %s straight to success in the final tap', async (mode) => {
    window.history.replaceState({}, '', mode === 'practice'
      ? '/?passage=JHN.11.35&translation=WEB&difficulty=practice'
      : '/');
    const paintedBoards: { choices: number; priorText: string }[] = [];
    render(
      <Profiler id="completion-transition" onRender={() => {
        // Capture the committed DOM before effects/timers can hide a flash.
        const board = document.querySelector('.stage--recall');
        if (board) paintedBoards.push({
          choices: board.querySelectorAll('.bank button').length,
          priorText: board.querySelector('.answer__prior')?.textContent ?? '',
        });
      }}>
        <App />
      </Profiler>,
    );
    if (mode === 'challenge') {
      fireEvent.click(screen.getByRole('tab', { name: 'Challenge' }));
      fireEvent.click(screen.getByRole('button', { name: 'Begin challenge' }));
    }
    fireEvent.click(await screen.findByRole('button', { name: 'Start recall' }));
    const jesus = await screen.findByRole('button', { name: 'Word: Jesus' });
    // Preserve scoring across the direct transition, including half-heart loss.
    fireEvent.click(screen.getByRole('button', { name: 'Word: wept.' }));
    fireEvent.click(jesus);
    const lastWord = screen.getByRole('button', { name: 'Word: wept.' });
    paintedBoards.length = 0;
    fireEvent.click(lastWord);

    // No waitFor or timer advancement: success must already be mounted.
    expect(screen.getByRole('region', {
      name: mode === 'practice' ? 'Practice complete' : 'Level 0 complete',
    })).toBeInTheDocument();
    expect(screen.getByText('1 mistake')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: '2 of 3 stars' })).toBeInTheDocument();
    expect(paintedBoards).toEqual([]);
    expect(screen.queryByRole('region', { name: 'Rebuild John 11:35' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', {
      name: mode === 'practice' ? 'Pick another verse' : 'Continue to Level 1',
    })).toBeInTheDocument();
  });
});
