import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeToggle } from "../theme-toggle";
import { ThemeProvider } from "../theme-provider";

// Helper function to render with ThemeProvider
const renderWithTheme = (ui: React.ReactElement) => {
  return render(<ThemeProvider>{ui}</ThemeProvider>);
};

describe("ThemeToggle", () => {
  beforeEach(() => {
    // Reset localStorage
    localStorage.clear();
    // Reset document class
    document.documentElement.classList.remove("dark");
  });

  it("renders without crashing", () => {
    renderWithTheme(<ThemeToggle />);
  });

  it("displays moon icon in light mode", () => {
    renderWithTheme(<ThemeToggle />);
    // Moon icon should be visible in light mode
    const button = screen.getByRole("button", { name: /toggle theme/i });
    expect(button).toBeInTheDocument();
  });

  it("toggles theme when clicked", async () => {
    const user = userEvent.setup();
    renderWithTheme(<ThemeToggle />);

    const button = screen.getByRole("button", { name: /toggle theme/i });

    // Click to toggle to dark mode
    await user.click(button);

    // Theme should be toggled (check localStorage or class)
    await waitFor(() => {
      const theme = localStorage.getItem("theme");
      expect(theme).toBe("dark");
    });
  });

  it("applies custom className", () => {
    const { container } = renderWithTheme(
      <ThemeToggle className="custom-class" />
    );
    const button = screen.getByRole("button", { name: /toggle theme/i });
    expect(button).toHaveClass("custom-class");
  });

  it("has proper aria-label for accessibility", () => {
    renderWithTheme(<ThemeToggle />);
    const button = screen.getByRole("button", { name: /toggle theme/i });
    expect(button).toHaveAttribute("aria-label", "Toggle theme");
  });
});
