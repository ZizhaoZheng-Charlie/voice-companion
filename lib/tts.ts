export interface TTSRequest {
  text: string;
  language?: string;
  speakerWav?: string;
  speakerId?: string;
}

export interface TTSResponse {
  audioUrl?: string;
  audioBlob?: Blob;
  error?: string;
}

/**
 * Synthesize speech using the TTS API
 * Returns a blob URL that can be used to play audio
 */
export async function synthesizeSpeech(
  request: TTSRequest
): Promise<TTSResponse> {
  try {
    const response = await fetch("/api/tts", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        text: request.text,
        language: request.language || "en",
        speakerWav: request.speakerWav,
        speakerId: request.speakerId || "female", // Default to female voice
      }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({
        error: "Failed to synthesize speech",
      }));
      return { error: errorData.error || "Failed to synthesize speech" };
    }

    // Get audio blob
    const audioBlob = await response.blob();

    // Create object URL for playback
    const audioUrl = URL.createObjectURL(audioBlob);

    return {
      audioUrl,
      audioBlob,
    };
  } catch (error) {
    console.error("Error in synthesizeSpeech:", error);
    return {
      error:
        error instanceof Error ? error.message : "Failed to synthesize speech",
    };
  }
}

/**
 * Clean up audio URL to prevent memory leaks
 */
export function revokeAudioUrl(url: string): void {
  if (url && url.startsWith("blob:")) {
    URL.revokeObjectURL(url);
  }
}
