import type { CurrencyCode } from '../types/expense';
import { isValidTripRate } from './expenseLogic';

export type RateLookupErrorKind = 'offline' | 'network' | 'response' | 'unsupported';

/** Raised when a live rate cannot be fetched. TripTab uses `kind` to show a useful message. */
export class RateLookupError extends Error {
  readonly kind: RateLookupErrorKind;

  constructor(kind: RateLookupErrorKind, message?: string) {
    super(message ?? defaultMessage(kind));
    this.name = 'RateLookupError';
    this.kind = kind;
  }
}

function defaultMessage(kind: RateLookupErrorKind): string {
  switch (kind) {
    case 'offline':
      return 'You are offline.';
    case 'network':
      return 'Could not reach the exchange-rate service.';
    case 'response':
      return 'The exchange-rate service returned an invalid response.';
    default:
      return 'The requested currency is not supported by the rate service.';
  }
}

export interface LiveTripRate {
  /** Main-currency units per 1 unit of the trip currency. */
  rate: number;
  /** ISO date (YYYY-MM-DD) the rate was last updated, when available. */
  date?: string;
}

interface OpenErApiResponse {
  result?: unknown;
  rates?: unknown;
  'time_last_update_unix'?: unknown;
}

const RATE_ENDPOINT = 'https://open.er-api.com/v6/latest';
const REQUEST_TIMEOUT_MS = 10_000;

/**
 * Fetch the live market rate for `from` (trip currency) expressed in `to`
 * (main currency). Throws RateLookupError with a typed reason on failure.
 */
export async function fetchLiveTripRate(
  from: CurrencyCode,
  to: CurrencyCode,
): Promise<LiveTripRate> {
  if (from === to) {
    return { rate: 1 };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new RateLookupError('offline');
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = controller
    ? setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
    : null;

  let response: Response;
  try {
    response = await fetch(`${RATE_ENDPOINT}/${encodeURIComponent(from)}`, {
      headers: { Accept: 'application/json' },
      signal: controller?.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new RateLookupError('network', 'The exchange-rate request timed out.');
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      throw new RateLookupError('offline');
    }
    throw new RateLookupError('network');
  } finally {
    if (timeoutId !== null) clearTimeout(timeoutId);
  }

  if (!response.ok) {
    if (response.status === 404) {
      throw new RateLookupError('unsupported');
    }
    throw new RateLookupError('response', `Exchange-rate request failed (${response.status}).`);
  }

  let payload: OpenErApiResponse;
  try {
    payload = (await response.json()) as OpenErApiResponse;
  } catch {
    throw new RateLookupError('response');
  }

  if (payload.result !== 'success' || !payload.rates || typeof payload.rates !== 'object') {
    throw new RateLookupError('response');
  }

  const rate = (payload.rates as Record<string, unknown>)[to];
  if (typeof rate !== 'number' || !Number.isFinite(rate) || !isValidTripRate(rate)) {
    throw new RateLookupError('unsupported');
  }

  let date: string | undefined;
  if (
    typeof payload['time_last_update_unix'] === 'number' &&
    Number.isFinite(payload['time_last_update_unix'])
  ) {
    date = new Date(payload['time_last_update_unix'] * 1000).toISOString().slice(0, 10);
  }

  return { rate, date };
}

/** Format a fetched rate for an editable input, trimming trailing zeros. */
export function formatRateForInput(rate: number): string {
  if (!Number.isFinite(rate) || rate <= 0) return '';
  if (rate >= 100) return rate.toFixed(4).replace(/0+$/, '').replace(/\.$/, '');
  if (rate >= 1) return rate.toFixed(6).replace(/0+$/, '').replace(/\.$/, '');
  return rate.toPrecision(6).replace(/0+$/, '').replace(/\.$/, '');
}
