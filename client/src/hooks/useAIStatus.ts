import type { AIStatusResponse } from '@quizcraft/shared';
import { useEffect, useState } from 'react';
import { api } from '../lib/api';

let cache: AIStatusResponse | null = null;

export function useAIStatus() {
  const [status, setStatus] = useState<AIStatusResponse | null>(cache);
  useEffect(() => {
    if (cache) return;
    api
      .aiStatus()
      .then((s) => {
        cache = s;
        setStatus(s);
      })
      .catch(() => {});
  }, []);
  return status;
}
