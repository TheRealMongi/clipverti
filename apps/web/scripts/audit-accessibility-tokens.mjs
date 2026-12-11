// Contrast guard for enabled semantic token pairs; rendered states need browser review.
import { readFile } from "node:fs/promises";

const css = await readFile(
  new URL("../src/app/tokens.css", import.meta.url),
  "utf8",
);
const pairs = [
  ["foreground", "background"],
  ["card-foreground", "card"],
  ["popover-foreground", "popover"],
  ["secondary-foreground", "secondary"],
  ["muted-foreground", "background"],
  ["muted-foreground", "card"],
  ["muted-foreground", "secondary"],
  ["accent-foreground", "accent"],
  ["primary-foreground", "primary"],
  ["primary-foreground", "primary-hover"],
  ["link", "background"],
  ["link", "card"],
  ["destructive", "card"],
  ["destructive-foreground", "destructive"],
  ["success", "background"],
  ["success-foreground", "success"],
  ["warning", "background"],
  ["warning-foreground", "warning"],
  ["google-text", "google-fill"],
  ...["background", "card", "popover", "secondary", "accent"].map((bg) => [
    "ring",
    bg,
    3,
  ]),
  ["input", "background", 3],
  ["input", "card", 3],
];
function luminance(hex) {
  if (!/^#[\da-f]{3}([\da-f]{3})?$/i.test(hex ?? ""))
    throw Error(`Expected opaque hex token, got ${hex}`);
  const full =
    hex.length === 4
      ? [...hex.slice(1)].map((c) => c + c).join("")
      : hex.slice(1);
  const rgb = full
    .match(/../g)
    .map((c) => parseInt(c, 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
}
let inherited = {};
const results = [];
for (const selector of [":root", ".dark"]) {
  const body = css.split(`${selector} {`)[1]?.split("}")[0];
  if (!body) throw Error(`Missing ${selector} theme`);
  const tokens = {
    ...inherited,
    ...Object.fromEntries(
      [...body.matchAll(/--([\w-]+):\s*(#[\da-f]+)\s*;/gi)].map((m) => [
        m[1],
        m[2],
      ]),
    ),
  };
  inherited = tokens;
  for (const [foreground, background, minimum = 4.5] of pairs) {
    const a = luminance(tokens[foreground]),
      b = luminance(tokens[background]);
    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    results.push({
      theme: selector,
      foreground,
      background,
      ratio,
      minimum,
      passed: ratio >= minimum,
    });
  }
}
const passed = results.every((r) => r.passed);
console.log(
  JSON.stringify(
    {
      passed,
      pairs: results,
      scope:
        "Opaque semantic tokens, including solid focus outline; rendered/translucent/disabled states require separate review.",
    },
    null,
    2,
  ),
);
if (!passed) process.exitCode = 1;
