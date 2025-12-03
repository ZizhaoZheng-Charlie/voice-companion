"use client";

import { useEffect, useState, useRef } from "react";
import { BotSpeakingProps } from "@/type/type";

export function BotSpeaking({
  isSpeaking = false,
  transcript = "",
  className = "",
  audioUrl,
}: BotSpeakingProps) {
  const [displayedText, setDisplayedText] = useState("");
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const previousTranscriptRef = useRef("");
  const currentIndexRef = useRef(0);
  const isTypingRef = useRef(false);

  // Typing effect when transcript changes and TTS is speaking
  useEffect(() => {
    // If transcript is empty, clear displayed text
    if (!transcript) {
      setDisplayedText("");
      previousTranscriptRef.current = "";
      currentIndexRef.current = 0;
      isTypingRef.current = false;
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = null;
      }
      return;
    }

    // Check if transcript changed
    const transcriptChanged = transcript !== previousTranscriptRef.current;

    // Only start typing effect when TTS is speaking or audio URL is set
    const shouldStartTyping = isSpeaking || audioUrl;

    if (transcriptChanged) {
      // Reset when transcript changes
      previousTranscriptRef.current = transcript;
      currentIndexRef.current = 0;
      setDisplayedText("");
      isTypingRef.current = false;

      // Clear any existing timeout
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = null;
      }
    }

    // Only start typing when TTS is active
    if (!shouldStartTyping) {
      // If not speaking yet, don't show text (wait for TTS to start)
      return;
    }

    // Start typing effect if not already typing
    if (!isTypingRef.current || transcriptChanged) {
      isTypingRef.current = true;
      const textLength = transcript.length;
      const typingSpeed = 15; // milliseconds per character

      const typeNextCharacter = () => {
        // Check if transcript is still the same (hasn't changed)
        if (transcript !== previousTranscriptRef.current) {
          // Transcript changed, stop typing
          isTypingRef.current = false;
          return;
        }

        if (currentIndexRef.current < textLength) {
          setDisplayedText(transcript.slice(0, currentIndexRef.current + 1));
          currentIndexRef.current++;
          typingTimeoutRef.current = setTimeout(typeNextCharacter, typingSpeed);
        } else {
          // Typing complete
          setDisplayedText(transcript);
          isTypingRef.current = false;
        }
      };

      // Start typing
      typeNextCharacter();
    }

    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = null;
      }
    };
  }, [transcript, isSpeaking, audioUrl]);

  // Handle audio playback (Web Speech API or audio URL)
  useEffect(() => {
    if (audioUrl && audioRef.current) {
      // Regular audio URL playback
      const audio = audioRef.current;
      audio.src = audioUrl;
      audio.play().catch((error) => {
        console.error("Error playing audio:", error);
      });

      return () => {
        audio.pause();
        audio.src = "";
      };
    }
  }, [audioUrl]);

  return (
    <div className={`relative w-full ${className}`}>
      {/* Hidden audio element for playback */}
      {audioUrl && (
        <audio ref={audioRef} preload="auto" style={{ display: "none" }} />
      )}
      <div className="flex flex-col items-center gap-4 w-full">
        {/* Transcript display */}
        {(transcript || displayedText) && (
          <div className="w-full max-w-2xl">
            <div className="rounded-lg border border-purple-200 dark:border-purple-800 bg-purple-50 dark:bg-purple-900/20 p-4">
              <h3 className="text-sm font-semibold text-purple-700 dark:text-purple-300 mb-2">
                Bot Transcript:
              </h3>
              <p className="text-base text-purple-900 dark:text-purple-100 whitespace-pre-wrap break-words">
                {displayedText || (!isSpeaking && !audioUrl ? transcript : "")}
                {displayedText && displayedText.length < transcript.length && (
                  <span className="inline-block w-0.5 h-4 bg-purple-600 dark:bg-purple-400 ml-0.5 animate-pulse">
                    |
                  </span>
                )}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
