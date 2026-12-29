import { useCallback, useEffect, useState } from 'react';
import { DATASET_URL, fetchCompanyDataset } from '../lib/loadDataset';
import type { CompanyDataset } from '../types/company';

interface UseCompaniesResult {
  dataset: CompanyDataset | null;
  loading: boolean;
  error: string | null;
  retry: () => void;
}

/**
 * Fetches and validates the processed company dataset from /data/companies.json.
 * Exposes explicit loading, error, and retry states.
 */
export function useCompanies(): UseCompaniesResult {
  const [dataset, setDataset] = useState<CompanyDataset | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const retry = useCallback(() => {
    setAttempt((n) => n + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function load() {
      setLoading(true);
      setError(null);

      try {
        const payload = await fetchCompanyDataset(DATASET_URL, {
          signal: controller.signal,
        });
        if (active) {
          setDataset(payload);
          setLoading(false);
        }
      } catch (err) {
        if (!active || (err instanceof DOMException && err.name === 'AbortError')) {
          return;
        }
        const message =
          err instanceof Error
            ? err.message
            : 'An unexpected error occurred while loading company records.';
        setError(message);
        setDataset(null);
        setLoading(false);
      }
    }

    void load();

    return () => {
      active = false;
      controller.abort();
    };
  }, [attempt]);

  return { dataset, loading, error, retry };
}
