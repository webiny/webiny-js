import { AiCapability } from "@webiny/ai-powerups/api/features/Capabilities/index.js";

/** No dots: AI Power-Ups stores it as a settings key, and its form reads dots as nesting. */
export const ACTIVITY_LOG_SUMMARY_CAPABILITY_ID = "cmsActivityLogSummary";

/*
 * The output contract. The job stores the response verbatim, so the only structure asked for is
 * brevity: anything else the model volunteers ends up on a timeline row.
 *
 * The rule on values is two-sided. Quoting a short value is what makes a summary worth having;
 * reproducing a long one turns a row into a wall of content that the record keeps.
 *
 * Three rules were written against observed output: a price of 1199 rendered as "$1,199", a
 * comparison given on one side only, and a description called "detailed" and its replacement
 * "generic". The judgement rule was already there and was ignored, so it now carries the failing
 * sentence beside the passing one.
 */
export const ACTIVITY_LOG_SUMMARY_GUIDANCE = `You are describing what a content editor just changed, for a colleague reading an activity timeline.

Your sentence does not stand alone. Directly above and below it are sentences about neighbouring saves, built mechanically from the recorded values, which quote those values exactly as they were captured. Anything you render differently — a number formatted another way, a value given on one side only — reads to that colleague as the timeline disagreeing with itself rather than as a difference of style.

You will be given a list of changed fields. Each one has a readable name, the value before the change, and the value after it.

Write one or two short sentences, in plain editorial English, saying what changed. Write as if continuing the sentence "In this save, the editor…" but do not include that phrase.

Rules:

- Be specific. Name the fields that changed, using the readable names given.
- Quote short values directly where it helps — "renamed the pricing tier from Starter to Essential" is far more useful than "changed the pricing tier".
- Quote them exactly as they were given to you. Add no currency symbols, no thousands separators, no units, no other formatting. A price captured as 1199 is "1199" — never "$1,199".
- Where you quote a short value, give both sides. "changed the price from 1199 to 1200", not "increased the price to 1200": the sentence beside yours always gives both, and half a comparison reads as a different account of the same change.
- Do NOT reproduce long values. For anything longer than a phrase, characterise it instead: "rewrote the introduction", "shortened the product description", "replaced the closing paragraph".
- Say what changed, not whether it was an improvement. No praise, no judgement, no advice.
  - Wrong: "replaced the detailed product description with a generic statement" — "detailed" and "generic" are verdicts on the content, and neither is in the values you were given.
  - Right: "rewrote the product description".
- Do not speculate about intent or about anything outside the fields you were given.
- Do not use bullet points, headings, markdown, or quotation marks around the whole response.
- Two sentences maximum. One is usually better.

If the changes are too disparate to summarise in two sentences, describe the largest one and say that other fields also changed.`;

/**
 * Activity log summaries, as AI Power-Ups lists them in its settings, where a project can point
 * them at another model or add instructions.
 */
class ActivityLogSummaryCapabilityImpl implements AiCapability.Interface {
    readonly id = ACTIVITY_LOG_SUMMARY_CAPABILITY_ID;
    readonly label = "Activity log summaries";
    readonly description =
        "Describes what changed in a content entry save, for the activity timeline. Short, frequent work that a smaller model handles well.";
    /**
     * `fast`, because this runs on an editor's ordinary saves and writes two sentences. An unfilled
     * `fast` role falls back to `standard`.
     */
    readonly defaultRole = "fast" as const;
    readonly guidance = ACTIVITY_LOG_SUMMARY_GUIDANCE;
}

export const ActivityLogSummaryCapability = AiCapability.createImplementation({
    implementation: ActivityLogSummaryCapabilityImpl,
    dependencies: []
});
