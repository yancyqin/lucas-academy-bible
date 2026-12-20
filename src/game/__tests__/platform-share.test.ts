import { afterEach, describe, expect, it, vi } from 'vitest';
import { shareContent } from '../../platform';
import { passageShareUrl } from '../../result-share';

const content = { title: 'Bible Memory', text: 'John 3:16 · 3/3 stars', url: 'https://bible.lucasacademy.org/?passage=JHN.3.16' };

afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });

describe('result sharing', () => {
  it('uses the browser share sheet when available', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const writeText = vi.fn();
    vi.stubGlobal('navigator', { share, clipboard: { writeText } });
    expect(await shareContent(content)).toBe('shared');
    expect(share).toHaveBeenCalledWith(content);
    expect(writeText).not.toHaveBeenCalled();
  });

  it('copies the complete result and link when browser sharing is unavailable', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    expect(await shareContent(content)).toBe('copied');
    expect(writeText).toHaveBeenCalledWith(`${content.text}\n${content.url}`);
  });

  it('does not copy anything after the user cancels a share sheet', async () => {
    const writeText = vi.fn();
    vi.stubGlobal('navigator', { share: vi.fn().mockRejectedValue(new DOMException('Cancelled', 'AbortError')), clipboard: { writeText } });
    expect(await shareContent(content)).toBe('cancelled');
    expect(writeText).not.toHaveBeenCalled();
  });

  it('allows a manual fallback when neither sharing nor clipboard is available', async () => {
    vi.stubGlobal('navigator', {});
    expect(await shareContent(content)).toBe('unavailable');
  });

  it('shares public verse URLs and safely falls back for challenge collection IDs', () => {
    expect(passageShareUrl('youversion-JHN.3.16', 'CUV')).toBe('https://bible.lucasacademy.org/?passage=JHN.3.16&translation=CUV');
    expect(passageShareUrl('PSA.23.1-3', 'WEB')).toBe('https://bible.lucasacademy.org/?passage=PSA.23.1-3&translation=WEB');
    expect(passageShareUrl('passage-001', 'WEB')).toBe('https://bible.lucasacademy.org/');
  });
});
