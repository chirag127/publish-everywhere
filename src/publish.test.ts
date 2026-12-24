import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Post, PostMap } from "./types.js";
import { calculateHash } from "./utils/hash.js";
import type * as stateModule from "./utils/state.js";

const enabledPlatforms = new Set<string>();
const publish = vi.fn();
const update = vi.fn();
const loadState = vi.fn();
const saveState = vi.fn();
const logPublishSuccess = vi.fn();
const logPublishFailure = vi.fn();
const logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
const post: Post = {
  title: "Offline post",
  slug: "offline-post",
  content: "Updated content",
  frontmatter: {},
};

// Replace every adapter before importing the CLI: no SDK, credential or HTTP access.
const adapters = [
  ["bitbucket", "BitbucketAdapter"],
  ["blogger", "BloggerAdapter"],
  ["bluesky", "BlueskyAdapter"],
  ["codeberg", "CodebergAdapter"],
  ["devto", "DevToAdapter"],
  ["discord", "DiscordAdapter"],
  ["edgeone", "EdgeOneAdapter"],
  ["facebook", "FacebookAdapter"],
  ["gist", "GistAdapter"],
  ["gitlab", "GitLabAdapter"],
  ["hashnode", "HashnodeAdapter"],
  ["linkedin", "LinkedInAdapter"],
  ["livejournal", "LiveJournalAdapter"],
  ["mastodon", "MastodonAdapter"],
  ["medium", "MediumAdapter"],
  ["microblog", "MicroblogAdapter"],
  ["neocities", "NeocitiesAdapter"],
  ["notion", "NotionAdapter"],
  ["pastebin", "PastebinAdapter"],
  ["pixnet", "PixnetAdapter"],
  ["plurk", "PlurkAdapter"],
  ["reddit", "RedditAdapter"],
  ["showwcase", "ShowwcaseAdapter"],
  ["strapi", "StrapiAdapter"],
  ["telegram", "TelegramAdapter"],
  ["telegraph", "TelegraphAdapter"],
  ["threads", "ThreadsAdapter"],
  ["tumblr", "TumblrAdapter"],
  ["twitter", "TwitterAdapter"],
  ["vk", "VKAdapter"],
  ["weibo", "WeiboAdapter"],
  ["wix", "WixAdapter"],
  ["wordpress", "WordPressAdapter"],
  ["writeas", "WriteasAdapter"],
];
for (const [name, exportName] of adapters) {
  vi.doMock(`./adapters/${name}.js`, () => ({
    [exportName]: class {
      name = name;
      enabled = enabledPlatforms.has(name);
      validate = vi.fn().mockResolvedValue(true);
      publish = publish;
      update = update;
    },
  }));
}
vi.doMock("dotenv", () => ({ default: { config: vi.fn() } }));
vi.doMock("node:fs/promises", () => ({
  default: {
    readdir: vi.fn().mockResolvedValue(["offline-post.md"]),
    readFile: vi.fn().mockResolvedValue("Offline fixture"),
  },
}));
vi.doMock("./sources/astro-blogs.js", () => ({ getAstroBlogPosts: vi.fn() }));
vi.doMock("./utils/markdown.js", () => ({ parseMarkdown: () => ({ ...post }) }));
vi.doMock("./utils/logger.js", () => ({ logger, logPublishSuccess, logPublishFailure }));
vi.doMock("./utils/state.js", async (importOriginal) => ({
  ...(await importOriginal<typeof stateModule>()),
  loadState,
  saveState,
}));

const originalArgv = process.argv;
beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  enabledPlatforms.clear();
  enabledPlatforms.add("devto");
  vi.stubEnv("ENABLE_DEVTO", "true");
  vi.stubEnv("ENABLE_BLOGGER", "true");
  vi.stubEnv("SOURCE", "posts");
  publish.mockResolvedValue({
    platform: "devto",
    success: true,
    url: "https://example.invalid/new",
    postId: "new-id",
  });
  update.mockResolvedValue({ platform: "devto", success: true });
  saveState.mockResolvedValue(undefined);
});
afterEach(() => {
  process.argv = originalArgv;
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

async function runPublish(args: string[], state: PostMap): Promise<void> {
  process.argv = [originalArgv[0], "publish.ts", ...args];
  loadState.mockResolvedValue(state);
  const { promise, resolve, reject } = Promise.withResolvers<void>();
  logger.info.mockImplementation((message: string) => {
    if (message === "Publishing complete.") resolve();
  });
  logger.error.mockImplementation((message: string) => reject(new Error(message)));
  vi.spyOn(process, "exit").mockImplementation(() => undefined as never);
  // Re-import the CLI entry point after resetting modules and installing offline mocks.
  await import("./publish.js");
  await promise;
}

describe("publish CLI state failures", () => {
  it("stops before publishing when existing state cannot be loaded", async () => {
    loadState.mockRejectedValueOnce(new SyntaxError("Corrupted synthetic state"));
    await expect(runPublish([], {})).rejects.toThrow("Fatal error in main loop");
    expect(publish).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
    expect(saveState).not.toHaveBeenCalled();
    expect(process.exit).toHaveBeenCalledWith(1);
  });

  it("stops other publishing when the Blogger checkpoint cannot be saved", async () => {
    enabledPlatforms.add("blogger");
    saveState.mockRejectedValue(new Error("Synthetic disk full"));
    await expect(runPublish([], {})).rejects.toThrow("Fatal error in main loop");
    expect(publish).toHaveBeenCalledTimes(1);
    expect(saveState).toHaveBeenCalledTimes(1);
    expect(logger.info).not.toHaveBeenCalledWith("Publishing complete.");
    expect(process.exit).toHaveBeenCalledWith(1);
  });

  it("stops other publishing when a Blogger update checkpoint cannot be saved", async () => {
    enabledPlatforms.add("blogger");
    saveState.mockRejectedValue(new Error("Synthetic file locked"));
    const state: PostMap = {
      "offline-post": {
        blogger: { url: "https://example.invalid/old", postId: "old-id", contentHash: "old" },
      },
    };
    await expect(runPublish([], state)).rejects.toThrow("Fatal error in main loop");
    expect(update).toHaveBeenCalledTimes(1);
    expect(publish).not.toHaveBeenCalled();
    expect(saveState).toHaveBeenCalledTimes(1);
    expect(process.exit).toHaveBeenCalledWith(1);
  });
});

describe("publish CLI dry-run", () => {
  it("does not publish or save a new post in dry-run", async () => {
    const state: PostMap = {};
    await runPublish(["--dry-run"], state);
    expect(publish).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
    expect(saveState).not.toHaveBeenCalled();
    expect(state).toEqual({});
    expect(logger.info).toHaveBeenCalledWith(
      expect.stringMatching(/dry.run.*publish.*offline-post.*devto/i),
    );
    expect(logPublishSuccess).not.toHaveBeenCalled();
  });

  it("does not update or save a changed post in dry-run", async () => {
    const state: PostMap = {
      "offline-post": {
        devto: { url: "https://example.invalid/old", postId: "old-id", contentHash: "old" },
      },
    };
    const before = structuredClone(state);
    await runPublish(["--dry-run"], state);
    expect(update).not.toHaveBeenCalled();
    expect(publish).not.toHaveBeenCalled();
    expect(saveState).not.toHaveBeenCalled();
    expect(state).toEqual(before);
    expect(logger.info).toHaveBeenCalledWith(
      expect.stringMatching(/dry.run.*update.*offline-post.*devto/i),
    );
    expect(logPublishSuccess).not.toHaveBeenCalled();
  });

  it("does not force-publish or save an existing post in dry-run", async () => {
    const state: PostMap = {
      "offline-post": { devto: { url: "https://example.invalid/old", postId: "old-id" } },
    };
    const before = structuredClone(state);
    await runPublish(["--dry-run", "--force"], state);
    expect(publish).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
    expect(saveState).not.toHaveBeenCalled();
    expect(state).toEqual(before);
  });

  it("retains the up-to-date skip log in dry-run", async () => {
    const state: PostMap = {
      "offline-post": {
        devto: { url: "https://example.invalid/old", contentHash: calculateHash(post.content) },
      },
    };
    await runPublish(["--dry-run"], state);
    expect(publish).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
    expect(saveState).not.toHaveBeenCalled();
    expect(logger.info).toHaveBeenCalledWith("Skipping offline-post on devto (already up-to-date)");
  });

  it("publishes a new post and saves its state without dry-run", async () => {
    const state: PostMap = {};
    await runPublish([], state);
    expect(publish).toHaveBeenCalledExactlyOnceWith(post);
    expect(update).not.toHaveBeenCalled();
    expect(saveState).toHaveBeenCalledExactlyOnceWith(state);
    expect(state[post.slug].devto).toMatchObject({
      url: "https://example.invalid/new",
      postId: "new-id",
      contentHash: calculateHash(post.content),
    });
    expect(logPublishSuccess).toHaveBeenCalledExactlyOnceWith(
      "devto",
      post.slug,
      "https://example.invalid/new",
    );
  });

  it("updates a changed post and saves its state without dry-run", async () => {
    const state: PostMap = {
      "offline-post": {
        devto: { url: "https://example.invalid/old", postId: "old-id", contentHash: "old" },
      },
    };
    await runPublish([], state);
    expect(update).toHaveBeenCalledExactlyOnceWith(post, "old-id");
    expect(publish).not.toHaveBeenCalled();
    expect(saveState).toHaveBeenCalledExactlyOnceWith(state);
    expect(state[post.slug].devto).toMatchObject({
      url: "https://example.invalid/old",
      postId: "old-id",
      contentHash: calculateHash(post.content),
    });
    expect(logPublishSuccess).toHaveBeenCalledExactlyOnceWith(
      "devto",
      post.slug,
      "https://example.invalid/old",
    );
  });
});
