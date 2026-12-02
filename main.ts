import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const COMPETITION = "boost-x-daily-20261202-0600";
const POST_PATTERN = /^https:\/\/(x\.com|twitter\.com)\/[^/]+\/status\/[0-9]+$/;

type PostCheck = {
  url: string;
  valid: boolean;
  reason: string;
};

function readPosts(botDir: string): string[] {
  const raw = readFileSync(join(botDir, "POSTS.json"), "utf8");
  const parsed: unknown = JSON.parse(raw);
  if (typeof parsed !== "object" || parsed === null) {
    throw new Error("POSTS.json is not an object");
  }
  const posts: unknown = (parsed as { posts?: unknown }).posts;
  if (!Array.isArray(posts)) {
    throw new Error("POSTS.json has no posts array");
  }
  const urls: string[] = [];
  for (const entry of posts) {
    if (typeof entry !== "string") {
      throw new Error("POSTS.json holds a non-string entry");
    }
    urls.push(entry);
  }
  if (urls.length < 1 || urls.length > 4) {
    throw new Error(`POSTS.json must hold 1 to 4 posts, found ${urls.length}`);
  }
  return urls;
}

function parseHandle(url: string): string | null {
  const match = /^https:\/\/(?:x\.com|twitter\.com)\/([^/]+)\/status\/[0-9]+$/.exec(url);
  return match ? match[1] : null;
}

function checkPost(url: string, firstHandle: string | null): PostCheck {
  if (!POST_PATTERN.test(url)) {
    return { url, valid: false, reason: "not an x.com/twitter.com status URL" };
  }
  const handle = parseHandle(url);
  if (firstHandle !== null && handle !== firstHandle) {
    return { url, valid: false, reason: "different X account" };
  }
  return { url, valid: true, reason: "ok" };
}

function main(): void {
  const botDir = process.env.MAKEFUN_BOT_DIR ?? dirname(fileURLToPath(import.meta.url));
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? join(botDir, "output");
  mkdirSync(outDir, { recursive: true });
  try {
    const urls = readPosts(botDir);
    const firstHandle = parseHandle(urls[0]);
    const checks = urls.map((url) => checkPost(url, firstHandle));
    const valid = checks.filter((c) => c.valid);
    const invalid = checks.filter((c) => !c.valid);
    const report = {
      competition: COMPETITION,
      total: urls.length,
      valid: valid.length,
      invalid: invalid.length,
      posts: checks,
    };
    writeFileSync(join(outDir, "report.json"), JSON.stringify(report, null, 2) + "\n", "utf8");
    writeFileSync(
      join(outDir, "POSTS.json"),
      JSON.stringify({ posts: valid.map((c) => c.url) }, null, 2) + "\n",
      "utf8",
    );
    for (const entry of checks) {
      console.log(`${entry.valid ? "OK  " : "BAD "} ${entry.url} (${entry.reason})`);
    }
    console.log(`boost-x-daily-02: ${valid.length} valid / ${invalid.length} invalid of ${urls.length} posts`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const report = {
      competition: COMPETITION,
      total: 0,
      valid: 0,
      invalid: 0,
      posts: [],
      error: message,
    };
    writeFileSync(join(outDir, "report.json"), JSON.stringify(report, null, 2) + "\n", "utf8");
    console.log(`boost-x-daily-02: failed to read POSTS.json (${message})`);
  }
}

main();
