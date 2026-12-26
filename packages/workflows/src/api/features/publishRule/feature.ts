import { createFeature } from "@webiny/feature/api";
import { ApprovedReviewPublishRule } from "./ApprovedReviewPublishRule/ApprovedReviewPublishRule.js";
import { ForcePublishMarkers } from "./ForcePublishMarkers/ForcePublishMarkers.js";
import { ScheduledPublishRun } from "./ScheduledPublishRun/ScheduledPublishRun.js";
import { DisableForcePublishOnScheduledRunDecorator } from "./DisableForcePublishOnScheduledRunDecorator.js";

export const PublishRuleFeature = createFeature({
    name: "Workflows/PublishRule",
    register(container) {
        container.register(ApprovedReviewPublishRule);
        container.register(ForcePublishMarkers).inSingletonScope();
        container.register(ScheduledPublishRun).inSingletonScope();
        container.registerDecorator(DisableForcePublishOnScheduledRunDecorator);
    }
});
