import { useCallback, useRef, useState, useEffect } from "react";
import { revokeAudioUrl } from "../tts";
import type { TTSRequest, TTSResponse } from "../tts";

/**
 * Hook for text-to-speech synthesis using Web Speech API
 */
export function useTTS() {
  const synthRef = useRef<SpeechSynthesis | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const speakingCallbackRef = useRef<((speaking: boolean) => void) | null>(
    null
  );
  const isSpeakingRef = useRef(false);

  // Initialize Web Speech API
  if (typeof window !== "undefined" && !synthRef.current) {
    synthRef.current = window.speechSynthesis;
  }

  // Monitor speaking state as a backup (event handlers are primary)
  useEffect(() => {
    if (typeof window === "undefined" || !synthRef.current) return;

    const synth = synthRef.current;
    let checkInterval: NodeJS.Timeout;

    const checkSpeaking = () => {
      const currentlySpeaking = synth.speaking;
      if (currentlySpeaking !== isSpeakingRef.current) {
        isSpeakingRef.current = currentlySpeaking;
        setIsSpeaking(currentlySpeaking);
        if (speakingCallbackRef.current) {
          speakingCallbackRef.current(currentlySpeaking);
        }
      }
    };

    // Check speaking state periodically as a backup
    checkInterval = setInterval(checkSpeaking, 100);

    return () => {
      if (checkInterval) {
        clearInterval(checkInterval);
      }
    };
  }, []);

  const synthesize = useCallback(
    async (request: TTSRequest): Promise<TTSResponse> => {
      try {
        if (!synthRef.current) {
          return {
            error: "Web Speech API not available in this browser",
          };
        }

        // Cancel any ongoing speech
        synthRef.current.cancel();

        return new Promise<TTSResponse>(async (resolve) => {
          // Create utterance
          const utterance = new SpeechSynthesisUtterance(request.text);
          utterance.lang = request.language || "en-US";
          utterance.rate = 1.0;
          utterance.pitch = 1.0;
          utterance.volume = 1.0;

          // Try to set a female voice if available
          // Note: Voices might not be loaded immediately, so we get them fresh
          let voices = synthRef.current!.getVoices();

          // If no voices available, wait a bit and try again
          if (voices.length === 0) {
            // Voices might still be loading, try again after a short delay
            await new Promise((r) => setTimeout(r, 100));
            voices = synthRef.current!.getVoices();
          }

          const femaleVoice =
            voices.find(
              (voice) =>
                voice.name.toLowerCase().includes("female") ||
                voice.name.toLowerCase().includes("zira") ||
                voice.name.toLowerCase().includes("samantha") ||
                voice.name.toLowerCase().includes("susan") ||
                voice.name.toLowerCase().includes("karen")
            ) || voices.find((voice) => voice.lang.startsWith("en"));

          if (femaleVoice) {
            utterance.voice = femaleVoice;
          }

          // Store reference
          utteranceRef.current = utterance;

          // Handle events
          utterance.onstart = () => {
            isSpeakingRef.current = true;
            setIsSpeaking(true);
            if (speakingCallbackRef.current) {
              speakingCallbackRef.current(true);
            }
          };

          utterance.onend = () => {
            isSpeakingRef.current = false;
            setIsSpeaking(false);
            if (speakingCallbackRef.current) {
              speakingCallbackRef.current(false);
            }
            resolve({
              audioUrl: "data:audio/wav;base64,", // Placeholder - Web Speech API doesn't return audio URL
            });
          };

          utterance.onerror = (event) => {
            isSpeakingRef.current = false;
            setIsSpeaking(false);
            if (speakingCallbackRef.current) {
              speakingCallbackRef.current(false);
            }
            console.error("Speech synthesis error:", event);
            resolve({
              error: `Speech synthesis failed: ${event.error}`,
            });
          };

          // Speak
          synthRef.current!.speak(utterance);

          // Return immediately with a placeholder URL
          // Web Speech API doesn't provide audio blob, it plays directly
          resolve({
            audioUrl: "webspeech://synthesizing", // Special marker for Web Speech API
          });
        });
      } catch (err) {
        console.error("TTS synthesis error:", err);
        return {
          error:
            err instanceof Error ? err.message : "Failed to synthesize speech",
        };
      }
    },
    []
  );

  const cleanup = useCallback((audioUrl: string) => {
    // Cancel any ongoing speech
    if (synthRef.current) {
      synthRef.current.cancel();
    }
    isSpeakingRef.current = false;
    setIsSpeaking(false);
    if (speakingCallbackRef.current) {
      speakingCallbackRef.current(false);
    }
    // Web Speech API doesn't use blob URLs, but we can still clean up
    if (audioUrl && audioUrl.startsWith("blob:")) {
      revokeAudioUrl(audioUrl);
    }
  }, []);

  const reset = useCallback(() => {
    if (synthRef.current) {
      synthRef.current.cancel();
    }
    isSpeakingRef.current = false;
    setIsSpeaking(false);
    if (speakingCallbackRef.current) {
      speakingCallbackRef.current(false);
    }
  }, []);

  const onSpeakingChange = useCallback(
    (callback: (speaking: boolean) => void) => {
      speakingCallbackRef.current = callback;
    },
    []
  );

  return {
    synthesize,
    loading: false, // Web Speech API is synchronous from our perspective
    error: null,
    cleanup,
    reset,
    isSpeaking,
    onSpeakingChange,
  };
}
