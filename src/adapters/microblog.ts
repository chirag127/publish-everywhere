import axios from "axios";
import type { Adapter, Post, PublishResult } from "../types.js";
import { logger } from "../utils/logger.js";

// Micro.blog accepts posts over the W3C Micropub protocol.
// Docs: https://help.micro.blog/t/posting-api/96
const MICROPUB_URL = "https://micro.blog/micropub";

/** Body sent to Micro.blog: the Markdown plus a link back to the original post. */
export function buildMicroblogContent(post: Post): string {
  const origin = post.canonicalUrl || post.publishedUrl;
  return origin ? `${post.content}\n\nOriginally published at ${origin}` : post.content;
}

export class MicroblogAdapter implements Adapter {
  name = "microblog";
  enabled = true;

  async validate(): Promise<boolean> {
    if (!process.env.MICROBLOG_TOKEN) {
      logger.warn("MICROBLOG_TOKEN is missing");
      return false;
    }
    return true;
  }

  async publish(post: Post): Promise<PublishResult> {
    try {
      const params = new URLSearchParams();
      params.append("h", "entry");
      params.append("name", post.title);
      params.append("content", buildMicroblogContent(post));
      for (const tag of post.tags ?? []) params.append("category[]", tag);

      const response = await axios.post(MICROPUB_URL, params, {
        headers: {
          Authorization: `Bearer ${process.env.MICROBLOG_TOKEN}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
      });

      // Micropub returns the new post URL in the Location header.
      const location: string | undefined = response.headers?.location;
      if (!location) throw new Error("Micro.blog did not return a Location header");

      return { platform: this.name, success: true, url: location, postId: location };
    } catch (error: any) {
      return {
        platform: this.name,
        success: false,
        error: error.response?.data?.error_description || error.message || String(error),
      };
    }
  }
}
