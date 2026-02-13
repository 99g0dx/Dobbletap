/**
 * Platform API wrappers for verification purposes
 * Extends scrape-providers.ts functionality for verification checks
 */

import { detectPlatform, getProvider } from "./scrape-providers.ts";

export interface SoundVerificationResult {
  verified: boolean;
  method: "api" | "failed" | "not_supported" | "api_not_configured";
  soundId?: string;
  soundName?: string;
  confidence?: number;
  error?: string;
}

export interface PostDetails {
  postId: string;
  platform: string;
  soundId?: string;
  soundName?: string;
  hashtags?: string[];
  description?: string;
}

/**
 * Verify if a post uses a specific sound
 */
export async function verifySoundUsage(
  postUrl: string,
  requiredSoundId?: string
): Promise<SoundVerificationResult> {
  const platform = detectPlatform(postUrl);
  if (!platform) {
    return {
      verified: false,
      method: "not_supported",
      error: "Unsupported platform",
    };
  }

  try {
    const postDetails = await getPostDetails(postUrl);
    if (!postDetails) {
      const isTikTok = postUrl.includes("tiktok");
      return {
        verified: false,
        method: isTikTok ? "api_not_configured" : "failed",
        error: isTikTok
          ? "TikTok API not configured; configure TIKTOK_API_KEY for sound verification"
          : "Could not fetch post details",
      };
    }

    // If no sound required, mark as not required
    if (!requiredSoundId) {
      return {
        verified: true,
        method: "api",
        soundId: postDetails.soundId,
        soundName: postDetails.soundName,
      };
    }

    // Check if post uses the required sound
    const verified = postDetails.soundId === requiredSoundId;
    return {
      verified,
      method: "api",
      soundId: postDetails.soundId,
      soundName: postDetails.soundName,
      confidence: verified ? 100 : 0,
    };
  } catch (error) {
    return {
      verified: false,
      method: "failed",
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Get post details including sound, hashtags, description
 */
async function getPostDetails(postUrl: string): Promise<PostDetails | null> {
  const platform = detectPlatform(postUrl);
  if (!platform) return null;

  const provider = getProvider(platform);
  if (!provider) return null;

  try {
    // Use scraping to get post details
    // For MVP, we'll extract basic info from URL and mock API calls
    // In production, this would use actual platform APIs
    
    if (platform === "tiktok") {
      return await getTikTokPostDetails(postUrl);
    } else if (platform === "instagram") {
      return await getInstagramPostDetails(postUrl);
    } else if (platform === "youtube") {
      return await getYouTubePostDetails(postUrl);
    }
  } catch (error) {
    console.error(`Error fetching post details for ${platform}:`, error);
    return null;
  }

  return null;
}

/**
 * Get TikTok post details
 */
async function getTikTokPostDetails(url: string): Promise<PostDetails | null> {
  // Extract post ID
  const patterns = [
    /tiktok\.com\/@[\w.-]+\/video\/(\d+)/,
    /tiktok\.com\/v\/(\d+)/,
    /vm\.tiktok\.com\/([\w-]+)/,
  ];

  let postId: string | null = null;
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) {
      postId = match[1];
      break;
    }
  }

  if (!postId) return null;

  const apiKey = Deno.env.get('TIKTOK_API_KEY');
  if (!apiKey) {
    console.warn('[TikTok] API key not configured; sound verification skipped');
    return null;
  }

  try {
    // Use TikTok Research API or Content Posting API
    // Note: Research API requires approval and has specific use cases
    const response = await fetch(`https://open.tiktokapis.com/v2/research/video/query/`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query: {
          and: [
            { field: 'id', operation: 'EQ', field_values: [postId] }
          ]
        },
        max_count: 1,
      }),
    });

    if (!response.ok) {
      console.error('[TikTok] API error:', response.status, await response.text());
      throw new Error(`TikTok API error: ${response.status}`);
    }

    const data = await response.json();
    const video = data.data?.videos?.[0];

    if (!video) {
      console.warn('[TikTok] Video not found in API response');
      return null;
    }

    // Extract hashtags from description
    const hashtags = extractHashtags(video.video_description || '');

    return {
      postId: video.id,
      platform: "tiktok",
      soundId: video.music_id || null,
      soundName: video.music?.title || video.music_title || null,
      hashtags,
      description: video.video_description || '',
    };
  } catch (error) {
    console.error('[TikTok] API fetch failed:', error);
    return null;
  }
}

/**
 * Get Instagram post details
 */
async function getInstagramPostDetails(url: string): Promise<PostDetails | null> {
  const patterns = [/instagram\.com\/p\/([\w-]+)/, /instagram\.com\/reel\/([\w-]+)/];

  let postId: string | null = null;
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) {
      postId = match[1];
      break;
    }
  }

  if (!postId) return null;

  const accessToken = Deno.env.get('INSTAGRAM_ACCESS_TOKEN');
  if (!accessToken) {
    console.warn('[Instagram] Access token not configured, using mock data');
    // Fallback to mock data
    await new Promise((r) => setTimeout(r, 200));
    return {
      postId,
      platform: "instagram",
      soundId: `sound_${postId}_mock`,
      soundName: "Mock Sound",
      hashtags: [],
      description: "",
    };
  }

  try {
    // Use Instagram Graph API
    // Note: Requires media ID, not shortcode. For production, may need to convert shortcode to media ID
    const response = await fetch(
      `https://graph.instagram.com/${postId}?fields=id,caption,media_type,media_url,permalink,timestamp,like_count,comments_count&access_token=${accessToken}`
    );

    if (!response.ok) {
      console.error('[Instagram] API error:', response.status, await response.text());
      throw new Error(`Instagram API error: ${response.status}`);
    }

    const data = await response.json();

    // Extract hashtags from caption
    const hashtags = extractHashtags(data.caption || '');

    // For Reels, try to get audio info
    // Note: Instagram Graph API doesn't easily expose audio metadata
    // This would require additional API calls or scraping
    let soundId = null;
    let soundName = null;
    if (data.media_type === 'VIDEO' || data.media_type === 'REELS') {
      // Instagram doesn't provide direct audio/music metadata via Graph API
      // Would need to use Instagram Basic Display API or scraping
      soundId = null; // Not available via standard Graph API
      soundName = null;
    }

    return {
      postId: data.id,
      platform: "instagram",
      soundId,
      soundName,
      hashtags,
      description: data.caption || '',
    };
  } catch (error) {
    console.error('[Instagram] API fetch failed:', error);
    // Fallback to mock data on error
    await new Promise((r) => setTimeout(r, 200));
    return {
      postId,
      platform: "instagram",
      soundId: `sound_${postId}_mock`,
      soundName: "Mock Sound (API Failed)",
      hashtags: [],
      description: "",
    };
  }
}

/**
 * Get YouTube post details
 */
async function getYouTubePostDetails(url: string): Promise<PostDetails | null> {
  const patterns = [
    /youtube\.com\/watch\?v=([\w-]+)/,
    /youtu\.be\/([\w-]+)/,
    /youtube\.com\/shorts\/([\w-]+)/,
  ];

  let postId: string | null = null;
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) {
      postId = match[1];
      break;
    }
  }

  if (!postId) return null;

  const apiKey = Deno.env.get('YOUTUBE_API_KEY');
  if (!apiKey) {
    console.warn('[YouTube] API key not configured, using mock data');
    // Fallback to mock data
    await new Promise((r) => setTimeout(r, 200));
    return {
      postId,
      platform: "youtube",
      soundId: null,
      soundName: null,
      hashtags: [],
      description: "",
    };
  }

  try {
    // Use YouTube Data API v3
    const response = await fetch(
      `https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics&id=${postId}&key=${apiKey}`
    );

    if (!response.ok) {
      console.error('[YouTube] API error:', response.status, await response.text());
      throw new Error(`YouTube API error: ${response.status}`);
    }

    const data = await response.json();
    const video = data.items?.[0];

    if (!video) {
      console.warn('[YouTube] Video not found in API response');
      return null;
    }

    // Extract hashtags from description
    const hashtags = extractHashtags(video.snippet.description || '');

    // Extract hashtags from tags
    if (video.snippet.tags) {
      // YouTube tags are separate from hashtags
      // Add tags that start with # as hashtags
      video.snippet.tags.forEach((tag: string) => {
        if (tag.startsWith('#')) {
          const tagWithoutHash = tag.substring(1).toLowerCase();
          if (!hashtags.includes(tagWithoutHash)) {
            hashtags.push(tagWithoutHash);
          }
        }
      });
    }

    return {
      postId: video.id,
      platform: "youtube",
      soundId: null, // YouTube doesn't have "sounds" like TikTok
      soundName: null,
      hashtags,
      description: video.snippet.description || '',
    };
  } catch (error) {
    console.error('[YouTube] API fetch failed:', error);
    // Fallback to mock data on error
    await new Promise((r) => setTimeout(r, 200));
    return {
      postId,
      platform: "youtube",
      soundId: null,
      soundName: null,
      hashtags: [],
      description: "",
    };
  }
}

/**
 * Extract hashtags from post URL or description
 */
export function extractHashtags(text: string): string[] {
  const hashtagPattern = /#(\w+)/g;
  const matches = text.matchAll(hashtagPattern);
  return Array.from(matches, (m) => m[1].toLowerCase());
}

/**
 * Check if post contains required hashtags
 */
export function checkHashtagCompliance(
  postHashtags: string[],
  requiredHashtags: string[]
): { compliant: boolean; missing: string[] } {
  const normalizedRequired = requiredHashtags.map((h) => h.toLowerCase().replace("#", ""));
  const normalizedPost = postHashtags.map((h) => h.toLowerCase());
  
  const missing = normalizedRequired.filter(
    (req) => !normalizedPost.includes(req)
  );
  
  return {
    compliant: missing.length === 0,
    missing,
  };
}
