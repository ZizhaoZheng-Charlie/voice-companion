import { NextRequest, NextResponse } from "next/server";

const TTS_SERVER_URL = process.env.TTS_SERVER_URL || "http://localhost:3001";

export async function POST(request: NextRequest) {
  try {
    const { text, language, speakerWav, speakerId } = await request.json();

    if (!text || typeof text !== "string" || text.trim().length === 0) {
      return NextResponse.json(
        { error: "Text is required and must be a non-empty string" },
        { status: 400 }
      );
    }

    // Call Express TTS server (using /tts endpoint)
    const response = await fetch(`${TTS_SERVER_URL}/tts`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        text: text.trim(),
        language: language || "en",
        voice: speakerWav || null, // Use voice parameter (matches server example)
        speakerWav: speakerWav, // Also send for backward compatibility
        speakerId: speakerId || "female", // Default to female voice
      }),
    });

    // Check if response is OK and is actually audio
    const contentType = response.headers.get("content-type");

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({
        error: "Failed to synthesize speech",
      }));
      console.error("TTS Server error:", errorData);
      return NextResponse.json(errorData, { status: response.status });
    }

    // Check if we received audio data
    if (!contentType || !contentType.includes("audio")) {
      const errorText = await response.text().catch(() => "Unknown error");
      console.error("TTS Server returned non-audio response:", errorText);
      return NextResponse.json(
        {
          error: "TTS service returned invalid response",
          details: errorText,
        },
        { status: 500 }
      );
    }

    // Get audio data
    const audioBuffer = await response.arrayBuffer();

    // Validate audio buffer is not empty
    if (audioBuffer.byteLength === 0) {
      console.error("TTS Server returned empty audio buffer");
      return NextResponse.json(
        {
          error: "No audio data received from TTS server",
        },
        { status: 500 }
      );
    }

    // Return audio as blob
    return new NextResponse(audioBuffer, {
      headers: {
        "Content-Type": "audio/wav",
        "Content-Length": audioBuffer.byteLength.toString(),
      },
    });
  } catch (error) {
    console.error("Error calling TTS server:", error);
    return NextResponse.json(
      {
        error: "Internal server error",
        details:
          error instanceof Error ? error.message : "Unknown error occurred",
      },
      { status: 500 }
    );
  }
}
