import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'krikbuzz_live_demo_votes_v1';

/**
 * Local-only prediction state hook for assessment demo.
 * Clearly scoped to browser storage until backend voting APIs are wired.
 */
export function useDemoVotes() {
  const [votes, setVotes] = useState<Record<string, string>>(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as Record<string, string>) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(votes));
    } catch {
      // Ignore storage quota / privacy mode issues
    }
  }, [votes]);

  const castVote = useCallback((pollId: string, optionId: string) => {
    setVotes((prev) => ({ ...prev, [pollId]: optionId }));
  }, []);

  const clearVotes = useCallback(() => {
    setVotes({});
  }, []);

  return { votes, castVote, clearVotes };
}
