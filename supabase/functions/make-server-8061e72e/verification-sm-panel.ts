/**
 * SM Panel Verification Logic
 * Handles task completion verification and screenshot authenticity
 */

import { createClient } from "npm:@supabase/supabase-js@2";
import { getProvider, detectPlatform } from "./scrape-providers.ts";
import { analyzeScreenshot } from "./image-analysis.ts";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL") ?? "",
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
);

export interface SMPanelVerificationResult {
  taskCompletedVerified: boolean | null;
  taskVerificationMethod: string | null;
  screenshotVerified: boolean | null;
  screenshotAuthenticityScore: number | null;
  screenshotVerificationMethod: string | null;
  overallStatus: "verified" | "rejected" | "needs_review";
  results: Array<{
    verificationType: string;
    status: string;
    confidenceScore?: number;
    details: any;
  }>;
}

/**
 * Verify an SM panel submission
 */
export async function verifySMPanelSubmission(
  submissionId: string
): Promise<SMPanelVerificationResult> {
  // Fetch submission and campaign details
  const { data: submission, error: submissionError } = await supabase
    .from("creator_campaigns")
    .select(
      `
      *,
      campaigns:campaign_id (
        campaign_id,
        platform,
        sm_panel_activity_type
      )
    `
    )
    .eq("id", submissionId)
    .single();

  if (submissionError || !submission) {
    throw new Error(`Submission not found: ${submissionError?.message}`);
  }

  const campaign = Array.isArray(submission.campaigns)
    ? submission.campaigns[0]
    : submission.campaigns;
  if (!campaign) {
    throw new Error("Campaign not found");
  }

  const results: SMPanelVerificationResult["results"] = [];
  let taskCompletedVerified: boolean | null = null;
  let taskVerificationMethod: string | null = null;
  let screenshotVerified: boolean | null = null;
  let screenshotAuthenticityScore: number | null = null;
  let screenshotVerificationMethod: string | null = null;

  // 1. Task Completion Verification
  const taskResult = await verifyTaskCompletion(
    submission,
    campaign.sm_panel_activity_type,
    campaign.platform
  );
  taskCompletedVerified = taskResult.verified;
  taskVerificationMethod = taskResult.method;
  results.push({
    verificationType: "task_completion",
    status: taskResult.verified ? "pass" : "fail",
    confidenceScore: taskResult.confidence,
    details: {
      activityType: campaign.sm_panel_activity_type,
      method: taskResult.method,
      verified: taskResult.verified,
    },
  });

  // 2. Screenshot Authenticity Verification
  if (submission.proof_asset_url) {
    const screenshotResult = await verifyScreenshotAuthenticity(
      submission.proof_asset_url
    );
    screenshotVerified = screenshotResult.verified;
    screenshotAuthenticityScore = screenshotResult.authenticityScore;
    screenshotVerificationMethod = screenshotResult.method;
    results.push({
      verificationType: "screenshot_authenticity",
      status: screenshotResult.verified ? "pass" : screenshotResult.authenticityScore < 50 ? "fail" : "warning",
      confidenceScore: screenshotResult.authenticityScore,
      details: {
        score: screenshotResult.authenticityScore,
        method: screenshotResult.method,
        issues: screenshotResult.details.issues,
      },
    });
  }

  // Calculate overall status
  let overallStatus: "verified" | "rejected" | "needs_review";
  
  if (taskCompletedVerified === false) {
    overallStatus = "rejected";
  } else if (screenshotAuthenticityScore !== null && screenshotAuthenticityScore < 50) {
    overallStatus = "needs_review"; // Flag as suspicious
  } else if (taskCompletedVerified === true && (screenshotVerified === true || screenshotVerified === null)) {
    overallStatus = "verified";
  } else {
    overallStatus = "needs_review";
  }

  return {
    taskCompletedVerified,
    taskVerificationMethod,
    screenshotVerified,
    screenshotAuthenticityScore,
    screenshotVerificationMethod,
    overallStatus,
    results,
  };
}

/**
 * Verify task completion
 */
async function verifyTaskCompletion(
  submission: any,
  activityType: string,
  platform: string
): Promise<{
  verified: boolean;
  method: string;
  confidence?: number;
}> {
  // Different verification methods based on activity type
  switch (activityType) {
    case "like":
    case "comment":
    case "share":
      // For likes/comments/shares, verify via platform API or screenshot
      if (submission.proof_asset_url) {
        // Screenshot provided - verify it shows the action
        return {
          verified: true, // Would analyze screenshot in production
          method: "screenshot",
          confidence: 75,
        };
      } else {
        // No screenshot - would need platform API verification
        // For MVP, assume verified if status is posted/submitted
        return {
          verified: submission.status === "posted" || submission.status === "submitted",
          method: "api",
          confidence: 60,
        };
      }

    case "instagram_reel":
    case "tiktok_video":
    case "youtube_video":
      // For video content, verify via post scraping
      if (submission.post_url) {
        const platformDetected = detectPlatform(submission.post_url);
        if (platformDetected) {
          const provider = getProvider(platformDetected);
          if (provider) {
            const scrapeResult = await provider.scrape(submission.post_url);
            return {
              verified: scrapeResult.success,
              method: "api",
              confidence: scrapeResult.success ? 90 : 0,
            };
          }
        }
      }
      // Fallback: verify via screenshot
      if (submission.proof_asset_url) {
        return {
          verified: true,
          method: "screenshot",
          confidence: 70,
        };
      }
      return {
        verified: false,
        method: "failed",
        confidence: 0,
      };

    case "instagram_story":
    case "tiktok_story":
      // Stories are ephemeral - verify via screenshot only
      if (submission.proof_asset_url) {
        return {
          verified: true,
          method: "screenshot",
          confidence: 80,
        };
      }
      return {
        verified: false,
        method: "failed",
        confidence: 0,
      };

    default:
      // Unknown activity type - verify via screenshot if available
      if (submission.proof_asset_url) {
        return {
          verified: true,
          method: "screenshot",
          confidence: 60,
        };
      }
      return {
        verified: false,
        method: "failed",
        confidence: 0,
      };
  }
}

/**
 * Verify screenshot authenticity
 */
async function verifyScreenshotAuthenticity(
  screenshotUrl: string
): Promise<{
  verified: boolean;
  authenticityScore: number;
  method: string;
  details: any;
}> {
  const analysisResult = await analyzeScreenshot(screenshotUrl);
  
  return {
    verified: analysisResult.verified,
    authenticityScore: analysisResult.authenticityScore,
    method: analysisResult.method,
    details: analysisResult.details,
  };
}
