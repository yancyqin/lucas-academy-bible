import { describe, expect, it, vi } from 'vitest';
import { createStorage, saveFile } from '../../platform';

function fakeLocal(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
    map,
  };
}

describe('storage', () => {
  it('uses the given local storage directly on the web', () => {
    const local = fakeLocal();
    const s = createStorage(local);
    s.setItem('lucas-bible-sequence:v1', '{"a":1}');
    expect(local.map.get('lucas-bible-sequence:v1')).toBe('{"a":1}');
    expect(s.getItem('lucas-bible-sequence:v1')).toBe('{"a":1}');
  });

  it('falls back to memory when local storage is inaccessible', () => {
    const s = createStorage(null);
    expect(s.getItem('x')).toBeNull();
    s.setItem('x', '1');
    expect(s.getItem('x')).toBe('1');
    s.removeItem('x');
    expect(s.getItem('x')).toBeNull();
  });
});

describe('saveFile', () => {
  it('downloads through an anchor on the web', async () => {
    const createObjectURL = vi.fn(() => 'blob:x');
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', { ...URL, createObjectURL, revokeObjectURL });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    await saveFile(new Blob(['png']), 'cert.png');
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(click).toHaveBeenCalledTimes(1);
    click.mockRestore();
    vi.unstubAllGlobals();
  });
});
