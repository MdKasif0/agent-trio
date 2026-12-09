import axe from "axe-core";

/**
 * Runs axe-core (WCAG 2.0/2.1/2.2 A + AA rules) on rendered markup and fails with a readable list.
 * Colour contrast is checked separately against the design tokens (jsdom can't compute styles).
 */
export async function expectNoA11yViolations(container: Element) {
  const results = await axe.run(container, {
    runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] },
    rules: { "color-contrast": { enabled: false }, region: { enabled: false } },
  });
  const report = results.violations.map((v) => `${v.id}: ${v.help}\n  ${v.nodes.map((n) => n.html).join("\n  ")}`);
  if (report.length) throw new Error(`axe found ${report.length} accessibility violation(s):\n${report.join("\n")}`);
}
