"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { SoundWave } from "./sound-wave";
import { Mic, MicOff, Volume2, VolumeX, Radio } from "lucide-react";
import type {
  SpeechRecognition,
  SpeechRecognitionEvent,
  SpeechRecognitionErrorEvent,
} from "../type/type";

interface VoiceWaveProps {
  color?: string;
  lineCount?: number;
  className?: string;
  height?: number;
  onFinalTranscript?: (transcript: string) => void;
}

export function VoiceWave({
  color = "rgb(59, 130, 246)",
  lineCount = 120,
  className = "",
  height = 256,
  onFinalTranscript,
}: VoiceWaveProps) {
  const [amplitude, setAmplitude] = useState(0);
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [transcript, setTranscript] = useState<string>("");
  const [isSupported, setIsSupported] = useState(false);
  const [wakeWordDetected, setWakeWordDetected] = useState(false);
  const [isWakeWordMode, setIsWakeWordMode] = useState(true);
  const [isMicMuted, setIsMicMuted] = useState(false);
  const [isWakeWordEnabled, setIsWakeWordEnabled] = useState(true);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const microphoneRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationFrameRef = useRef<number | undefined>(undefined);
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const wakeWordRecognitionRef = useRef<SpeechRecognition | null>(null);
  const isListeningRef = useRef(false);
  const isWakeWordListeningRef = useRef(false);
  const pauseTimerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    // Check if Speech Recognition is supported
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    setIsSupported(!!SpeechRecognition);
  }, []);

  // Wake word detection function
  const checkWakeWord = (text: string): boolean => {
    const normalizedText = text.toLowerCase().trim();
    // Check for "hey mina" or variations
    return (
      normalizedText.includes("hey mina") ||
      normalizedText.includes("hey, mina") ||
      normalizedText.includes("hey mina,")
    );
  };

  // Setup audio stream and visualization
  const setupAudioStream = useCallback(async () => {
    try {
      // Get microphone stream if not already available
      if (!streamRef.current) {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
        });
        streamRef.current = stream;

        // Apply mute state if mic is muted
        if (isMicMuted) {
          stream.getAudioTracks().forEach((track) => {
            track.enabled = false;
          });
        }
      }

      // Setup Web Audio API for visualization (if not already set up)
      if (!audioContextRef.current && streamRef.current) {
        const audioContext = new (window.AudioContext ||
          (window as any).webkitAudioContext)();
        audioContextRef.current = audioContext;

        const analyser = audioContext.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.8;
        analyserRef.current = analyser;

        const microphone = audioContext.createMediaStreamSource(
          streamRef.current
        );
        microphone.connect(analyser);
        microphoneRef.current = microphone;

        // Start amplitude visualization
        const dataArray = new Uint8Array(analyser.frequencyBinCount);

        const updateAmplitude = () => {
          if (!analyserRef.current) return;

          analyserRef.current.getByteFrequencyData(dataArray);

          // Calculate average amplitude
          let sum = 0;
          for (let i = 0; i < dataArray.length; i++) {
            sum += dataArray[i];
          }
          const average = sum / dataArray.length;

          // Normalize to 0-1 range and apply some scaling for better visualization
          const normalizedAmplitude = Math.min(average / 128, 2.0);

          setAmplitude(normalizedAmplitude);

          if (isWakeWordMode || isListening) {
            animationFrameRef.current = requestAnimationFrame(updateAmplitude);
          }
        };

        updateAmplitude();
      }
    } catch (err) {
      console.error("Failed to setup audio stream:", err);
    }
  }, [isMicMuted, isWakeWordMode, isListening]);

  // Start main voice recognition (after wake word detected)
  const startMainRecognition = useCallback(async () => {
    if (!isSupported) return;

    // Ensure audio stream is set up for visualization
    await setupAudioStream();

    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = "en-US";

      recognition.onresult = (event: SpeechRecognitionEvent) => {
        // Clear any existing pause timer
        if (pauseTimerRef.current) {
          clearTimeout(pauseTimerRef.current);
          pauseTimerRef.current = null;
        }

        let interimTranscript = "";
        let finalTranscript = "";
        let hasNewSpeech = false;

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const transcript = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalTranscript += transcript + " ";
            hasNewSpeech = true;
          } else {
            interimTranscript += transcript;
            hasNewSpeech = true;
          }
        }

        // Only update transcript if there's actual speech content
        if (hasNewSpeech) {
          setTranscript((prev) => {
            // Remove previous interim results and add new ones
            const cleaned = prev.replace(/\[.*?\]/g, "");
            return (
              cleaned +
              finalTranscript +
              (interimTranscript ? `[${interimTranscript}]` : "")
            );
          });

          // Call onFinalTranscript callback if there's a final transcript
          if (finalTranscript.trim() && onFinalTranscript) {
            const cleanedFinal = finalTranscript.trim();
            onFinalTranscript(cleanedFinal);
          }

          // Start/restart pause timer - if 2 seconds pass without new speech, return to wake word mode
          pauseTimerRef.current = setTimeout(() => {
            if (recognitionRef.current && isListeningRef.current) {
              // Stop recognition after pause and return to wake word mode
              try {
                recognitionRef.current.stop();
              } catch (err) {
                // Ignore errors
              }
            }
          }, 2000);
        }
      };

      recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
        // Ignore "aborted" errors as they're normal when stopping recognition
        // Ignore "no-speech" errors as they're common during pauses
        if (event.error === "aborted" || event.error === "no-speech") {
          return;
        }
        console.error("Speech recognition error:", event.error);
        setError(`Speech recognition error: ${event.error}`);
      };

      recognition.onend = () => {
        // Clear pause timer
        if (pauseTimerRef.current) {
          clearTimeout(pauseTimerRef.current);
          pauseTimerRef.current = null;
        }

        // After main recognition ends, return to wake word mode
        if (isListeningRef.current) {
          setIsListening(false);
          isListeningRef.current = false;
          setWakeWordDetected(false);
          // Clean up transcript - remove any interim results but keep final transcript
          setTranscript((prev) => {
            const cleaned = prev.replace(/\[.*?\]/g, "").trim();
            // Only clear if it's empty or just whitespace, otherwise keep it
            return cleaned;
          });
          setIsWakeWordMode(true);
        }
      };

      recognition.onstart = () => {
        setIsListening(true);
        isListeningRef.current = true;
        // Clear any existing pause timer when starting
        if (pauseTimerRef.current) {
          clearTimeout(pauseTimerRef.current);
          pauseTimerRef.current = null;
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    }
  }, [isSupported, setupAudioStream, onFinalTranscript]);

  // Toggle mic mute
  const toggleMicMute = useCallback(() => {
    if (streamRef.current) {
      const newMuteState = !isMicMuted;
      streamRef.current.getAudioTracks().forEach((track) => {
        track.enabled = !newMuteState;
      });
      setIsMicMuted(newMuteState);
    }
  }, [isMicMuted]);

  // Start wake word detection
  const startWakeWordDetection = useCallback(async () => {
    if (!isSupported || !isWakeWordEnabled) return;

    try {
      // Get microphone stream for wake word detection
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!streamRef.current) {
        streamRef.current = stream;
      }

      // Apply mute state if mic is muted
      if (isMicMuted) {
        stream.getAudioTracks().forEach((track) => {
          track.enabled = false;
        });
      }

      // Setup Web Audio API for visualization (if not already set up)
      if (!audioContextRef.current) {
        const audioContext = new (window.AudioContext ||
          (window as any).webkitAudioContext)();
        audioContextRef.current = audioContext;

        const analyser = audioContext.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.8;
        analyserRef.current = analyser;

        const microphone = audioContext.createMediaStreamSource(stream);
        microphone.connect(analyser);
        microphoneRef.current = microphone;

        // Start amplitude visualization
        const dataArray = new Uint8Array(analyser.frequencyBinCount);

        const updateAmplitude = () => {
          if (!analyserRef.current) return;

          analyserRef.current.getByteFrequencyData(dataArray);

          // Calculate average amplitude
          let sum = 0;
          for (let i = 0; i < dataArray.length; i++) {
            sum += dataArray[i];
          }
          const average = sum / dataArray.length;

          // Normalize to 0-1 range and apply some scaling for better visualization
          const normalizedAmplitude = Math.min(average / 128, 2.0);

          setAmplitude(normalizedAmplitude);

          if (isWakeWordMode || isListening) {
            animationFrameRef.current = requestAnimationFrame(updateAmplitude);
          }
        };

        updateAmplitude();
      }

      // Setup wake word recognition
      const SpeechRecognition =
        window.SpeechRecognition || window.webkitSpeechRecognition;

      if (SpeechRecognition && !wakeWordRecognitionRef.current) {
        const wakeWordRecognition = new SpeechRecognition();
        wakeWordRecognition.continuous = true;
        wakeWordRecognition.interimResults = true;
        wakeWordRecognition.lang = "en-US";

        wakeWordRecognition.onresult = (event: SpeechRecognitionEvent) => {
          let detectedText = "";

          for (let i = event.resultIndex; i < event.results.length; i++) {
            const transcript = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
              detectedText += transcript + " ";
            } else {
              detectedText += transcript;
            }
          }

          // Check if wake word is detected
          if (checkWakeWord(detectedText) && isWakeWordMode && !isListening) {
            setWakeWordDetected(true);
            setIsWakeWordMode(false);
            // Clear transcript when wake word is detected to start fresh
            setTranscript("");
            // Stop wake word detection and start main recognition
            if (wakeWordRecognitionRef.current) {
              try {
                wakeWordRecognitionRef.current.stop();
              } catch (err) {
                // Ignore errors
              }
              wakeWordRecognitionRef.current = null;
            }
            isWakeWordListeningRef.current = false;
            // Start main voice recognition
            startMainRecognition();
          }
        };

        wakeWordRecognition.onerror = (event: SpeechRecognitionErrorEvent) => {
          // Ignore "aborted" errors as they're normal when stopping recognition
          // Ignore "no-speech" errors as they're common during pauses
          if (
            !event.error ||
            event.error === "aborted" ||
            event.error === "no-speech"
          ) {
            return;
          }
          // Only log other errors, don't show to user for wake word detection
          console.error("Wake word detection error:", event.error);
        };

        wakeWordRecognition.onend = () => {
          // Auto-restart wake word detection if still in wake word mode
          if (
            isWakeWordListeningRef.current &&
            isWakeWordMode &&
            !isListening &&
            wakeWordRecognitionRef.current
          ) {
            try {
              wakeWordRecognitionRef.current.start();
            } catch (err) {
              // Ignore errors when restarting
            }
          }
        };

        wakeWordRecognitionRef.current = wakeWordRecognition;
        isWakeWordListeningRef.current = true;
        wakeWordRecognition.start();
      }
    } catch (err) {
      console.error("Failed to start wake word detection:", err);
    }
  }, [
    isSupported,
    isWakeWordMode,
    isListening,
    startMainRecognition,
    isWakeWordEnabled,
    isMicMuted,
  ]);

  // Restart wake word detection when returning to wake word mode
  useEffect(() => {
    if (
      isWakeWordMode &&
      !isListening &&
      isSupported &&
      isWakeWordEnabled &&
      !wakeWordRecognitionRef.current
    ) {
      const timer = setTimeout(() => {
        startWakeWordDetection();
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [
    isWakeWordMode,
    isListening,
    isSupported,
    isWakeWordEnabled,
    startWakeWordDetection,
  ]);

  // Update mic mute state when stream changes
  useEffect(() => {
    if (streamRef.current && isMicMuted) {
      streamRef.current.getAudioTracks().forEach((track) => {
        track.enabled = false;
      });
    } else if (streamRef.current && !isMicMuted) {
      streamRef.current.getAudioTracks().forEach((track) => {
        track.enabled = true;
      });
    }
  }, [isMicMuted]);

  const startListening = async () => {
    try {
      setError(null);
      setTranscript("");

      // If wake word is disabled, start main recognition directly
      if (!isWakeWordEnabled) {
        setIsWakeWordMode(false);
        setWakeWordDetected(true);
        await startMainRecognition();
        return;
      }

      setIsWakeWordMode(true);
      setWakeWordDetected(false);
      startWakeWordDetection();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to access microphone. Please check permissions."
      );
      setIsListening(false);
    }
  };

  // Press to talk - always starts main recognition directly, bypassing wake word
  const startPressToTalk = useCallback(async () => {
    try {
      setError(null);
      setTranscript("");

      // Stop wake word detection if it's running
      if (wakeWordRecognitionRef.current) {
        try {
          wakeWordRecognitionRef.current.stop();
        } catch (err) {
          // Ignore errors
        }
        wakeWordRecognitionRef.current = null;
        isWakeWordListeningRef.current = false;
      }

      setIsWakeWordMode(false);
      setWakeWordDetected(true);
      await startMainRecognition();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to access microphone. Please check permissions."
      );
      setIsListening(false);
    }
  }, [startMainRecognition]);

  const stopListening = useCallback(() => {
    // Clear pause timer
    if (pauseTimerRef.current) {
      clearTimeout(pauseTimerRef.current);
      pauseTimerRef.current = null;
    }

    // Stop main speech recognition
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (err) {
        // Ignore errors
      }
      recognitionRef.current = null;
    }

    // Stop wake word recognition
    if (wakeWordRecognitionRef.current) {
      try {
        wakeWordRecognitionRef.current.stop();
      } catch (err) {
        // Ignore errors
      }
      wakeWordRecognitionRef.current = null;
    }

    // Stop animation frame
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = undefined;
    }

    // Stop audio stream
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    // Clean up audio context
    if (microphoneRef.current) {
      microphoneRef.current.disconnect();
      microphoneRef.current = null;
    }

    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }

    analyserRef.current = null;
    isListeningRef.current = false;
    isWakeWordListeningRef.current = false;
    setIsListening(false);
    setIsWakeWordMode(false);
    setWakeWordDetected(false);
    setAmplitude(0);
    setTranscript("");
  }, []);

  useEffect(() => {
    return () => {
      // Clear pause timer
      if (pauseTimerRef.current) {
        clearTimeout(pauseTimerRef.current);
        pauseTimerRef.current = null;
      }

      // Cleanup on unmount - don't update state since component is unmounting
      // Stop main speech recognition
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch (err) {
          // Ignore errors
        }
        recognitionRef.current = null;
      }

      // Stop wake word recognition
      if (wakeWordRecognitionRef.current) {
        try {
          wakeWordRecognitionRef.current.stop();
        } catch (err) {
          // Ignore errors
        }
        wakeWordRecognitionRef.current = null;
      }

      // Stop animation frame
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = undefined;
      }

      // Stop audio stream
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }

      // Clean up audio context
      if (microphoneRef.current) {
        microphoneRef.current.disconnect();
        microphoneRef.current = null;
      }

      if (audioContextRef.current) {
        audioContextRef.current.close();
        audioContextRef.current = null;
      }

      analyserRef.current = null;
      isListeningRef.current = false;
      isWakeWordListeningRef.current = false;
    };
  }, []);

  return (
    <div className={`relative ${className}`}>
      <div
        className="relative w-full rounded-lg overflow-hidden bg-black/5 dark:bg-white/5 cursor-pointer transition-opacity hover:opacity-90 active:opacity-80"
        onClick={isListening ? stopListening : startListening}
        role="button"
        tabIndex={0}
        aria-label={isListening ? "Stop listening" : "Start listening"}
      >
        <SoundWave
          amplitude={amplitude}
          color={color}
          lineCount={lineCount}
          height={height}
        />
      </div>

      {/* Control buttons */}
      <div className="mt-4 flex items-center justify-center gap-3 flex-wrap">
        <button
          onClick={(e) => {
            e.stopPropagation();
            if (isListening) {
              stopListening();
            } else {
              startPressToTalk();
            }
          }}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg border transition-colors ${
            isListening
              ? "border-red-300 dark:border-red-700 bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/30"
              : "border-blue-300 dark:border-blue-700 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-800"
          }`}
          aria-label={isListening ? "Stop listening" : "Press to talk"}
        >
          <Radio className="h-4 w-4" />
          <span className="text-sm font-medium">
            {isListening ? "Stop" : "Press to Talk"}
          </span>
        </button>

        <button
          onClick={(e) => {
            e.stopPropagation();
            toggleMicMute();
          }}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg border transition-colors ${
            isMicMuted
              ? "border-red-300 dark:border-red-700 bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300"
              : "border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900/20 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          }`}
          aria-label={isMicMuted ? "Unmute microphone" : "Mute microphone"}
        >
          {isMicMuted ? (
            <>
              <MicOff className="h-4 w-4" />
              <span className="text-sm font-medium">Mic Muted</span>
            </>
          ) : (
            <>
              <Mic className="h-4 w-4" />
              <span className="text-sm font-medium">Mic On</span>
            </>
          )}
        </button>

        <button
          onClick={(e) => {
            e.stopPropagation();
            setIsWakeWordEnabled(!isWakeWordEnabled);
            // If currently listening and wake word is being disabled, restart
            if (isListening || isWakeWordMode) {
              stopListening();
              setTimeout(() => {
                startListening();
              }, 300);
            }
          }}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg border transition-colors ${
            !isWakeWordEnabled
              ? "border-orange-300 dark:border-orange-700 bg-orange-50 dark:bg-orange-900/20 text-orange-700 dark:text-orange-300"
              : "border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900/20 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          }`}
          aria-label={
            isWakeWordEnabled ? "Disable wake word" : "Enable wake word"
          }
        >
          {isWakeWordEnabled ? (
            <>
              <Volume2 className="h-4 w-4" />
              <span className="text-sm font-medium">Wake Word On</span>
            </>
          ) : (
            <>
              <VolumeX className="h-4 w-4" />
              <span className="text-sm font-medium">Wake Word Off</span>
            </>
          )}
        </button>
      </div>

      <div className="mt-4 flex flex-col items-center gap-3 w-full">
        {error && (
          <p className="text-sm text-red-500 dark:text-red-400 text-center">
            {error}
          </p>
        )}

        {!isSupported && (
          <p className="text-sm text-yellow-500 dark:text-yellow-400 text-center">
            ⚠️ Speech Recognition is not supported in this browser. Audio
            visualization will still work.
          </p>
        )}

        {isWakeWordMode && !isListening && isWakeWordEnabled && (
          <div className="mt-2 w-full max-w-2xl">
            <div className="rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-900/20 p-3">
              <p className="text-sm text-blue-700 dark:text-blue-300 text-center">
                🎤 Listening for wake word: <strong>"Hey Mina"</strong>
              </p>
            </div>
          </div>
        )}

        {!isWakeWordEnabled && !isListening && (
          <div className="mt-2 w-full max-w-2xl">
            <div className="rounded-lg border border-orange-200 dark:border-orange-800 bg-orange-50 dark:bg-orange-900/20 p-3">
              <p className="text-sm text-orange-700 dark:text-orange-300 text-center">
                ⚠️ Wake word is disabled. Click to start listening directly.
              </p>
            </div>
          </div>
        )}

        {wakeWordDetected && (
          <div className="mt-2 w-full max-w-2xl">
            <div className="rounded-lg border border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-900/20 p-3">
              <p className="text-sm text-green-700 dark:text-green-300 text-center font-semibold">
                ✓ Wake word detected! Listening...
              </p>
            </div>
          </div>
        )}

        {transcript && (
          <div className="mt-4 w-full max-w-2xl">
            <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 p-4">
              <h3 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-2">
                Transcript:
              </h3>
              <p className="text-base text-zinc-900 dark:text-zinc-100 whitespace-pre-wrap break-words">
                {transcript}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
