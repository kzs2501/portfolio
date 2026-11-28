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

/** Each `run:` command in a workflow, a block's lines included. */
function runCommands(text: string) {
  const lines = text.split("\n");
  return lines.flatMap((line, at) => {
    const run = /^(\s*)(?:- )?run:\s*(.*)$/.exec(line);
    if (!run) return [];
    const value = run[2] ?? "";
    return [/^[|>]/.test(value) ? stepFrom(lines, at, run[1]?.length ?? 0).join("\n") : value];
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

  // An expression in a command is pasted into the script before the shell reads it, so a
  // value someone else controls (a branch name, a title) could become a command. Values
  // reach a command through env, where the shell only ever sees them as data.
  it("passes values to commands through env, never pasted into them", () => {
    const commands = workflows.flatMap(({ name, text }) => runCommands(text).map((command) => ({ name, command })));
    expect(commands.length).toBeGreaterThan(0);
    for (const { name, command } of commands) {
      expect(command, name).not.toContain("${{");
    }
  });
});

describe("Dependabot", () => {
  // A hijacked release is usually caught and pulled within days. Waiting before proposing
  // a new version keeps one out of a pull request in that window; security updates don't
  // wait.
  const ecosystems = readFileSync(".github/dependabot.yml", "utf8")
    .split(/\n {2}- package-ecosystem: /)
    .slice(1);

  it("waits before proposing a new release, longer for a major or an action", () => {
    expect(ecosystems.map((block) => block.split("\n")[0])).toEqual(["npm", "github-actions"]);
    const [npm = "", actions = ""] = ecosystems;
    expect(npm).toMatch(/\n {4}cooldown:\n {6}default-days: 3\n {6}semver-major-days: 7\n/);
    expect(actions).toMatch(/\n {4}cooldown:\n {6}default-days: 7\n/);
  });
});
