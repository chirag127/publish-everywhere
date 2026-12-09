import axios from "axios";
import type { Adapter, Post, PublishResult } from "../types.js";
import { logger } from "../utils/logger.js";

// Write.as API docs: https://developers.write.as/docs/api/
const API = "https://write.as/api";

/** Endpoint for a new post: a blog (collection) when WRITEAS_COLLECTION is set, else an anonymous post. */
export function writeasEndpoint(collection?: string): string {
  return collection ? `${API}/collections/${encodeURIComponent(collection)}/posts` : `${API}/posts`;
}

export function buildWriteasBody(post: Post): string {
  const origin = post.canonicalUrl || post.publishedUrl;
  return origin ? `${post.content}\n\nOriginally published at ${origin}` : post.content;
}

export class WriteasAdapter implements Adapter {
  name = "writeas";
  enabled = true;

  async validate(): Promise<boolean> {
    if (!process.env.WRITEAS_API_TOKEN) {
      logger.warn("WRITEAS_API_TOKEN is missing");
      return false;
    }
    return true;
  }

  async publish(post: Post): Promise<PublishResult> {
    try {
      const collection = process.env.WRITEAS_COLLECTION || undefined;
      const response = await axios.post(
        writeasEndpoint(collection),
        { title: post.title, body: buildWriteasBody(post) },
        {
          headers: {
            Authorization: `Token ${process.env.WRITEAS_API_TOKEN}`,
            "Content-Type": "application/json",
          },
        },
      );

      const data = response.data?.data;
      if (!data?.id) throw new Error("Write.as response had no post id");
      const url: string =
        collection && data.slug
          ? `https://write.as/${collection}/${data.slug}`
          : `https://write.as/${data.id}`;

      return { platform: this.name, success: true, url, postId: data.id };
    } catch (error: any) {
      return {
        platform: this.name,
        success: false,
        error: error.response?.data?.error_msg || error.message || String(error),
      };
    }
  }
}
