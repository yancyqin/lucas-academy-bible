import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ShareButton } from '../ShareButton';

afterEach(() => vi.unstubAllGlobals());

describe('completion Share action', () => {
  it('copies the result and confirms success on browsers without a share sheet', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    render(<ShareButton text="John 3:16 · 3/3 stars" url="https://bible.lucasacademy.org/?passage=JHN.3.16" />);
    fireEvent.click(screen.getByRole('button', { name: 'Share result' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Copied');
    expect(writeText).toHaveBeenCalledWith('Bible Memory\nJohn 3:16 · 3/3 stars\nhttps://bible.lucasacademy.org/?passage=JHN.3.16');
  });

  it('keeps result text selectable when the clipboard is unavailable', async () => {
    vi.stubGlobal('navigator', {});
    render(<ShareButton text="Challenge · Level 4 · 92% hearts kept" />);
    fireEvent.click(screen.getByRole('button', { name: 'Share result' }));
    const text = await screen.findByRole('textbox', { name: 'Share text' });
    expect(text).toHaveValue('Bible Memory\nChallenge · Level 4 · 92% hearts kept\nhttps://bible.lucasacademy.org/');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Share result' })).toBeEnabled());
  });
});
