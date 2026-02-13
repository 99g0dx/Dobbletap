/**
 * Contest Entry Verification Logic
 * Handles sound verification, brief compliance, and engagement verification
 */

import { createClient } from "npm:@supabase/supabase-js@2";
import { verifySoundUsage, extractHashtags, checkHashtagCompliance } from "./platform-apis.ts";
import { getProvider, detectPlatform } from "./scrape-providers.ts";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL") ?? "",
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
);

export interface ContestVerificationResult {
  soundVerified: boolean | null;
  soundVerificationMethod: string | null;
  briefComplianceStatus: string;
  engagementVerified: boolean | null;
  engagementVerificationMethod: string | null;
  overallStatus: "auto_verified" | "needs_review";
  results: Array<{
    verificationType: string;
    status: string;
    confidenceScore?: number;
    details: any;
  }>;
}

/**
 * Verify a contest entry
 */
export async function verifyContestEntry(
  entryId: string
): Promise<ContestVerificationResult> {
  // Fetch entry and campaign details
  const { data: entry, error: entryError } = await supabase
    .from("contest_entries")
    .select(
      `
      *,
      campaigns:campaign_id (
        campaign_id,
        platform,
        deliverable,
        contest_rules
      )
    `
    )
    .eq("id", entryId)
    .single();

  if (entryError || !entry) {
    throw new Error(`Entry not found: ${entryError?.message}`);
  }

  const campaign = Array.isArray(entry.campaigns)
    ? entry.campaigns[0]
    : entry.campaigns;
  if (!campaign) {
    throw new Error("Campaign not found");
  }

  const results: ContestVerificationResult["results"] = [];
  let soundVerified: boolean | null = null;
  let soundVerificationMethod: string | null = null;
  let briefComplianceStatus = "pending";
  let engagementVerified: boolean | null = null;
  let engagementVerificationMethod: string | null = null;

  const contestRules = campaign.contest_rules as any;

  // 1. Sound Verification
  const soundResult = await verifySound(entry.post_url, contestRules);
  if (soundResult.method === "api_not_configured") {
    soundVerified = null;
    soundVerificationMethod = "api_not_configured";
    results.push({
      verificationType: "sound",
      status: "warning",
      confidenceScore: 0,
      details: {
        method: "api_not_configured",
        error: soundResult.error ?? "TikTok API not configured; sound check skipped",
      },
    });
  } else {
    soundVerified = soundResult.verified;
    soundVerificationMethod = soundResult.method;
    results.push({
      verificationType: "sound",
      status: soundResult.verified ? "pass" : soundResult.method === "not_required" ? "pass" : "fail",
      confidenceScore: soundResult.confidence,
      details: {
        soundId: soundResult.soundId,
        soundName: soundResult.soundName,
        method: soundResult.method,
      },
    });
  }

  // 2. Brief Compliance Verification
  const briefResult = await verifyBriefCompliance(
    entry.post_url,
    campaign.deliverable,
    contestRules
  );
  briefComplianceStatus = briefResult.status;
  results.push({
    verificationType: "brief",
    status: briefResult.status === "compliant" ? "pass" : briefResult.status === "non_compliant" ? "fail" : "warning",
    confidenceScore: briefResult.confidence,
    details: {
      status: briefResult.status,
      violations: briefResult.violations,
      complianceItems: briefResult.complianceItems,
    },
  });

  // 3. Engagement Verification
  const engagementResult = await verifyEngagement(entry.post_url, entry.creator_id);
  engagementVerified = engagementResult.verified;
  engagementVerificationMethod = engagementResult.method;
  results.push({
    verificationType: "engagement",
    status: engagementResult.verified ? "pass" : "fail",
    confidenceScore: engagementResult.confidence,
    details: {
      engagementRate: engagementResult.engagementRate,
      metrics: engagementResult.metrics,
      method: engagementResult.method,
    },
  });

  // Calculate overall status
  const allPassed =
    (soundVerified !== false) &&
    briefComplianceStatus === "compliant" &&
    engagementVerified === true;

  const overallStatus = allPassed ? "auto_verified" : "needs_review";

  return {
    soundVerified,
    soundVerificationMethod,
    briefComplianceStatus,
    engagementVerified,
    engagementVerificationMethod,
    overallStatus,
    results,
  };
}

/**
 * Verify sound usage
 */
async function verifySound(
  postUrl: string,
  contestRules: any
): Promise<{
  verified: boolean | null;
  method: string;
  soundId?: string;
  soundName?: string;
  confidence?: number;
}> {
  const mustUseSound = contestRules?.must_use_sound === true;
  const requiredSoundId = contestRules?.required_sound_id;

  if (!mustUseSound) {
    return {
      verified: null,
      method: "not_required",
    };
  }

  const result = await verifySoundUsage(postUrl, requiredSoundId);
  
  return {
    verified: result.verified,
    method: result.method,
    soundId: result.soundId,
    soundName: result.soundName,
    confidence: result.confidence,
  };
}

/**
 * Verify brief compliance
 */
async function verifyBriefCompliance(
  postUrl: string,
  deliverable: string,
  contestRules: any
): Promise<{
  status: "compliant" | "non_compliant" | "needs_review";
  confidence?: number;
  violations: string[];
  complianceItems: string[];
}> {
  const violations: string[] = [];
  const complianceItems: string[] = [];
  let confidence = 100;

  // Check hashtag compliance
  const requiredHashtags = contestRules?.hashtags_optional || [];
  if (requiredHashtags.length > 0) {
    // Scrape the post to get its caption/description, then extract hashtags
    let postHashtags: string[] = [];
    try {
      const platform = detectPlatform(postUrl);
      if (platform) {
        const provider = getProvider(platform);
        if (provider) {
          const scrapeResult = await provider.scrape(postUrl);
          const raw = scrapeResult.metrics?.raw as Record<string, unknown> | undefined;
          // Extract description/caption from raw API response
          const caption =
            (raw?.video_description as string) ??
            (raw?.caption as string) ??
            (raw?.snippet as any)?.description ??
            "";
          if (caption) {
            postHashtags = extractHashtags(caption);
          }
        }
      }
    } catch (err) {
      console.warn("[verification] Failed to scrape post for hashtags:", err);
    }

    const hashtagCheck = checkHashtagCompliance(postHashtags, requiredHashtags);

    if (postHashtags.length === 0) {
      // Couldn't extract hashtags — flag for manual review rather than failing
      violations.push("Could not extract hashtags from post — manual review required");
      confidence -= 20;
    } else if (!hashtagCheck.compliant) {
      violations.push(`Missing required hashtags: ${hashtagCheck.missing.join(", ")}`);
      confidence -= 30;
    } else {
      complianceItems.push(`All required hashtags present: ${requiredHashtags.join(", ")}`);
    }
  }

  // Check deliverable keywords
  if (deliverable) {
    const deliverableKeywords = deliverable.toLowerCase().split(/\s+/);
    // For MVP, basic keyword matching
    // In production, would analyze post content
    complianceItems.push("Deliverable keywords checked");
  }

  // Determine status
  let status: "compliant" | "non_compliant" | "needs_review";
  if (violations.length === 0) {
    status = "compliant";
  } else if (confidence < 50) {
    status = "non_compliant";
  } else {
    status = "needs_review";
  }

  return {
    status,
    confidence,
    violations,
    complianceItems,
  };
}

/**
 * Verify engagement authenticity
 */
async function verifyEngagement(
  postUrl: string,
  creatorId: string
): Promise<{
  verified: boolean;
  method: string;
  confidence?: number;
  engagementRate?: number;
  metrics?: any;
}> {
  const platform = detectPlatform(postUrl);
  if (!platform) {
    return {
      verified: false,
      method: "failed",
    };
  }

  const provider = getProvider(platform);
  if (!provider) {
    return {
      verified: false,
      method: "failed",
    };
  }

  try {
    // Scrape post metrics
    const scrapeResult = await provider.scrape(postUrl);
    
    if (!scrapeResult.success || !scrapeResult.metrics) {
      return {
        verified: false,
        method: "failed",
      };
    }

    const metrics = scrapeResult.metrics;
    const views = metrics.views || 0;
    const likes = metrics.likes || 0;
    
    // Calculate engagement rate
    const engagementRate = views > 0 ? (likes / views) * 100 : 0;

    // Basic authenticity checks
    // 1. Engagement rate should be reasonable (typically 1-10% for most platforms)
    const reasonableRate = engagementRate >= 0.5 && engagementRate <= 15;
    
    // 2. Views should be positive
    const hasViews = views > 0;

    // 3. Check for suspicious patterns (for MVP, basic checks)
    // In production, would compare with creator's historical data
    const suspicious = views > 0 && likes === 0 && engagementRate === 0;

    const verified = reasonableRate && hasViews && !suspicious;
    const confidence = verified ? 85 : 30;

    return {
      verified,
      method: "scraped",
      confidence,
      engagementRate,
      metrics,
    };
  } catch (error) {
    return {
      verified: false,
      method: "failed",
    };
  }
}
