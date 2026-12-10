import type { PublishIssue } from "../../../shared/errors.js";
import { PublishValidator as Abstraction } from "./abstractions.js";

/**
 * The demo's publish validators. A page whose title contains "Not ready" fails both, so a single
 * failed publish carries more than one issue.
 */
class PublishValidatorImpl implements Abstraction.Interface {
    validate(page: Abstraction.Page): PublishIssue[] {
        const title = page.properties?.title ?? "";
        if (!title.includes("Not ready")) {
            return [];
        }

        return [
            {
                validatorId: "forthQuote",
                code: "FORTH_QUOTE_NOT_READY",
                title: "Forth Quote",
                message: "Forth Quote is not ready to publish.",
                details: ["Please select a Plan."],
                context: { pageId: page.id, componentName: "Custom/PlanCalculator" }
            },
            {
                validatorId: "seo",
                code: "SEO_DESCRIPTION_MISSING",
                title: "SEO",
                message: "The page has no SEO description.",
                details: ["Add an SEO description."],
                context: { pageId: page.id }
            }
        ];
    }
}

export const PublishValidator = Abstraction.createImplementation({
    implementation: PublishValidatorImpl,
    dependencies: []
});
