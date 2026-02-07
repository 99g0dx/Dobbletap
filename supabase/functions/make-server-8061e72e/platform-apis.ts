/**
 * Platform API wrappers for verification purposes
 * Extends scrape-providers.ts functionality for verification checks
 */

import { detectPlatform, getProvider } from "./scrape-providers.ts";

export interface SoundVerificationResult {
  verified: boolean;
  method: "api" | "failed" | "not_supported";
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
      return {
        verified: false,
        method: "failed",
        error: "Could not fetch post details",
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

  // Mock API call - in production, use TikTok API
  // For now, return mock data
  // TODO: Integrate with actual TikTok API
  await new Promise((r) => setTimeout(r, 200));
  
  return {
    postId,
    platform: "tiktok",
    soundId: `sound_${postId}_mock`, // Mock sound ID
    soundName: "Mock Sound",
    hashtags: [],
    description: "",
  };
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

  // Mock API call - in production, use Instagram Graph API
  // For Reels, check sound usage via API
  await new Promise((r) => setTimeout(r, 200));
  
  return {
    postId,
    platform: "instagram",
    soundId: `sound_${postId}_mock`, // Mock sound ID for Reels
    soundName: "Mock Sound",
    hashtags: [],
    description: "",
  };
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

  // Mock API call - in production, use YouTube Data API
  await new Promise((r) => setTimeout(r, 200));
  
  return {
    postId,
    platform: "youtube",
    // YouTube doesn't have "sounds" in the same way, but may have music
    hashtags: [],
    description: "",
  };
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
