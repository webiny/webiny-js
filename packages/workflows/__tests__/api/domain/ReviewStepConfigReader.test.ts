import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ReviewStepConfigReader } from "~/api/domain/workflow/ReviewStepConfigReader.js";
import { createReviewStep } from "~tests/api/__helpers/fixtures.js";

describe("ReviewStepConfigReader.allowsReviewerPick", () => {
    it("is true for a review step that allows a manual pick", () => {
        const step = createReviewStep({ id: "legal", title: "Legal", allowManualPick: true });

        expect(ReviewStepConfigReader.allowsReviewerPick(step)).toBe(true);
    });

    it("is false when the step does not allow a pick", () => {
        const step = createReviewStep({ id: "legal", title: "Legal", allowManualPick: false });

        expect(ReviewStepConfigReader.allowsReviewerPick(step)).toBe(false);
    });

    it("is false when the config is not a review config", () => {
        const step = {
            ...createReviewStep({ id: "legal", title: "Legal", allowManualPick: true }),
            config: { teams: "team-reviewers" }
        };

        expect(ReviewStepConfigReader.allowsReviewerPick(step)).toBe(false);
    });

    it("is false for a step that is not a review step", () => {
        const step = {
            ...createReviewStep({ id: "legal", title: "Legal", allowManualPick: true }),
            type: "automation"
        };

        expect(ReviewStepConfigReader.allowsReviewerPick(step)).toBe(false);
    });
});
