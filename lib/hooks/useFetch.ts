import { useState, useCallback, useEffect, useRef } from "react";

export interface UseFetchOptions extends RequestInit {
  skip?: boolean; // Skip the fetch on mount
  onSuccess?: (data: any) => void;
  onError?: (error: Error) => void;
  url?: string; // Optional URL override
}

export interface UseFetchResult<T> {
  data: T | null;
  error: Error | null;
  loading: boolean;
  execute: (options?: Partial<UseFetchOptions>) => Promise<T | null>;
  reset: () => void;
}

/**
 * Custom hook for fetching data
 * @param url - The URL to fetch from
 * @param options - Fetch options and hook configuration
 * @returns Object with data, error, loading state, execute function, and reset function
 */
export function useFetch<T = any>(
  url: string | null,
  options: UseFetchOptions = {}
): UseFetchResult<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [loading, setLoading] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  const { skip = false, onSuccess, onError, ...fetchOptions } = options;

  const execute = useCallback(
    async (overrideOptions?: Partial<UseFetchOptions>): Promise<T | null> => {
      const targetUrl = overrideOptions?.url || url;
      if (!targetUrl) {
        return null;
      }

      // Cancel previous request if still pending
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }

      // Create new abort controller
      abortControllerRef.current = new AbortController();

      setLoading(true);
      setError(null);

      try {
        const { url: _, ...restOverrideOptions } = overrideOptions || {};
        const mergedOptions = {
          ...fetchOptions,
          ...restOverrideOptions,
          signal: abortControllerRef.current.signal,
        };

        const response = await fetch(targetUrl, mergedOptions);

        if (!response.ok) {
          let errorMessage = `HTTP error! status: ${response.status}`;
          try {
            const errorData = await response.json();
            errorMessage = errorData.error || errorData.message || errorMessage;
          } catch {
            // If response is not JSON, use status text
            errorMessage = response.statusText || errorMessage;
          }
          throw new Error(errorMessage);
        }

        // Handle different response types
        const contentType = response.headers.get("content-type");
        let result: T;

        if (contentType?.includes("application/json")) {
          result = await response.json();
        } else if (
          contentType?.includes("audio/") ||
          contentType?.includes("blob")
        ) {
          // For audio/blob responses, return the blob
          result = (await response.blob()) as unknown as T;
        } else {
          // Fallback to text
          result = (await response.text()) as unknown as T;
        }

        setData(result);
        onSuccess?.(result);
        return result;
      } catch (err) {
        // Ignore abort errors
        if (err instanceof Error && err.name === "AbortError") {
          return null;
        }

        const error = err instanceof Error ? err : new Error("Unknown error");
        setError(error);
        onError?.(error);
        return null;
      } finally {
        setLoading(false);
        abortControllerRef.current = null;
      }
    },
    [url, fetchOptions, onSuccess, onError]
  );

  const reset = useCallback(() => {
    // Cancel any pending request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setData(null);
    setError(null);
    setLoading(false);
  }, []);

  // Auto-execute on mount if not skipped
  useEffect(() => {
    if (!skip && url) {
      execute();
    }

    // Cleanup: abort request on unmount
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [url, skip]); // Only re-run if url or skip changes

  return { data, error, loading, execute, reset };
}
