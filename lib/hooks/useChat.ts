import { useCallback } from "react";
import { useFetch } from "./useFetch";
import type { OllamaChatRequest, OllamaChatResponse } from "../ollama";

/**
 * Hook for chatting with Ollama
 */
export function useChat() {
  const { data, error, loading, execute, reset } = useFetch<OllamaChatResponse>(
    null, // URL will be provided in execute
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      skip: true, // Don't auto-execute
    }
  );

  const chat = useCallback(
    async (request: OllamaChatRequest): Promise<OllamaChatResponse> => {
      try {
        const body = JSON.stringify({
          message: request.message,
          conversationHistory: request.conversationHistory || [],
        });

        const response = await execute({
          url: "/api/chat",
          body,
        });

        if (error) {
          return {
            message: "",
            done: false,
            error: error.message || "Failed to get response from AI",
          };
        }

        if (!response) {
          return {
            message: "",
            done: false,
            error: "No response received",
          };
        }

        return response;
      } catch (err) {
        return {
          message: "",
          done: false,
          error:
            err instanceof Error
              ? err.message
              : "Failed to get response from AI",
        };
      }
    },
    [execute, error]
  );

  return {
    chat,
    data,
    loading,
    error,
    reset,
  };
}
