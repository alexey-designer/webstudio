import { expect, test } from "vitest";
import {
  parseGithubRepository,
  publishGithubRepository,
  type GitRunner,
} from "./github-publish";

test("accepts owner/name and a GitHub URL", () => {
  expect(parseGithubRepository("acme/site")).toBe("acme/site");
  expect(parseGithubRepository("https://github.com/acme/site.git")).toBe(
    "acme/site"
  );
  expect(() =>
    parseGithubRepository("https://user:token@github.com/acme/site")
  ).toThrow("without a token");
});

test("commits the CLI project and pushes without putting the token in the remote URL", async () => {
  const calls: string[][] = [];
  const git: GitRunner = async (args) => {
    calls.push([...args]);
    const command = args.join(" ");
    if (command.startsWith("rev-parse --is-inside-work-tree")) {
      return { stdout: "true\n", stderr: "" };
    }
    if (command === "diff --cached --name-only") {
      const listed = calls.filter((call) => call.join(" ") === command).length;
      return {
        stdout: listed === 1 ? "public/search-index.json\n.env\n" : "",
        stderr: "",
      };
    }
    if (command.startsWith("rev-parse --verify")) {
      return { stdout: "abc\n", stderr: "" };
    }
    return { stdout: "", stderr: "" };
  };

  await expect(
    publishGithubRepository({
      repository: "acme/site",
      token: "secret-token",
      cwd: "/tmp/site",
      git,
    })
  ).resolves.toBe("acme/site");

  const push = calls.find((args) => args.includes("push"));
  expect(push).toContain("https://github.com/acme/site.git");
  expect(push?.join(" ")).toContain("bearer secret-token");
  expect(push?.join(" ")).not.toContain("secret-token@");
  expect(calls.some((args) => args.includes(".env"))).toBe(true);
});

test("refuses to publish without a token", async () => {
  await expect(
    publishGithubRepository({
      repository: "acme/site",
      token: " ",
      cwd: "/tmp/site",
      git: async () => ({ stdout: "", stderr: "" }),
    })
  ).rejects.toThrow("GITHUB_TOKEN is not set");
});
