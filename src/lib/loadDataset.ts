import type { CompanyDataset } from '../types/company';

export const DATASET_URL = '/data/companies.json';

export function isValidDataset(value: unknown): value is CompanyDataset {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<CompanyDataset>;
  return Array.isArray(candidate.companies) && Boolean(candidate.meta);
}

/**
 * Fetches and validates the processed company dataset.
 * Throws clear user-facing error messages on HTTP, network, or schema failures.
 */
export async function fetchCompanyDataset(
  url: string = DATASET_URL,
  options?: { signal?: AbortSignal; fetchImpl?: typeof fetch }
): Promise<CompanyDataset> {
  const doFetch = options?.fetchImpl ?? fetch;

  let response: Response;
  try {
    response = await doFetch(url, {
      signal: options?.signal,
      headers: { Accept: 'application/json' },
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    throw new Error(
      'Unable to reach the company registry. Please check your connection and retry.'
    );
  }

  if (!response.ok) {
    throw new Error(`Unable to load company registry (HTTP ${response.status}).`);
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error('Company registry response could not be parsed as valid JSON.');
  }

  if (!isValidDataset(payload)) {
    throw new Error('Company registry data format is invalid.');
  }

  return payload;
}
