/**
 * API call wrapper that automatically refreshes tokens on 401 errors
 * Solves the JWT refresh timing issue with Edge Functions
 */

import { supabase } from './supabase/client';

interface RetryOptions {
  maxRetries?: number;
  delayMs?: number;
}

/**
 * Wraps an API call with automatic token refresh on 401 errors
 *
 * @example
 * const result = await withTokenRefresh(() =>
 *   supabase.functions.invoke('my-function', { body: data })
 * );
 */
export async function withTokenRefresh<T>(
  apiCall: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const { maxRetries = 1, delayMs = 500 } = options;

  async function attempt(retriesLeft: number): Promise<T> {
    try {
      return await apiCall();
    } catch (error: any) {
      // Check if this is a 401 error and we have retries left
      const is401 =
        error?.status === 401 ||
        error?.message?.includes('401') ||
        error?.message?.includes('Unauthorized') ||
        error?.message?.includes('Invalid JWT');

      if (is401 && retriesLeft > 0) {
        console.log('[auth-retry] Got 401, refreshing token and retrying...');

        try {
          // Force refresh the session
          const { data: sessionData, error: refreshError } =
            await supabase.auth.refreshSession();

          if (refreshError) {
            console.error('[auth-retry] Token refresh failed:', refreshError);
            throw error; // Re-throw original error
          }

          if (sessionData.session) {
            console.log('[auth-retry] Token refreshed successfully');

            // Wait for token to propagate to Edge Runtime
            await new Promise(resolve => setTimeout(resolve, delayMs));

            // Retry with the new token
            return await attempt(retriesLeft - 1);
          }
        } catch (refreshErr) {
          console.error('[auth-retry] Error during token refresh:', refreshErr);
          throw error; // Re-throw original error
        }
      }

      // Not a 401 or no retries left - throw the error
      throw error;
    }
  }

  return await attempt(maxRetries);
}

/**
 * Higher-order function that wraps Supabase function calls with retry logic
 *
 * @example
 * const invokeWithRetry = createRetryWrapper();
 * const { data, error } = await invokeWithRetry('my-function', { body: data });
 */
export function createRetryWrapper(options: RetryOptions = {}) {
  return async function <T>(
    functionName: string,
    invokeOptions?: any
  ): Promise<{ data: T | null; error: any }> {
    return await withTokenRefresh(
      () => supabase.functions.invoke<T>(functionName, invokeOptions),
      options
    );
  };
}
