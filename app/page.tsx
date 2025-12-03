"use client";

import Image from "next/image";
import { ThemeToggle } from "@/components/theme-toggle";
import { VoiceWave } from "@/components/voice-wave";
import { BotSpeaking } from "@/components/bot-speaking";
import { useState, useCallback } from "react";
import { useChat } from "@/lib/hooks/useChat";
import { useTTS } from "@/lib/hooks/useTTS";
import type { ConversationMessage } from "@/type/type";

export default function Home() {
  const [isBotSpeaking, setIsBotSpeaking] = useState(false);
  const [botTranscript, setBotTranscript] = useState("");
  const [botAudioUrl, setBotAudioUrl] = useState<string | null>(null);
  const [conversationHistory, setConversationHistory] = useState<
    ConversationMessage[]
  >([]);
  const [error, setError] = useState<string | null>(null);

  // Use custom hooks
  const { chat, loading: chatLoading, error: chatError } = useChat();
  const {
    synthesize,
    loading: ttsLoading,
    cleanup: cleanupAudio,
    isSpeaking: ttsIsSpeaking,
  } = useTTS();

  const isLoading = chatLoading || ttsLoading;

  const handleFinalTranscript = useCallback(
    async (transcript: string) => {
      if (!transcript.trim() || isLoading) return;

      setError(null);
      setIsBotSpeaking(false);
      setBotTranscript("");
      // Clean up previous audio URL
      if (botAudioUrl) {
        cleanupAudio(botAudioUrl);
        setBotAudioUrl(null);
      }

      try {
        // Add user message to conversation history
        const userMessage: ConversationMessage = {
          role: "user",
          content: transcript,
          timestamp: Date.now(),
        };

        const updatedHistory = [...conversationHistory, userMessage];
        setConversationHistory(updatedHistory);

        // Convert conversation history to Ollama format
        const ollamaHistory = updatedHistory.map((msg) => ({
          role: msg.role,
          content: msg.content,
        }));

        // Call Ollama API using useFetch hook
        const response = await chat({
          message: transcript,
          conversationHistory: ollamaHistory,
        });

        if (response.error) {
          throw new Error(response.error);
        }

        // Update bot transcript with response and mark as speaking
        const botMessage = response.message;
        setBotTranscript(botMessage);
        setIsBotSpeaking(true);

        // Generate speech from the bot transcript using TTS
        try {
          const ttsResponse = await synthesize({
            text: botMessage, // Use bot transcript for TTS
            language: "en",
            speakerId: "female", // Use female voice
          });

          if (ttsResponse.error) {
            console.error("TTS error:", ttsResponse.error);
            // Continue without audio if TTS fails
          } else if (ttsResponse.audioUrl) {
            // Clean up previous audio URL if exists
            if (botAudioUrl) {
              cleanupAudio(botAudioUrl);
            }
            setBotAudioUrl(ttsResponse.audioUrl);
          }
        } catch (ttsError) {
          console.error("Error generating speech:", ttsError);
          // Continue without audio if TTS fails
        }

        // Add assistant response to conversation history
        const assistantMessage: ConversationMessage = {
          role: "assistant",
          content: response.message,
          timestamp: Date.now(),
        };

        setConversationHistory([...updatedHistory, assistantMessage]);
      } catch (err) {
        console.error("Error getting response from Ollama:", err);
        const errorMessage =
          err instanceof Error
            ? err.message
            : chatError?.message || "Failed to get response from AI";
        setError(errorMessage);
        const errorResponse = `Sorry, I encountered an error: ${errorMessage}. Please make sure Ollama is running and the mistral-finetuned-v4 model is available.`;
        setBotTranscript(errorResponse);
        setIsBotSpeaking(true);

        // Generate speech for error message as well
        try {
          const ttsResponse = await synthesize({
            text: errorResponse, // Use error message transcript for TTS
            language: "en",
            speakerId: "female",
          });

          if (ttsResponse.error) {
            console.error("TTS error:", ttsResponse.error);
          } else if (ttsResponse.audioUrl) {
            if (botAudioUrl) {
              cleanupAudio(botAudioUrl);
            }
            setBotAudioUrl(ttsResponse.audioUrl);
          }
        } catch (ttsError) {
          console.error("Error generating speech for error message:", ttsError);
        }
      }
    },
    [
      conversationHistory,
      isLoading,
      chat,
      synthesize,
      cleanupAudio,
      botAudioUrl,
    ]
  );

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 font-sans dark:bg-black">
      <main className="flex min-h-screen w-full max-w-7xl flex-col items-center justify-between py-32 px-16 bg-white dark:bg-black sm:items-start">
        <div className="absolute top-8 right-8">
          <ThemeToggle />
        </div>
        <div className="flex flex-col items-center gap-6 text-center sm:items-start sm:text-left w-full">
          <div className="w-full space-y-6">
            {/* Side by side voice waves */}
            <div className="flex flex-col lg:flex-row gap-6 w-full items-stretch">
              <div className="flex-1 w-full">
                <BotSpeaking
                  isSpeaking={isBotSpeaking || ttsIsSpeaking}
                  transcript={botTranscript}
                  audioUrl={botAudioUrl || undefined}
                  size={120}
                />
              </div>
              <div className="flex-1 w-full">
                <VoiceWave onFinalTranscript={handleFinalTranscript} />
              </div>
            </div>
            {error && (
              <div className="w-full max-w-2xl mx-auto">
                <div className="rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20 p-3">
                  <p className="text-sm text-red-700 dark:text-red-300 text-center">
                    ⚠️ {error}
                  </p>
                </div>
              </div>
            )}
            {isLoading && (
              <div className="w-full max-w-2xl mx-auto">
                <div className="rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-900/20 p-3">
                  <p className="text-sm text-blue-700 dark:text-blue-300 text-center">
                    🤔 Thinking...
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
