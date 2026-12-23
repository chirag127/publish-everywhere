import * as fs from "node:fs";
import axios from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("node:fs", () => ({
  existsSync: vi.fn(),
  readFileSync: vi.fn(),
  writeFileSync: vi.fn(),
}));
vi.mock("axios", () => ({
  default: { head: vi.fn(), get: vi.fn(), isAxiosError: vi.fn() },
}));
vi.mock("./utils/logger.js", () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const mockedFs = vi.mocked(fs);
const mockedAxios = vi.mocked(axios, true);

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  vi.useFakeTimers();
  mockedFs.existsSync.mockReturnValue(true);
  mockedAxios.head.mockResolvedValue({ status: 200 });
  mockedAxios.get.mockRejectedValue(new Error("Unexpected GET"));
  mockedAxios.isAxiosError.mockReturnValue(false);
  vi.spyOn(process, "exit").mockImplementation(() => undefined as never);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

async function verify(postmap: unknown) {
  mockedFs.readFileSync.mockReturnValue(JSON.stringify(postmap));
  // Re-import the CLI entry point after resetting modules and installing offline mocks.
  await import("./verify-links.js");
  await vi.runAllTimersAsync();
  const saved = mockedFs.writeFileSync.mock.calls.find(([file]) =>
    String(file).endsWith("link-verification-report.json"),
  );
  expect(saved, "CLI must write a report instead of aborting on a state entry").toBeDefined();
  return JSON.parse(String(saved?.[1]));
}

describe("verify-links CLI", () => {
  it("checks URLs from current PostState entries", async () => {
    const report = await verify({
      current: { devto: { url: "https://example.invalid/current", postId: "123" } },
    });
    expect(mockedAxios.head).toHaveBeenCalledExactlyOnceWith(
      "https://example.invalid/current",
      expect.any(Object),
    );
    expect(report).toMatchObject({ totalPosts: 1, totalLinks: 1, successfulLinks: 1 });
    expect(report.results).toEqual([
      {
        postSlug: "current",
        platform: "devto",
        result: { url: "https://example.invalid/current", status: "success", statusCode: 200 },
      },
    ]);
    expect(process.exit).toHaveBeenCalledExactlyOnceWith(0);
  });

  it("preserves support for legacy URL strings", async () => {
    const report = await verify({ legacy: { medium: "https://example.invalid/legacy" } });
    expect(mockedAxios.head).toHaveBeenCalledExactlyOnceWith(
      "https://example.invalid/legacy",
      expect.any(Object),
    );
    expect(report).toMatchObject({ totalPosts: 1, totalLinks: 1, successfulLinks: 1 });
    expect(report.results[0].result).toEqual({
      url: "https://example.invalid/legacy",
      status: "success",
      statusCode: 200,
    });
    expect(process.exit).toHaveBeenCalledExactlyOnceWith(0);
  });

  it("reports missing URLs and continues to a valid entry", async () => {
    const report = await verify({
      mixed: {
        absent: {},
        nullEntry: null,
        nullUrl: { url: null },
        blankCurrent: { url: "   " },
        blankLegacy: "",
        valid: { url: "https://example.invalid/after-missing" },
      },
    });
    expect(report).toMatchObject({
      totalLinks: 6,
      emptyLinks: 5,
      successfulLinks: 1,
      errorLinks: 0,
    });
    expect(
      report.results.map(({ result }: { result: { status: string } }) => result.status),
    ).toEqual(["empty", "empty", "empty", "empty", "empty", "success"]);
    expect(mockedAxios.head).toHaveBeenCalledExactlyOnceWith(
      "https://example.invalid/after-missing",
      expect.any(Object),
    );
    expect(process.exit).toHaveBeenCalledExactlyOnceWith(1);
  });

  it("reports malformed entries as errors without aborting subsequent links", async () => {
    const report = await verify({
      mixed: {
        numberUrl: { url: 42 },
        objectUrl: { url: { unexpected: true } },
        numberEntry: 17,
        booleanEntry: false,
        arrayEntry: [],
        invalidUrl: { url: "not a URL" },
        valid: "https://example.invalid/after-errors",
      },
    });
    expect(report).toMatchObject({
      totalLinks: 7,
      errorLinks: 6,
      emptyLinks: 0,
      successfulLinks: 1,
    });
    expect(
      report.results.map(({ result }: { result: { status: string } }) => result.status),
    ).toEqual(["error", "error", "error", "error", "error", "error", "success"]);
    expect(mockedAxios.head).toHaveBeenCalledExactlyOnceWith(
      "https://example.invalid/after-errors",
      expect.any(Object),
    );
    expect(process.exit).toHaveBeenCalledExactlyOnceWith(1);
    const markdown = mockedFs.writeFileSync.mock.calls.find(([file]) =>
      String(file).endsWith("link-verification-report.md"),
    );
    expect(markdown?.[1]).toEqual(expect.stringContaining("numberUrl"));
    expect(markdown?.[1]).toEqual(expect.stringContaining("invalidUrl"));
  });

  for (const statusCode of [undefined, 503]) {
    it(`reports exhausted ${statusCode ?? "network"} retries and checks the next link`, async () => {
      const failedUrl = "https://example.invalid/unavailable";
      const nextUrl = "https://example.invalid/after-failure";
      const sensitiveText = "synthetic-private-request-data";
      const failure = Object.assign(new Error(sensitiveText), {
        code: "ERR_SYNTHETIC",
        config: { headers: { Authorization: sensitiveText } },
        response: statusCode === undefined ? undefined : { status: statusCode },
      });
      mockedAxios.isAxiosError.mockImplementation((error) => error === failure);
      mockedAxios.head.mockImplementation(async (url) => {
        if (url === failedUrl) throw failure;
        return { status: 200 };
      });
      mockedAxios.get.mockRejectedValue(failure);

      const report = await verify({
        mixed: { unavailable: { url: failedUrl }, legacy: nextUrl },
      });

      expect(mockedAxios.head.mock.calls.map(([url]) => url)).toEqual([
        failedUrl,
        failedUrl,
        failedUrl,
        nextUrl,
      ]);
      expect(mockedAxios.get.mock.calls.map(([url]) => url)).toEqual([
        failedUrl,
        failedUrl,
        failedUrl,
      ]);
      expect(report).toMatchObject({ totalLinks: 2, errorLinks: 1, successfulLinks: 1 });
      expect(report.results).toEqual([
        {
          postSlug: "mixed",
          platform: "unavailable",
          result: {
            url: failedUrl,
            status: "error",
            ...(statusCode === undefined ? {} : { statusCode }),
            error: statusCode === undefined ? "Request failed after retries" : "HTTP 503",
          },
        },
        {
          postSlug: "mixed",
          platform: "legacy",
          result: { url: nextUrl, status: "success", statusCode: 200 },
        },
      ]);
      expect(mockedFs.writeFileSync).toHaveBeenCalledTimes(2);
      for (const [, content] of mockedFs.writeFileSync.mock.calls) {
        expect(String(content)).not.toContain(sensitiveText);
      }
      const markdown = mockedFs.writeFileSync.mock.calls.find(([file]) =>
        String(file).endsWith("link-verification-report.md"),
      );
      expect(markdown?.[1]).toEqual(expect.stringContaining("unavailable"));
      expect(process.exit).toHaveBeenCalledExactlyOnceWith(1);
    });
  }
});
