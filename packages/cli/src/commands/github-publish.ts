import { log } from "@clack/prompts";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type {
  CommonYargsArgv,
  StrictYargsOptionsToInterface,
} from "./yargs-types";

const execFileAsync = promisify(execFile);

export const parseGithubRepository = (value: string) => {
  const repository = value
    .trim()
    .replace(/^https:\/\/github\.com\//, "")
    .replace(/\.git$/, "")
    .replace(/\/$/, "");
  if (/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository) === false) {
    throw new Error(
      "TARGET_GITHUB_REPO must look like owner/name, without a token"
    );
  }
  return repository;
};

const excludedPath = (file: string) => {
  const normalized = file.replaceAll("\\", "/").replace(/^\.\//, "");
  const name = normalized.split("/").pop() ?? normalized;
  return (
    normalized === "node_modules" ||
    normalized.startsWith("node_modules/") ||
    normalized.includes("/node_modules/") ||
    normalized === "dist" ||
    normalized.startsWith("dist/") ||
    name === ".env" ||
    name.startsWith(".env.")
  );
};

export type GitRunner = (
  args: readonly string[],
  options?: { allowFailure?: boolean }
) => Promise<{ stdout: string; stderr: string }>;

const createGitRunner = (cwd: string, token: string): GitRunner => {
  const redact = (value: string) => value.split(token).join("[redacted]");
  return async (args, options) => {
    try {
      const result = await execFileAsync("git", [...args], {
        cwd,
        encoding: "utf8",
        maxBuffer: 10 * 1024 * 1024,
      });
      return {
        stdout: redact(result.stdout),
        stderr: redact(result.stderr),
      };
    } catch (error) {
      const failure = error as {
        stdout?: string;
        stderr?: string;
        message?: string;
      };
      if (options?.allowFailure) {
        return {
          stdout: redact(failure.stdout ?? ""),
          stderr: redact(failure.stderr ?? failure.message ?? ""),
        };
      }
      throw new Error(
        redact(failure.stderr || failure.message || "git command failed")
      );
    }
  };
};

/**
 * Pushes the project directory produced by `webstudio sync` and `webstudio build`.
 * It does not export the site a second time.
 */
export const publishGithubRepository = async ({
  repository,
  token,
  cwd,
  git = createGitRunner(cwd, token),
}: {
  repository: string;
  token: string;
  cwd: string;
  git?: GitRunner;
}) => {
  const target = parseGithubRepository(repository);
  if (token.trim() === "") {
    throw new Error("GITHUB_TOKEN is not set");
  }
  const inside = await git(["rev-parse", "--is-inside-work-tree"], {
    allowFailure: true,
  });
  if (inside.stdout.trim() !== "true") {
    await git(["init", "-b", "main"]);
  }
  await git([
    "add",
    "-A",
    "--",
    ".",
    ":!node_modules",
    ":!dist",
    ":!.env",
    ":!.env.*",
    ":!**/.env",
    ":!**/.env.*",
  ]);
  const staged = await git(["diff", "--cached", "--name-only"]);
  for (const file of staged.stdout.split("\n").filter(Boolean)) {
    if (excludedPath(file)) {
      await git(["reset", "-q", "--", file], { allowFailure: true });
    }
  }
  const kept = await git(["diff", "--cached", "--name-only"]);
  if (kept.stdout.trim() !== "") {
    await git([
      "-c",
      `user.email=${process.env.GIT_AUTHOR_EMAIL ?? "webstudio@localhost"}`,
      "-c",
      `user.name=${process.env.GIT_AUTHOR_NAME ?? "Webstudio"}`,
      "commit",
      "-m",
      "Publish Webstudio site",
    ]);
  }
  const head = await git(["rev-parse", "--verify", "HEAD"], {
    allowFailure: true,
  });
  if (head.stdout.trim() === "") {
    throw new Error(
      "Nothing to publish. Run webstudio sync and webstudio build first."
    );
  }
  await git([
    "-c",
    `http.extraheader=AUTHORIZATION: bearer ${token}`,
    "push",
    `https://github.com/${target}.git`,
    "HEAD:main",
  ]);
  return target;
};

export const githubPublishOptions = (yargs: CommonYargsArgv) =>
  yargs.option("repo", {
    type: "string",
    describe:
      "GitHub repository owner/name. Defaults to TARGET_GITHUB_REPO. The token is read from GITHUB_TOKEN and is not accepted as a flag.",
  });

export const githubPublish = async (
  options: StrictYargsOptionsToInterface<typeof githubPublishOptions>
) => {
  const repository = options.repo || process.env.TARGET_GITHUB_REPO || "";
  const token = process.env.GITHUB_TOKEN ?? "";
  try {
    const target = await publishGithubRepository({
      repository,
      token,
      cwd: process.cwd(),
    });
    log.success(
      `Pushed the current CLI project to https://github.com/${target}`
    );
  } catch (error) {
    log.error(error instanceof Error ? error.message : "GitHub publish failed");
    throw error;
  }
};
