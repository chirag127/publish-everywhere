import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../utils/logger.js", () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

vi.mock("axios", () => ({
  default: { post: vi.fn() },
}));

import axios from "axios";
import type { Post } from "../types.js";
import { WriteasAdapter, writeasEndpoint } from "./writeas.js";

const mockedAxios = vi.mocked(axios, true);

const post: Post = {
  title: "Hello",
  slug: "hello",
  content: "Body.",
  frontmatter: {},
  publishedUrl: "https://oriz.in/blog/hello",
};

const OLD_ENV = process.env;
beforeEach(() => {
  process.env = { ...OLD_ENV, WRITEAS_API_TOKEN: "tok" };
  delete process.env.WRITEAS_COLLECTION;
});
afterEach(() => {
  process.env = OLD_ENV;
  vi.clearAllMocks();
});

describe("writeasEndpoint", () => {
  it("uses the anonymous endpoint without a collection", () => {
    expect(writeasEndpoint()).toBe("https://write.as/api/posts");
  });
  it("uses the collection endpoint when a collection is given", () => {
    expect(writeasEndpoint("my blog")).toBe("https://write.as/api/collections/my%20blog/posts");
  });
});

describe("WriteasAdapter", () => {
  it("validate is false without WRITEAS_API_TOKEN", async () => {
    delete process.env.WRITEAS_API_TOKEN;
    expect(await new WriteasAdapter().validate()).toBe(false);
  });

  it("publishes an anonymous post with the Token header and a back link", async () => {
    mockedAxios.post.mockResolvedValueOnce({ data: { data: { id: "abc123" } } });
    const res = await new WriteasAdapter().publish(post);

    const [url, body, opts] = mockedAxios.post.mock.calls[0];
    expect(url).toBe("https://write.as/api/posts");
    expect(body).toEqual({
      title: "Hello",
      body: "Body.\n\nOriginally published at https://oriz.in/blog/hello",
    });
    expect((opts as any).headers.Authorization).toBe("Token tok");
    expect(res).toEqual({
      platform: "writeas",
      success: true,
      url: "https://write.as/abc123",
      postId: "abc123",
    });
  });

  it("builds the blog URL from the collection alias and slug", async () => {
    process.env.WRITEAS_COLLECTION = "oriz";
    mockedAxios.post.mockResolvedValueOnce({ data: { data: { id: "abc", slug: "hello" } } });
    const res = await new WriteasAdapter().publish(post);
    expect(res.url).toBe("https://write.as/oriz/hello");
  });

  it("reports the API error message", async () => {
    mockedAxios.post.mockRejectedValueOnce({ response: { data: { error_msg: "Invalid token" } } });
    const res = await new WriteasAdapter().publish(post);
    expect(res).toEqual({ platform: "writeas", success: false, error: "Invalid token" });
  });
});
