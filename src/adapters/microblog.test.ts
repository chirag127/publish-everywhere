import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../utils/logger.js", () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

vi.mock("axios", () => ({
  default: { post: vi.fn() },
}));

import axios from "axios";
import type { Post } from "../types.js";
import { buildMicroblogContent, MicroblogAdapter } from "./microblog.js";

const mockedAxios = vi.mocked(axios, true);

function makePost(overrides: Partial<Post> = {}): Post {
  return {
    title: "Hello",
    slug: "hello",
    content: "Body text.",
    tags: ["ai", "india"],
    frontmatter: {},
    ...overrides,
  };
}

const OLD_ENV = process.env;
beforeEach(() => {
  process.env = { ...OLD_ENV, MICROBLOG_TOKEN: "tok" };
});
afterEach(() => {
  process.env = OLD_ENV;
  vi.clearAllMocks();
});

describe("MicroblogAdapter", () => {
  it("validate is false without MICROBLOG_TOKEN", async () => {
    delete process.env.MICROBLOG_TOKEN;
    expect(await new MicroblogAdapter().validate()).toBe(false);
  });

  it("sends a Micropub form with title, content and tags, and returns the Location URL", async () => {
    mockedAxios.post.mockResolvedValueOnce({ headers: { location: "https://u.micro.blog/1" } });
    const res = await new MicroblogAdapter().publish(makePost());

    const [url, body, opts] = mockedAxios.post.mock.calls[0];
    expect(url).toBe("https://micro.blog/micropub");
    const form = body as URLSearchParams;
    expect(form.get("h")).toBe("entry");
    expect(form.get("name")).toBe("Hello");
    expect(form.getAll("category[]")).toEqual(["ai", "india"]);
    expect((opts as any).headers.Authorization).toBe("Bearer tok");
    expect(res).toEqual({
      platform: "microblog",
      success: true,
      url: "https://u.micro.blog/1",
      postId: "https://u.micro.blog/1",
    });
  });

  it("fails when no Location header comes back", async () => {
    mockedAxios.post.mockResolvedValueOnce({ headers: {} });
    const res = await new MicroblogAdapter().publish(makePost());
    expect(res.success).toBe(false);
    expect(res.error).toMatch(/Location/);
  });

  it("adds a link to the canonical URL when present", () => {
    expect(buildMicroblogContent(makePost({ canonicalUrl: "https://oriz.in/blog/hello" }))).toBe(
      "Body text.\n\nOriginally published at https://oriz.in/blog/hello",
    );
    expect(buildMicroblogContent(makePost())).toBe("Body text.");
  });
});
