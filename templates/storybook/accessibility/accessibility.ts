type AccessibilityStandard = "WCAG-2.1-AA" | "WCAG-2.2-AA";

export function createAccessibilityParameters(standard: AccessibilityStandard) {
  const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
  if (standard === "WCAG-2.2-AA") tags.push("wcag22aa");

  return {
    a11y: {
      options: { runOnly: { type: "tag" as const, values: tags } },
    },
  };
}
