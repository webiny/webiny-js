import { createFeature } from "@webiny/feature/api";
import { ApprovedReviewPublishRule } from "./ApprovedReviewPublishRule/ApprovedReviewPublishRule.js";
import { ForcePublishMarkers } from "./ForcePublishMarkers/ForcePublishMarkers.js";
import { ScheduledPublishRun } from "./ScheduledPublishRun/ScheduledPublishRun.js";
import { DisableForcePublishOnScheduledRunDecorator } from "./DisableForcePublishOnScheduledRunDecorator.js";

export const PublishRuleFeature = createFeature({
    name: "Workflows/PublishRule",
    register(container) {
        // The publish rule, shared by the publish hooks and the scheduler guards of every app.
        container.register(ApprovedReviewPublishRule);
        // Force publish call-chain state: one instance per request container, so the rule, the
        // scope decorators and the after-publish handlers share it.
        container.register(ForcePublishMarkers).inSingletonScope();
        container.register(ScheduledPublishRun).inSingletonScope();
        // A scheduled run never gets the force publish override (decision 7).
        container.registerDecorator(DisableForcePublishOnScheduledRunDecorator);
    }
});
