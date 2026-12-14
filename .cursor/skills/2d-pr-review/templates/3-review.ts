import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
import { z } from "zod";

const checklistPath = "[CHECKLIST_PATH]";
const sddPath = "[SDD_PATH]";
const touchedPath = "reports/invariants-touched.txt";

const Verdict = z.object({
  goal_restated: z.string(),
  goal_delivered: z.boolean(),
  nothing_beyond_goal: z.boolean(),
  invariants_touched: z.array(z.string()),
  invariants_tested: z.boolean(),
  states_covered: z.boolean(),
  states_added_and_flagged: z.array(z.string()),
  design_reuse: z.boolean(),
  scope: z.enum(["feature", "refactor", "gate"]),
  scope_complete: z.boolean(),
  gates_weakened: z.boolean(),
  bugs: z.array(z.object({ file: z.string(), line: z.number(), issue: z.string() })),
});

type Verdict = z.infer<typeof Verdict>;

const env = (name: string): string | undefined => process.env[name];

const summary = (text: string): void => {
  const path = env("GITHUB_STEP_SUMMARY");
  if (path !== undefined) appendFileSync(path, `${text}\n`);
  console.log(text);
};

const passes = (verdict: Verdict): boolean =>
  verdict.goal_delivered &&
  verdict.nothing_beyond_goal &&
  verdict.invariants_tested &&
  verdict.states_covered &&
  verdict.design_reuse &&
  verdict.scope_complete &&
  !verdict.gates_weakened &&
  verdict.bugs.length === 0;

interface PullRequestEvent {
  readonly pull_request: { readonly number: number; readonly title: string; readonly body: string | null };
}

const postComment = async (number: number, body: string): Promise<void> => {
  const token = env("GITHUB_TOKEN");
  const repository = env("GITHUB_REPOSITORY");
  if (token === undefined || repository === undefined) return;
  const response = await fetch(
    `https://api.github.com/repos/${repository}/issues/${String(number)}/comments`,
    {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, accept: "application/vnd.github+json" },
      body: JSON.stringify({ body }),
    },
  );
  if (!response.ok) summary(`Posting the review comment returned ${String(response.status)}.`);
};

const main = async (): Promise<number> => {
  if (env("ANTHROPIC_API_KEY") === undefined || env("ANTHROPIC_API_KEY") === "") {
    summary("### review\n\nNot run: the repository has no ANTHROPIC_API_KEY secret. The job is advisory.");
    return 0;
  }
  const eventPath = env("GITHUB_EVENT_PATH");
  if (eventPath === undefined) {
    summary("### review\n\nNot run: no pull request event.");
    return 0;
  }
  const event = JSON.parse(readFileSync(eventPath, "utf8")) as PullRequestEvent;
  const base = env("GITHUB_BASE_REF") ?? "main";
  const diff = execFileSync("git", ["diff", `origin/${base}...HEAD`], {
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
  });
  const prompt = [
    "<checklist>",
    readFileSync(checklistPath, "utf8"),
    "</checklist>",
    "<sdd>",
    readFileSync(sddPath, "utf8"),
    "</sdd>",
    "<invariants_touched>",
    readFileSync(touchedPath, "utf8"),
    "</invariants_touched>",
    "<pull_request_title>",
    event.pull_request.title,
    "</pull_request_title>",
    "<pull_request_description>",
    event.pull_request.body ?? "",
    "</pull_request_description>",
    "<diff>",
    diff,
    "</diff>",
    "Design frames are not available to this job; judge states_covered from the design document cited in the description.",
    "Fill the JSON exactly as the checklist defines it. Every bug states the input and the wrong result in one plain sentence. Leave out anything you cannot show from the diff.",
  ].join("\n");
  const client = new Anthropic();
  const response = await client.beta.messages.parse({
    model: "claude-opus-5-5",
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    thinking: { type: "adaptive" },
    output_config: { effort: "high", format: betaZodOutputFormat(Verdict) },
    messages: [{ role: "user", content: prompt }],
  });
  if (response.stop_reason === "refusal" || response.parsed_output === null) {
    summary(`### review\n\nNo verdict: the model stopped with ${String(response.stop_reason)}.`);
    return 1;
  }
  const verdict = response.parsed_output;
  const body = `### Verification layer (advisory)\n\n\`\`\`json\n${JSON.stringify(verdict, null, 2)}\n\`\`\``;
  summary(body);
  await postComment(event.pull_request.number, body);
  return passes(verdict) ? 0 : 1;
};

process.exitCode = await main();
