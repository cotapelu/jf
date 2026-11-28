import { describe, expect, it } from "vitest";
import {
  renderAccent,
  renderError,
  renderMuted,
  renderSuccess,
  renderWarning,
  styleAccent,
  styleError,
  styleMuted,
  styleSuccess,
  styleText,
  styleWarning,
} from "../extensions/utils/render-utils.js";

/** A theme that marks every colour, so the assertions can identify it. */
const theme = {
  fg: (color: string, text: string) => `[${color}]${text}[/${color}]`,
};

describe("render utilities", () => {
  it("renders a coloured text component", () => {
    const cases = [
      { render: renderError, color: "error" },
      { render: renderSuccess, color: "success" },
      { render: renderMuted, color: "muted" },
      { render: renderAccent, color: "accent" },
      { render: renderWarning, color: "warning" },
    ];

    for (const testCase of cases) {
      const component = testCase.render(theme, "message");
      const lines = component.render(200).join("\n");
      expect(lines).toContain(`[${testCase.color}]message[/${testCase.color}]`);
    }
  });

  it("styles an inline string", () => {
    expect(styleError(theme, "message")).toBe("[error]message[/error]");
    expect(styleSuccess(theme, "message")).toBe("[success]message[/success]");
    expect(styleMuted(theme, "message")).toBe("[muted]message[/muted]");
    expect(styleAccent(theme, "message")).toBe("[accent]message[/accent]");
    expect(styleWarning(theme, "message")).toBe("[warning]message[/warning]");
    expect(styleText(theme, "message")).toBe("[text]message[/text]");
  });
});
