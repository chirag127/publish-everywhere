import dotenv from "dotenv";

// Presence checks only: never import adapters or contact publishing providers.
const { error } = dotenv.config({ quiet: true, debug: false });
if (error && !("code" in error && error.code === "ENOENT")) {
  process.stdout.write("Unable to load .env. Check local file permissions and encoding.\n");
  process.exitCode = 1;
} else {
  const adapterConfigs = [
    { id: "devto", name: "Dev.to", required: ["DEV_TO_API_KEY"] },
    { id: "hashnode", name: "Hashnode", required: ["HASHNODE_TOKEN", "HASHNODE_PUBLICATION_ID"] },
    { id: "medium", name: "Medium", required: ["MEDIUM_TOKEN", "MEDIUM_USER_ID"] },
    { id: "wordpress", name: "WordPress", required: ["WORDPRESS_TOKEN", "WORDPRESS_SITE_ID"] },
    {
      id: "blogger",
      name: "Blogger",
      required: [
        "BLOGGER_CLIENT_ID",
        "BLOGGER_CLIENT_SECRET",
        "BLOGGER_REFRESH_TOKEN",
        "BLOGGER_BLOG_ID",
      ],
    },
    {
      id: "tumblr",
      name: "Tumblr",
      required: [
        "TUMBLR_CONSUMER_KEY",
        "TUMBLR_CONSUMER_SECRET",
        "TUMBLR_TOKEN",
        "TUMBLR_TOKEN_SECRET",
        "TUMBLR_BLOG_IDENTIFIER",
      ],
    },
    { id: "wix", name: "Wix", required: ["WIX_API_KEY", "WIX_SITE_ID", "WIX_MEMBER_ID"] },
    { id: "telegraph", name: "Telegraph", required: ["TELEGRAPH_ACCESS_TOKEN"] },
    { id: "writeas", name: "Write.as", required: ["WRITEAS_API_TOKEN"] },
    { id: "microblog", name: "Micro.blog", required: ["MICROBLOG_TOKEN"] },
    { id: "mastodon", name: "Mastodon", required: ["MASTODON_TOKEN", "MASTODON_INSTANCE_URL"] },
    { id: "notion", name: "Notion", required: ["NOTION_TOKEN", "NOTION_DATABASE_ID"] },
    { id: "strapi", name: "Strapi", required: ["STRAPI_URL", "STRAPI_TOKEN"] },
    {
      id: "linkedin",
      name: "LinkedIn",
      required: ["LINKEDIN_ACCESS_TOKEN", "LINKEDIN_PERSON_URN"],
    },
    {
      id: "reddit",
      name: "Reddit",
      required: [
        "REDDIT_CLIENT_ID",
        "REDDIT_CLIENT_SECRET",
        "REDDIT_USERNAME",
        "REDDIT_PASSWORD",
        "REDDIT_SUBREDDITS",
      ],
    },
    { id: "discord", name: "Discord", required: ["DISCORD_WEBHOOK_URL"] },
    {
      id: "livejournal",
      name: "LiveJournal",
      required: ["LIVEJOURNAL_USERNAME", "LIVEJOURNAL_PASSWORD"],
    },
    { id: "vk", name: "VK", required: ["VK_ACCESS_TOKEN"] },
    { id: "weibo", name: "Weibo", required: ["WEIBO_ACCESS_TOKEN"] },
    { id: "pixnet", name: "Pixnet", required: ["PIXNET_API_KEY", "PIXNET_ACCESS_TOKEN"] },
    {
      id: "plurk",
      name: "Plurk",
      required: [
        "PLURK_CONSUMER_KEY",
        "PLURK_CONSUMER_SECRET",
        "PLURK_TOKEN",
        "PLURK_TOKEN_SECRET",
      ],
    },
    { id: "gitlab", name: "GitLab", required: ["GITLAB_TOKEN", "GITLAB_PROJECT_ID"] },
    {
      id: "bitbucket",
      name: "Bitbucket",
      required: [
        "BITBUCKET_USERNAME",
        "BITBUCKET_APP_PASSWORD",
        "BITBUCKET_WORKSPACE",
        "BITBUCKET_REPO_SLUG",
      ],
    },
    { id: "neocities", name: "Neocities", required: ["NEOCITIES_API_KEY"] },
    {
      id: "codeberg",
      name: "Codeberg",
      required: ["CODEBERG_TOKEN", "CODEBERG_OWNER", "CODEBERG_REPO"],
    },
    { id: "gist", name: "Gist", required: ["GITHUB_TOKEN"] },
    { id: "pastebin", name: "Pastebin", required: ["PASTEBIN_API_KEY"] },
    { id: "edgeone", name: "EdgeOne", required: ["EDGEONE_TOKEN"] },
    { id: "telegram", name: "Telegram", required: ["TELEGRAM_BOT_TOKEN", "TELEGRAM_CHANNEL_ID"] },
    { id: "bluesky", name: "Bluesky", required: ["BLUESKY_HANDLE", "BLUESKY_APP_PASSWORD"] },
    {
      id: "twitter",
      name: "Twitter/X",
      required: [
        "TWITTER_API_KEY",
        "TWITTER_API_SECRET",
        "TWITTER_ACCESS_TOKEN",
        "TWITTER_ACCESS_TOKEN_SECRET",
      ],
    },
    { id: "threads", name: "Threads", required: ["THREADS_ACCESS_TOKEN", "THREADS_USER_ID"] },
    {
      id: "facebook",
      name: "Facebook",
      required: ["FACEBOOK_PAGE_ACCESS_TOKEN", "FACEBOOK_PAGE_ID"],
    },
  ];

  process.stdout.write(
    "Configuration presence only; credentials and remote access are not verified.\n",
  );
  let configuredCount = 0;
  for (const adapter of adapterConfigs) {
    const disableKey = `ENABLE_${adapter.id.toUpperCase()}`;
    if (process.env[disableKey] === "false") {
      process.stdout.write(`${adapter.name}: disabled (${disableKey}=false)\n`);
      continue;
    }
    const missing = adapter.required.filter((key) => !process.env[key]?.trim());
    if (missing.length) {
      process.stdout.write(`${adapter.name}: missing ${missing.join(", ")}\n`);
    } else {
      configuredCount++;
      process.stdout.write(`${adapter.name}: configured\n`);
    }
  }
  process.stdout.write("Showwcase: unavailable (adapter not implemented)\n");
  if (configuredCount === 0) {
    process.stdout.write(
      "No platforms configured. Copy .env.example to .env and fill in a platform's settings, or inject environment variables.\n",
    );
    process.exitCode = 1;
  } else {
    process.stdout.write(
      `${configuredCount} platform(s) configured. Missing platforms are skipped.\n`,
    );
  }
}
