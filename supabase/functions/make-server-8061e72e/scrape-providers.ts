/**
 * Scrape providers for post metrics (TikTok, Instagram, YouTube).
 * Used by process-scrape-jobs. API keys via env: TIKTOK_API_KEY, INSTAGRAM_ACCESS_TOKEN, YOUTUBE_API_KEY.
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
      const response = await this.mockApi(postId);
      return {
        success: true,
        postId,
        metrics: {
          views: response.playCount ?? 0,
          likes: response.diggCount ?? 0,
          comments: response.commentCount ?? 0,
          shares: response.shareCount ?? 0,
          raw: response,
        },
      };
    } catch (e) {
      return { success: false, error: e instanceof Error ? e.message : "Unknown error" };
    }
  }
  private async mockApi(postId: string): Promise<{ playCount: number; diggCount: number; commentCount: number; shareCount: number }> {
    await new Promise((r) => setTimeout(r, 300));
    return {
      playCount: Math.floor(Math.random() * 100000),
      diggCount: Math.floor(Math.random() * 10000),
      commentCount: Math.floor(Math.random() * 1000),
      shareCount: Math.floor(Math.random() * 500),
    };
  }
}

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
      const response = await this.mockApi(postId);
      return {
        success: true,
        postId,
        metrics: {
          views: response.impressions ?? 0,
          likes: response.like_count ?? 0,
          comments: response.comments_count ?? 0,
          shares: response.shares_count ?? 0,
          raw: response,
        },
      };
    } catch (e) {
      return { success: false, error: e instanceof Error ? e.message : "Unknown error" };
    }
  }
  private async mockApi(postId: string): Promise<{ impressions: number; like_count: number; comments_count: number; shares_count: number }> {
    await new Promise((r) => setTimeout(r, 300));
    return {
      impressions: Math.floor(Math.random() * 50000),
      like_count: Math.floor(Math.random() * 5000),
      comments_count: Math.floor(Math.random() * 500),
      shares_count: Math.floor(Math.random() * 200),
    };
  }
}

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
      const response = await this.mockApi(postId);
      return {
        success: true,
        postId,
        metrics: {
          views: response.viewCount ?? 0,
          likes: response.likeCount ?? 0,
          comments: response.commentCount ?? 0,
          shares: 0,
          raw: response,
        },
      };
    } catch (e) {
      return { success: false, error: e instanceof Error ? e.message : "Unknown error" };
    }
  }
  private async mockApi(postId: string): Promise<{ viewCount: number; likeCount: number; commentCount: number }> {
    await new Promise((r) => setTimeout(r, 300));
    return {
      viewCount: Math.floor(Math.random() * 200000),
      likeCount: Math.floor(Math.random() * 20000),
      commentCount: Math.floor(Math.random() * 2000),
    };
  }
}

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
