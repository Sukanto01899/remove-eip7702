import { styleText } from "util";

export function success(message: string): void {
  console.log(`${styleText(["green", "bold"], "✅")} ${message}`);
}

export function fail(message: string): void {
  console.error(`${styleText(["red", "bold"], "✖")} ${styleText("red", message)}`);
}

export function warn(message: string): void {
  console.log(`${styleText(["yellow", "bold"], "⚠")} ${styleText("yellow", message)}`);
}

export function info(message: string): void {
  console.log(styleText("cyan", message));
}

export function label(text: string): string {
  return styleText("bold", text);
}

export function dim(text: string): string {
  return styleText("dim", text);
}

export function link(url: string): string {
  return styleText(["underline", "blue"], url);
}

const SPINNER_FRAMES = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];

export function startSpinner(text: string) {
  // Animating with \r only makes sense on an interactive terminal — in a
  // piped/redirected output each \r-prefixed write becomes its own line.
  if (!process.stdout.isTTY) {
    console.log(text);
    return { stop(finalMessage?: string) { if (finalMessage) console.log(finalMessage); } };
  }

  let i = 0;
  const render = () => process.stdout.write(`\r${styleText("cyan", SPINNER_FRAMES[i])} ${text}`);
  render();
  const interval = setInterval(() => {
    i = (i + 1) % SPINNER_FRAMES.length;
    render();
  }, 80);

  return {
    stop(finalMessage?: string) {
      clearInterval(interval);
      process.stdout.write(`\r${" ".repeat(text.length + 2)}\r`);
      if (finalMessage) console.log(finalMessage);
    },
  };
}
