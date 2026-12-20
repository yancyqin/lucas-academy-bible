import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../build-config', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../build-config')>();
  return { ...actual, BUILD_FEATURES: actual.buildFeatures({ VITE_DIST_TARGET: 'ios' }) };
});

import App from '../../App';
import { LOCAL_BOOK_CACHE_FOR_TESTS } from '../../local-bible';
import { offlineDailyPassageId } from '../../offline-daily';
import { defaultProgress, saveProgress } from '../../game/progress';

const date = '2026-12-18';
const passageId = offlineDailyPassageId(date);
const [book, chapter, verse] = passageId.split('.');

function bookFile(edition: 'web' | 'cuv') {
  return JSON.parse(readFileSync(resolve('public', edition, `${book}.json`), 'utf8'));
}

function stubAssets(holdChinese = false) {
  let finishChinese: (() => void) | undefined;
  const fetcher = vi.fn((input: unknown) => {
    const url = String(input);
    if (!/^\/(web|cuv)\/[A-Z0-9]{3}\.json$/.test(url)) {
      throw new Error(`Unexpected request: ${url}`);
    }
    const data = JSON.parse(readFileSync(resolve('public', url.slice(1)), 'utf8'));
    if (holdChinese && url.startsWith('/cuv/')) {
      return new Promise<Response>((resolveResponse) => {
        // Also exercise a result arriving after its caller has cancelled it.
        finishChinese = () => resolveResponse(Response.json(data));
      });
    }
    return Promise.resolve(Response.json(data));
  });
  vi.stubGlobal('fetch', fetcher);
  return { fetcher, finishChinese: () => finishChinese?.() };
}

async function expectReady(edition: 'web' | 'cuv') {
  await waitFor(() => {
    expect(screen.getByText(bookFile(edition).chapters[chapter][verse])).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Practice verse' })).toBeEnabled();
  });
}

beforeEach(() => {
  localStorage.clear();
  saveProgress({ ...defaultProgress(), soundEnabled: false });
  window.history.replaceState({}, '', '/');
  LOCAL_BOOK_CACHE_FOR_TESTS.clear();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 18, 12));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  LOCAL_BOOK_CACHE_FOR_TESTS.clear();
});

describe('Daily Verse language changes', () => {
  it('keeps Practice verse usable after repeated English/Chinese switches', async () => {
    const { fetcher } = stubAssets();
    render(<App />);
    await expectReady('web');

    for (let index = 0; index < 6; index += 1) {
      fireEvent.click(screen.getByRole('button', { name: 'Switch to Chinese' }));
      await expectReady('cuv');
      fireEvent.click(screen.getByRole('button', { name: 'Switch to English' }));
      await expectReady('web');
    }

    fireEvent.click(screen.getByRole('button', { name: 'Practice verse' }));
    expect(await screen.findByRole('region', { name: `Memorize ${bookFile('web').book} ${chapter}:${verse}` })).toBeInTheDocument();
    expect(fetcher.mock.calls.every(([url]) => !String(url).includes('/api/'))).toBe(true);
  });

  it('restores the ready English verse when a Chinese load is interrupted', async () => {
    const { fetcher, finishChinese } = stubAssets(true);
    render(<App />);
    await expectReady('web');

    fireEvent.click(screen.getByRole('button', { name: 'Switch to Chinese' }));
    await waitFor(() => expect(fetcher.mock.calls.some(([url]) => String(url).startsWith('/cuv/'))).toBe(true));
    expect(screen.getByRole('button', { name: 'Practice verse' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Switch to English' }));
    await expectReady('web');

    await act(async () => { finishChinese(); });
    await expectReady('web');
    expect(screen.queryByText(bookFile('cuv').chapters[chapter][verse])).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Practice verse' }));
    expect(await screen.findByRole('region', { name: `Memorize ${bookFile('web').book} ${chapter}:${verse}` })).toBeInTheDocument();
  });
});
