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
        // #region agent log
        fetch('http://127.0.0.1:7242/ingest/d4707379-29e8-434f-9fb9-cb5290ca932a',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'api-retry.ts:401-retry',message:'Got 401, attempting refresh',data:{retriesLeft,delayMs},timestamp:Date.now(),hypothesisId:'E',runId:'quote-submit'})}).catch(()=>{});
        // #endregion
        try {
          // Force refresh the session
          const { data: sessionData, error: refreshError } =
            await supabase.auth.refreshSession();

          if (refreshError) {
            // #region agent log
            fetch('http://127.0.0.1:7242/ingest/d4707379-29e8-434f-9fb9-cb5290ca932a',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'api-retry.ts:refresh-failed',message:'Token refresh failed',data:{refreshError:refreshError?.message?.substring(0,60)},timestamp:Date.now(),hypothesisId:'E',runId:'quote-submit'})}).catch(()=>{});
            // #endregion
            console.error('[auth-retry] Token refresh failed:', refreshError);
            throw error; // Re-throw original error
          }

          if (sessionData.session) {
            // #region agent log
            fetch('http://127.0.0.1:7242/ingest/d4707379-29e8-434f-9fb9-cb5290ca932a',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'api-retry.ts:refreshed',message:'Token refreshed, retrying',data:{tokenPrefix:sessionData.session?.access_token?.substring(0,12)},timestamp:Date.now(),hypothesisId:'E',runId:'quote-submit'})}).catch(()=>{});
            // #endregion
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
