import { NextRequest, NextResponse } from "next/server";

const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL;
const OLLAMA_MODEL = process.env.OLLAMA_MODEL;

export async function POST(request: NextRequest) {
  try {
    const { message, conversationHistory } = await request.json();

    if (!message || typeof message !== "string") {
      return NextResponse.json(
        { error: "Message is required and must be a string" },
        { status: 400 }
      );
    }

    // Prepare messages for Ollama API
    const messages = conversationHistory
      ? [...conversationHistory, { role: "user", content: message }]
      : [{ role: "user", content: message }];

    // Call Ollama API
    const response = await fetch(`${OLLAMA_BASE_URL}/api/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: OLLAMA_MODEL,
        messages: messages,
        stream: false,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Ollama API error:", errorText);
      return NextResponse.json(
        {
          error: "Failed to get response from Ollama",
          details: errorText,
        },
        { status: response.status }
      );
    }

    const data = await response.json();

    // Handle different Ollama response formats
    let responseMessage = "";
    if (data.message?.content) {
      responseMessage = data.message.content;
    } else if (data.response) {
      responseMessage = data.response;
    } else if (typeof data === "string") {
      responseMessage = data;
    } else {
      responseMessage = JSON.stringify(data);
    }

    return NextResponse.json({
      message: responseMessage,
      done: data.done !== false,
    });
  } catch (error) {
    console.error("Error calling Ollama:", error);
    return NextResponse.json(
      {
        error: "Internal server error",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
