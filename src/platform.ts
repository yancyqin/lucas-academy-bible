export interface ShareContent {
  title: string;
  text: string;
  url: string;
}
export type ShareOutcome = 'shared' | 'copied' | 'cancelled' | 'unavailable';

/** Only called from a Share tap; cancellation never triggers a second action. */
export async function shareContent(content: ShareContent): Promise<ShareOutcome> {
  try {
    if (typeof navigator.share === 'function') {
      await navigator.share(content);
      return 'shared';
    }
  } catch (error) {
    const name = error && typeof error === 'object' && 'name' in error ? error.name : '';
    const message = error && typeof error === 'object' && 'message' in error ? String(error.message) : '';
    if (name === 'AbortError' || /cancel|dismiss/i.test(message)) return 'cancelled';
  }
  try {
    await navigator.clipboard.writeText(`${content.text}\n${content.url}`);
    return 'copied';
  } catch {
    return 'unavailable';
  }
}

/** Let the browser handle target="_blank" links in shared components. */
export const openExternalLink = undefined;

export async function saveFile(blob: Blob, filename: string): Promise<void> {
  try {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch {
    /* The on-screen certificate is still available if a download is blocked. */
  }
}

export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function localStore(): StorageLike | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function createStorage(local: StorageLike | null = localStore()): StorageLike {
  if (local) return local;
  const memory = new Map<string, string>();
  return {
    getItem: (key) => memory.get(key) ?? null,
    setItem: (key, value) => { memory.set(key, String(value)); },
    removeItem: (key) => { memory.delete(key); },
  };
}

export const storage = createStorage();
