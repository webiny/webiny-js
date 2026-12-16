import type { ReviewData } from "~/api/domain/review/types.js";
import type { Workflow } from "~/api/domain/workflow/types.js";
import { createReviewStep } from "./fixtures.js";
import { createStartedReview } from "./fixtures.js";
import { createWorkflow } from "./fixtures.js";

export const LEGAL_CHANNEL = "channel-legal";
export const EDITORIAL_CHANNEL = "channel-editorial";

const createNotificationWorkflow = (): Workflow => {
    return createWorkflow({
        steps: [
            {
                ...createReviewStep({ id: "legal", title: "Legal review", allowManualPick: true }),
                notifications: [{ id: LEGAL_CHANNEL }]
            },
            {
                ...createReviewStep({ id: "editorial", title: "Editorial review" }),
                notifications: [{ id: EDITORIAL_CHANNEL }]
            }
        ]
    });
};

export const createNotificationReview = (): ReviewData => {
    return createStartedReview({ workflow: createNotificationWorkflow() }).toData();
};
