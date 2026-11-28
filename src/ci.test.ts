// @vitest-environment node
/** The CI workflows hold to the rules that keep them safe to run. */
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const workflows = readdirSync(".github/workflows")
  .filter((name) => name.endsWith(".yml"))
  .map((name) => ({ name, text: readFileSync(`.github/workflows/${name}`, "utf8") }));

/** A step's lines: the line that starts it and what's indented under it. */
function stepFrom(lines: string[], at: number, indent: number) {
  const rest = lines.slice(at + 1);
  const end = rest.findIndex((next) => next.trim() !== "" && next.search(/\S/) <= indent);
  return end === -1 ? rest : rest.slice(0, end);
}

/** Each `actions/checkout` step in a workflow. */
function checkoutSteps(text: string) {
  const lines = text.split("\n");
  return lines.flatMap((line, at) => {
    const step = /^(\s*)- uses: actions\/checkout@/.exec(line);
    return step ? [[line, ...stepFrom(lines, at, step[1]?.length ?? 0)].join("\n")] : [];
  });
}

describe("every workflow", () => {
  // checkout leaves the job's token in .git/config for later steps to push with. Nothing
  // here pushes (Vercel deploys on its own), so no step after checkout gets to read it.
  it("checks out without keeping the token", () => {
    const steps = workflows.flatMap(({ name, text }) => checkoutSteps(text).map((step) => ({ name, step })));
    expect(steps.length).toBeGreaterThan(0);
    for (const { name, step } of steps) {
      expect(step, name).toMatch(/\n\s+persist-credentials: false\s*(\n|$)/);
    }
  });
});
