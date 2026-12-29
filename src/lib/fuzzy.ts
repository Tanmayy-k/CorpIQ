/**
 * Computes Optimal String Alignment (restricted Damerau-Levenshtein) distance
 * between two lowercase strings. Adjacent transpositions (e.g., "ah" <-> "ha")
 * cost 1 edit instead of 2.
 *
 * Returns `maxDistance + 1` immediately when the true distance must exceed
 * `maxDistance` (early termination for speed and safety on long strings).
 */
export function damerauLevenshtein(a: string, b: string, maxDistance = Infinity): number {
  if (a === b) return 0;

  const lenA = a.length;
  const lenB = b.length;

  if (lenA === 0) return lenB <= maxDistance ? lenB : maxDistance + 1;
  if (lenB === 0) return lenA <= maxDistance ? lenA : maxDistance + 1;

  if (Math.abs(lenA - lenB) > maxDistance) {
    return maxDistance + 1;
  }

  // Three rolling rows for O(min(lenA, lenB)) / O(lenB) memory
  let prevPrev = new Array<number>(lenB + 1).fill(0);
  let prev = new Array<number>(lenB + 1);
  let curr = new Array<number>(lenB + 1);

  for (let j = 0; j <= lenB; j++) {
    prev[j] = j;
  }

  for (let i = 1; i <= lenA; i++) {
    curr[0] = i;
    let rowMin = curr[0];
    const charA = a.charCodeAt(i - 1);

    for (let j = 1; j <= lenB; j++) {
      const charB = b.charCodeAt(j - 1);
      const cost = charA === charB ? 0 : 1;

      let best = Math.min(
        prev[j] + 1, // deletion
        curr[j - 1] + 1, // insertion
        prev[j - 1] + cost // substitution
      );

      // Adjacent transposition
      if (
        i > 1 &&
        j > 1 &&
        charA === b.charCodeAt(j - 2) &&
        a.charCodeAt(i - 2) === charB
      ) {
        best = Math.min(best, prevPrev[j - 2] + 1);
      }

      curr[j] = best;
      if (best < rowMin) rowMin = best;
    }

    if (rowMin > maxDistance) {
      return maxDistance + 1;
    }

    const tmp = prevPrev;
    prevPrev = prev;
    prev = curr;
    curr = tmp;
  }

  return prev[lenB] <= maxDistance ? prev[lenB] : maxDistance + 1;
}

/**
 * Maximum permitted edit distance for a pair of tokens.
 * Uses min(lenA, lenB) so a long typo cannot match a much shorter unrelated word.
 *
 * Calibrated against the CorpIQ vocabulary (40 words; closest distinct brand pair
 * is "aarohan" <-> "manthan" at distance 3), so cap is strictly <= 2.
 */
export function maxAllowedEditDistance(lenA: number, lenB: number): number {
  const effectiveLen = Math.min(lenA, lenB);
  if (effectiveLen <= 2) return 0;
  if (effectiveLen <= 5) return 1;
  return 2;
}

export interface TokenMatch {
  matchedToken: string;
  distance: number;
}

/**
 * Finds the best matching target token for a single query token.
 * Exact matches always return distance 0; otherwise uses Damerau-Levenshtein
 * bounded by `maxAllowedEditDistance`.
 */
export function findBestTokenMatch(
  queryToken: string,
  targetTokens: string[],
  allowFuzzy: boolean
): TokenMatch | null {
  for (const target of targetTokens) {
    if (target === queryToken) {
      return { matchedToken: target, distance: 0 };
    }
  }

  if (!allowFuzzy) return null;

  let best: TokenMatch | null = null;
  for (const target of targetTokens) {
    const maxDist = maxAllowedEditDistance(queryToken.length, target.length);
    if (maxDist === 0) continue;

    const dist = damerauLevenshtein(queryToken, target, maxDist);
    if (dist <= maxDist) {
      if (
        best === null ||
        dist < best.distance ||
        (dist === best.distance &&
          Math.abs(target.length - queryToken.length) <
            Math.abs(best.matchedToken.length - queryToken.length))
      ) {
        best = { matchedToken: target, distance: dist };
      }
    }
  }

  return best;
}
