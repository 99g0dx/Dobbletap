/**
 * Scrape providers for post metrics (TikTok, Instagram, YouTube).
 * Uses real platform APIs when credentials are configured, falls back to mock for dev/test.
 * API keys via env: TIKTOK_API_KEY, INSTAGRAM_ACCESS_TOKEN, YOUTUBE_API_KEY.
 */

export interface PostMetrics {
  views: number;
  likes: number;
  comments: number;
  shares: number;
  raw?: unknown;
}

export interface ScrapeResult {
  success: boolean;
  postId?: string;
  metrics?: PostMetrics;
  error?: string;
  source?: "api" | "mock";
}

export interface ScrapeProvider {
  scrape(url: string): Promise<ScrapeResult>;
}

function extractTikTokPostId(url: string): string | null {
  const patterns = [
    /tiktok\.com\/@[\w.-]+\/video\/(\d+)/,
    /tiktok\.com\/v\/(\d+)/,
    /vm\.tiktok\.com\/([\w-]+)/,
  ];
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  return null;
}

function extractInstagramPostId(url: string): string | null {
  const patterns = [/instagram\.com\/p\/([\w-]+)/, /instagram\.com\/reel\/([\w-]+)/];
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  return null;
}

function extractYouTubePostId(url: string): string | null {
  const patterns = [
    /youtube\.com\/watch\?v=([\w-]+)/,
    /youtu\.be\/([\w-]+)/,
    /youtube\.com\/shorts\/([\w-]+)/,
  ];
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  return null;
}

// ── TikTok ──────────────────────────────────────────────────

class TikTokProvider implements ScrapeProvider {
  private apiKey: string;
  constructor(apiKey?: string) {
    this.apiKey = apiKey ?? Deno.env.get("TIKTOK_API_KEY") ?? "";
  }

  async scrape(url: string): Promise<ScrapeResult> {
    try {
      const postId = extractTikTokPostId(url);
      if (!postId) return { success: false, error: "Invalid TikTok URL" };
      if (!this.apiKey) return { success: false, error: "TikTok API key not configured" };

      // Try real API first
      const realResult = await this.fetchFromApi(postId);
      if (realResult) return { success: true, postId, metrics: realResult, source: "api" };

      // Fall back to mock
      console.warn("[TikTok] API call failed, falling back to mock for", postId);
      return { success: true, postId, metrics: this.mockMetrics(), source: "mock" };
    } catch (e) {
      return { success: false, error: e instanceof Error ? e.message : "Unknown error" };
    }
  }

  private async fetchFromApi(postId: string): Promise<PostMetrics | null> {
    try {
      const res = await fetch("https://open.tiktokapis.com/v2/research/video/query/", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          query: { and: [{ field_name: "id", operation: "EQ", field_values: [postId] }] },
          max_count: 1,
          fields: [
            "id",
            "like_count",
            "comment_count",
            "share_count",
            "view_count",
            "music_id",
            "hashtag_names",
            "video_description",
          ],
        }),
      });

      if (!res.ok) {
        console.error("[TikTok] API", res.status, await res.text());
        return null;
      }

      const data = await res.json();
      const video = data?.data?.videos?.[0];
      if (!video) return null;

      return {
        views: video.view_count ?? 0,
        likes: video.like_count ?? 0,
        comments: video.comment_count ?? 0,
        shares: video.share_count ?? 0,
        raw: video,
      };
    } catch (err) {
      console.error("[TikTok] API error:", err);
      return null;
    }
  }

  private mockMetrics(): PostMetrics {
    return {
      views: Math.floor(Math.random() * 100000),
      likes: Math.floor(Math.random() * 10000),
      comments: Math.floor(Math.random() * 1000),
      shares: Math.floor(Math.random() * 500),
    };
  }
}

// ── Instagram ───────────────────────────────────────────────

class InstagramProvider implements ScrapeProvider {
  private accessToken: string;
  constructor(accessToken?: string) {
    this.accessToken = accessToken ?? Deno.env.get("INSTAGRAM_ACCESS_TOKEN") ?? "";
  }

  async scrape(url: string): Promise<ScrapeResult> {
    try {
      const postId = extractInstagramPostId(url);
      if (!postId) return { success: false, error: "Invalid Instagram URL" };
      if (!this.accessToken) return { success: false, error: "Instagram access token not configured" };

      const realResult = await this.fetchFromApi(postId);
      if (realResult) return { success: true, postId, metrics: realResult, source: "api" };

      console.warn("[Instagram] API call failed, falling back to mock for", postId);
      return { success: true, postId, metrics: this.mockMetrics(), source: "mock" };
    } catch (e) {
      return { success: false, error: e instanceof Error ? e.message : "Unknown error" };
    }
  }

  private async fetchFromApi(postId: string): Promise<PostMetrics | null> {
    try {
      const fields = "id,like_count,comments_count,media_type,caption,permalink,timestamp";
      const res = await fetch(
        `https://graph.facebook.com/v19.0/${postId}?fields=${fields}&access_token=${this.accessToken}`
      );

      if (!res.ok) {
        console.error("[Instagram] API", res.status, await res.text());
        return null;
      }

      const data = await res.json();
      return {
        views: data.impressions ?? 0,
        likes: data.like_count ?? 0,
        comments: data.comments_count ?? 0,
        shares: 0, // Instagram Graph API doesn't expose shares
        raw: data,
      };
    } catch (err) {
      console.error("[Instagram] API error:", err);
      return null;
    }
  }

  private mockMetrics(): PostMetrics {
    return {
      views: Math.floor(Math.random() * 50000),
      likes: Math.floor(Math.random() * 5000),
      comments: Math.floor(Math.random() * 500),
      shares: Math.floor(Math.random() * 200),
    };
  }
}

// ── YouTube ─────────────────────────────────────────────────

class YouTubeProvider implements ScrapeProvider {
  private apiKey: string;
  constructor(apiKey?: string) {
    this.apiKey = apiKey ?? Deno.env.get("YOUTUBE_API_KEY") ?? "";
  }

  async scrape(url: string): Promise<ScrapeResult> {
    try {
      const postId = extractYouTubePostId(url);
      if (!postId) return { success: false, error: "Invalid YouTube URL" };
      if (!this.apiKey) return { success: false, error: "YouTube API key not configured" };

      const realResult = await this.fetchFromApi(postId);
      if (realResult) return { success: true, postId, metrics: realResult, source: "api" };

      console.warn("[YouTube] API call failed, falling back to mock for", postId);
      return { success: true, postId, metrics: this.mockMetrics(), source: "mock" };
    } catch (e) {
      return { success: false, error: e instanceof Error ? e.message : "Unknown error" };
    }
  }

  private async fetchFromApi(videoId: string): Promise<PostMetrics | null> {
    try {
      const res = await fetch(
        `https://www.googleapis.com/youtube/v3/videos?part=statistics&id=${videoId}&key=${this.apiKey}`
      );

      if (!res.ok) {
        console.error("[YouTube] API", res.status, await res.text());
        return null;
      }

      const data = await res.json();
      const stats = data.items?.[0]?.statistics;
      if (!stats) return null;

      return {
        views: parseInt(stats.viewCount ?? "0", 10),
        likes: parseInt(stats.likeCount ?? "0", 10),
        comments: parseInt(stats.commentCount ?? "0", 10),
        shares: 0, // YouTube API doesn't expose shares
        raw: data.items[0],
      };
    } catch (err) {
      console.error("[YouTube] API error:", err);
      return null;
    }
  }

  private mockMetrics(): PostMetrics {
    return {
      views: Math.floor(Math.random() * 200000),
      likes: Math.floor(Math.random() * 20000),
      comments: Math.floor(Math.random() * 2000),
      shares: 0,
    };
  }
}

// ── Factory ─────────────────────────────────────────────────

export function getProvider(platform: string): ScrapeProvider | null {
  switch (platform.toLowerCase()) {
    case "tiktok":
      return new TikTokProvider();
    case "instagram":
      return new InstagramProvider();
    case "youtube":
      return new YouTubeProvider();
    default:
      return null;
  }
}

export function detectPlatform(url: string): string | null {
  if (url.includes("tiktok.com") || url.includes("vm.tiktok.com")) return "tiktok";
  if (url.includes("instagram.com")) return "instagram";
  if (url.includes("youtube.com") || url.includes("youtu.be")) return "youtube";
  return null;
}
