import type { WorkflowModelParser } from "@webiny/workflows/api/features/model/WorkflowModelParser/index.js";
import { APP_HEADLESS_CMS } from "~/shared/constants.js";
import { APP_WEBSITE_BUILDER } from "~/shared/constants.js";

interface ReviewTarget {
    targetId: string;
    targetRevisionId: string;
}

export class ReviewNotificationLink {
    private constructor(
        readonly app: string,
        readonly contentId: string
    ) {}

    // The inbox opens a CMS entry from "<modelId>:<entryId>" and a Website Builder page from its revision id.
    static from(
        parsed: WorkflowModelParser.Parsed | null,
        review: ReviewTarget
    ): ReviewNotificationLink | null {
        if (!parsed) {
            return null;
        }
        if (parsed.app === APP_HEADLESS_CMS) {
            return new ReviewNotificationLink(parsed.app, `${parsed.modelId}:${review.targetId}`);
        }
        if (parsed.app === APP_WEBSITE_BUILDER) {
            return new ReviewNotificationLink(parsed.app, review.targetRevisionId);
        }
        return new ReviewNotificationLink(parsed.app, review.targetId);
    }
}
