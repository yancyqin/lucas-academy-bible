import { useState } from 'react';
import { APP_NAME, PUBLIC_SITE_URL } from '../build-config';
import { shareContent, type ShareOutcome } from '../platform';

interface ShareButtonProps {
  text: string;
  url?: string;
}

export function ShareButton({ text, url = PUBLIC_SITE_URL }: ShareButtonProps) {
  const [outcome, setOutcome] = useState<ShareOutcome | null>(null);
  const [sharing, setSharing] = useState(false);
  const content = `${APP_NAME}\n${text}`;
  const share = async () => {
    if (sharing) return;
    setSharing(true);
    setOutcome(await shareContent({ title: APP_NAME, text: content, url }));
    setSharing(false);
  };

  return (
    <div className="share-action">
      <button type="button" className="btn btn--ghost btn--sm" onClick={share} disabled={sharing} aria-label="Share result">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 15V3m-4 4 4-4 4 4M5 11v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8" />
        </svg>
        Share
      </button>
      {outcome === 'copied' && <span className="share-action__status" role="status">Copied</span>}
      {outcome === 'unavailable' && <textarea className="share-action__text" aria-label="Share text" readOnly value={`${content}\n${url}`} onFocus={(event) => event.currentTarget.select()} />}
    </div>
  );
}
