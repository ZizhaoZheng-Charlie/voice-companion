export interface OllamaMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

export interface OllamaChatResponse {
  message: string;
  done: boolean;
  error?: string;
}

export interface OllamaChatRequest {
  message: string;
  conversationHistory?: OllamaMessage[];
}

/**
 * Send a message to Ollama API via Next.js API route
 */
export async function chatWithOllama(
  request: OllamaChatRequest
): Promise<OllamaChatResponse> {
  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message: request.message,
        conversationHistory: request.conversationHistory || [],
      }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(
        errorData.error || `HTTP error! status: ${response.status}`
      );
    }

    const data = await response.json();
    return {
      message: data.message || "",
      done: data.done !== false,
    };
  } catch (error) {
    console.error("Error in chatWithOllama:", error);
    throw error;
  }
}
