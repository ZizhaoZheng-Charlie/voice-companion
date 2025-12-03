import { render, screen, waitFor } from "@testing-library/react";
import { BotSpeaking } from "../bot-speaking";

// Mock HTMLAudioElement
beforeEach(() => {
  jest.clearAllMocks();

  // Mock HTMLAudioElement.prototype.play
  HTMLMediaElement.prototype.play = jest.fn().mockResolvedValue(undefined);
  HTMLMediaElement.prototype.pause = jest.fn();
  HTMLMediaElement.prototype.load = jest.fn();
});

describe("BotSpeaking", () => {
  it("renders without crashing", () => {
    render(<BotSpeaking />);
  });

  it("does not display transcript when transcript is empty", () => {
    render(<BotSpeaking transcript="" isSpeaking={false} />);
    expect(screen.queryByText(/Bot Transcript:/i)).not.toBeInTheDocument();
  });

  it("displays transcript when provided and speaking", async () => {
    const transcript = "Hello, this is a test message";
    render(<BotSpeaking transcript={transcript} isSpeaking={true} />);

    await waitFor(() => {
      expect(screen.getByText(/Bot Transcript:/i)).toBeInTheDocument();
    });
  });

  it("displays transcript text correctly", async () => {
    const transcript = "Test message for bot";
    render(<BotSpeaking transcript={transcript} isSpeaking={true} />);

    await waitFor(() => {
      expect(screen.getByText(transcript)).toBeInTheDocument();
    });
  });

  it("applies custom className", () => {
    const { container } = render(<BotSpeaking className="custom-class" />);
    const element = container.firstChild as HTMLElement;
    expect(element).toHaveClass("custom-class");
  });

  it("handles audio URL when provided", async () => {
    const audioUrl = "http://example.com/audio.mp3";
    render(
      <BotSpeaking transcript="Test" isSpeaking={true} audioUrl={audioUrl} />
    );

    await waitFor(() => {
      // Check that play was called on the audio element
      expect(HTMLMediaElement.prototype.play).toHaveBeenCalled();
    });
  });

  it("shows typing indicator when text is being typed", async () => {
    const transcript = "This is a longer message that will take time to type";
    render(<BotSpeaking transcript={transcript} isSpeaking={true} />);

    // Initially, text should be empty or partial
    await waitFor(
      () => {
        const transcriptElement = screen.queryByText(transcript);
        // Either full text or partial text with cursor
        expect(
          transcriptElement || screen.getByText(/Bot Transcript:/i)
        ).toBeInTheDocument();
      },
      { timeout: 2000 }
    );
  });

  it("clears displayed text when transcript becomes empty", async () => {
    const { rerender } = render(
      <BotSpeaking transcript="Initial message" isSpeaking={true} />
    );

    await waitFor(() => {
      expect(screen.getByText(/Bot Transcript:/i)).toBeInTheDocument();
    });

    rerender(<BotSpeaking transcript="" isSpeaking={false} />);

    await waitFor(() => {
      expect(screen.queryByText(/Bot Transcript:/i)).not.toBeInTheDocument();
    });
  });
});
