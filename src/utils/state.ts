import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import type { PostMap, PostState } from "../types.js";
import { logger } from "./logger.js";

const STATE_FILE = ".postmap.json";

export async function loadState(): Promise<PostMap> {
  try {
    const content = await fs.readFile(STATE_FILE, "utf-8");
    const rawState = JSON.parse(content);

    // Migration logic: Convert string URLs to PostState objects
    for (const slug in rawState) {
      for (const platform in rawState[slug]) {
        if (typeof rawState[slug][platform] === "string") {
          rawState[slug][platform] = {
            url: rawState[slug][platform],
            lastUpdated: new Date().toISOString(),
          } as PostState;
        }
      }
    }
    return rawState;
  } catch (error: any) {
    if (error.code === "ENOENT") {
      return {};
    }
    logger.error("Failed to load state file. It might be corrupted.", {
      error,
    });
    // Backup corrupted file
    try {
      await fs.copyFile(STATE_FILE, `${STATE_FILE}.bak`);
      logger.warn(`Corrupted state file backed up to ${STATE_FILE}.bak`);
    } catch (backupError) {
      logger.error("Failed to backup corrupted state file", {
        backupError,
      });
    }
    throw error;
  }
}

export async function saveState(state: PostMap): Promise<void> {
  const content = JSON.stringify(state, null, 2);
  const temporaryFile = `${STATE_FILE}.${randomUUID()}.tmp`;
  try {
    await fs.writeFile(temporaryFile, content, { flag: "wx", mode: 0o600, flush: true });
    await fs.rename(temporaryFile, STATE_FILE);
  } catch (error) {
    try {
      await fs.unlink(temporaryFile);
    } catch (cleanupError) {
      if (!(cleanupError instanceof Error && "code" in cleanupError && cleanupError.code === "ENOENT")) {
        logger.error("Failed to remove temporary state file", { cleanupError });
      }
    }
    logger.error("Failed to save state", { error });
    throw error;
  }
}

export function updatePostState(
  state: PostMap,
  slug: string,
  platform: string,
  url: string,
  postId?: string,
  contentHash?: string,
): void {
  if (!state[slug]) {
    state[slug] = {};
  }

  const currentState = state[slug][platform] || {};

  state[slug][platform] = {
    url,
    postId: postId || (currentState as PostState).postId,
    contentHash: contentHash || (currentState as PostState).contentHash,
    lastUpdated: new Date().toISOString(),
  };
}

export function isPublished(state: PostMap, slug: string, platform: string): boolean {
  return !!state[slug]?.[platform];
}

export function getPostState(
  state: PostMap,
  slug: string,
  platform: string,
): PostState | undefined {
  return state[slug]?.[platform];
}
