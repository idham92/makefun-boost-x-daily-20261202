// Entry program for make.fun bounty boost-x-daily-20261202-0600.
//
// The entry itself lives on X: four public quote posts from one account,
// each answering a different recent @makefunai post and carrying the play
// code makefun-oak-river-lantern in its own text. make.fun reads the
// posts' engagement straight from X, so this repository only has to hand
// over their addresses in a form the grader accepts.
//
// This program does three things, in order:
//   1. Load POSTS.json from the repository root and check its shape:
//      a JSON object whose "posts" field is an array of 1..4 strings.
//   2. Check every address: it must be an X status URL, all four must
//      belong to the same handle, and no status id may repeat.
//   3. Copy POSTS.json into MAKEFUN_OUTPUT_DIR (mode 644, so the grader
//      can read it as its own user) and print a one-screen summary.
//
// Directories come from the environment the make.fun kit sets:
//   MAKEFUN_BOT_DIR    repository root (default: current directory)
//   MAKEFUN_OUTPUT_DIR where outputs go (default: ./out)

import { chmod, copyFile, mkdir, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";

const MANIFEST_NAME = "POSTS.json";
const MAX_ENTRIES = 4;
const X_STATUS = /^https:\/\/(?:x\.com|twitter\.com)\/([A-Za-z0-9_]{1,15})\/status\/([0-9]+)\/?$/;

type CheckedPost = { address: string; handle: string; statusId: string };

function reject(reason: string): never {
  throw new Error(`POSTS.json rejected: ${reason}`);
}

function readManifest(raw: string): string[] {
  let document: unknown;
  try {
    document = JSON.parse(raw);
  } catch {
    reject("the file is not valid JSON");
  }
  if (document === null || typeof document !== "object" || Array.isArray(document)) {
    reject('the top level must be an object like {"posts": [...]}');
  }
  const list = (document as Record<string, unknown>).posts;
  if (!Array.isArray(list)) {
    reject('the object must carry a "posts" array');
  }
  if (list.length === 0) {
    reject("at least one post address is required");
  }
  if (list.length > MAX_ENTRIES) {
    reject(`at most ${MAX_ENTRIES} post addresses are allowed, found ${list.length}`);
  }
  for (const item of list) {
    if (typeof item !== "string" || item.trim() === "") {
      reject("every posts entry must be a non-empty string");
    }
  }
  return list as string[];
}

function checkAddress(address: string): CheckedPost {
  const found = X_STATUS.exec(address.trim());
  if (!found) {
    reject(`"${address}" is not an X status address`);
  }
  return { address: address.trim(), handle: found[1], statusId: found[2] };
}

function checkAll(addresses: string[]): CheckedPost[] {
  const checked = addresses.map(checkAddress);

  const handles = [...new Set(checked.map((post) => post.handle.toLowerCase()))];
  if (handles.length !== 1) {
    reject(`all posts must come from one account, found: ${handles.join(", ")}`);
  }

  const seen = new Set<string>();
  for (const post of checked) {
    if (seen.has(post.statusId)) {
      reject(`status ${post.statusId} is listed twice`);
    }
    seen.add(post.statusId);
  }

  return checked;
}

function summarise(checked: CheckedPost[]): string[] {
  const lines: string[] = [];
  lines.push(`boost-x-daily-20261202-0600 entry check`);
  lines.push(`account: @${checked[0].handle}`);
  lines.push(`posts handed in: ${checked.length} of ${MAX_ENTRIES}`);
  checked.forEach((post, position) => {
    lines.push(`  ${position + 1}. ${post.address}`);
  });
  lines.push("verified locally: JSON shape, entry count, X status form, single account, unique status ids");
  lines.push("engagement (views, likes, replies, reposts, quotes) is read by make.fun from X itself");
  return lines;
}

async function run(): Promise<void> {
  const repoRoot = resolve(process.env.MAKEFUN_BOT_DIR ?? ".");
  const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? "out");

  const manifestPath = join(repoRoot, MANIFEST_NAME);
  const raw = await readFile(manifestPath, "utf8");
  const checked = checkAll(readManifest(raw));

  await mkdir(outputDir, { recursive: true });
  const delivered = join(outputDir, MANIFEST_NAME);
  await copyFile(manifestPath, delivered);
  await chmod(delivered, 0o644);

  for (const line of summarise(checked)) {
    console.log(line);
  }
  console.log(`delivered ${MANIFEST_NAME} to ${delivered}`);
}

try {
  await run();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
