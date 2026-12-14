// @vitest-environment jsdom
import React from "react";
import { Result } from "@webiny/feature/admin";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { screen } from "@testing-library/react";
import { Container } from "@webiny/di";
import { ReviewToasts } from "~/admin/review/toasts/abstractions.js";
import { StepState } from "~/admin/review/domain/StepState.js";
import type { StepCandidate } from "~/admin/review/domain/types.js";
import { ReviewerPickerPresenterFeature } from "../../reviewerPicker/feature.js";
import { ReassignDialogPresenterFeature } from "../reassignFeature.js";
import { ReviewActionDialogs } from "./ReviewActionDialogs.js";
import { renderWithContainer } from "~/admin/review/testing/renderWithContainer.js";
import { createActor } from "~/admin/review/testing/createActor.js";
import { createReviewUseCaseFakes } from "~/admin/review/testing/createReviewUseCaseFakes.js";
import type { ReviewUseCaseFakes } from "~/admin/review/testing/createReviewUseCaseFakes.js";
import { registerReviewUseCaseFakes } from "~/admin/review/testing/registerReviewUseCaseFakes.js";
import { createFlags } from "~/admin/review/testing/createFlags.js";
import { createReview } from "~/admin/review/testing/reviewFixtures.js";
import { createReviewWithFlags } from "~/admin/review/testing/reviewFixtures.js";
import { createStep } from "~/admin/review/testing/createStep.js";

const createContainer = (fakes: ReviewUseCaseFakes) => {
    const container = new Container();
    registerReviewUseCaseFakes(container, fakes);
    container.registerInstance(ReviewToasts, { show: vi.fn() });
    ReviewerPickerPresenterFeature.register(container);
    ReassignDialogPresenterFeature.register(container);
    return container;
};

const createUseCases = (candidates: StepCandidate[]): ReviewUseCaseFakes => {
    const fakes = createReviewUseCaseFakes();
    const owner = createActor({ id: "user-2", displayName: "Luka Perić" });
    const step = createStep({ title: "Legal sign-off", state: StepState.InReview, owner });
    const review = createReview({ steps: [step] });
    const flags = createFlags({ canReassign: true });
    fakes.getReview.execute.mockResolvedValue(Result.ok(createReviewWithFlags(review, flags)));
    fakes.listReviewStepCandidates.execute.mockResolvedValue(Result.ok(candidates));
    return fakes;
};

describe("ReassignDialog through ReviewActionDialogs", () => {
    it("shows the nobody-eligible message and only Close", async () => {
        const fakes = createUseCases([
            {
                id: "user-2",
                displayName: "Luka Perić",
                teamNames: [],
                excluded: false,
                excludedReason: null
            }
        ]);

        renderWithContainer(
            <ReviewActionDialogs
                namespace={"cms.article"}
                request={{
                    kind: "reassign",
                    reviewId: "review-1",
                    stepId: "step-1",
                    context: "editor"
                }}
                reviewsUrl={null}
                onDone={vi.fn()}
                onClose={vi.fn()}
            />,
            createContainer(fakes)
        );

        expect(await screen.findByText("Reassign “Legal sign-off”")).toBeTruthy();
        expect(
            await screen.findByText("Nobody else is eligible to review this step.")
        ).toBeTruthy();
        expect(screen.getByText("“Spring campaign” · currently Luka Perić.")).toBeTruthy();
        expect(screen.queryByText("Reviewer")).toBeNull();
        expect(screen.getByRole("button", { name: "Close" })).toBeTruthy();
        expect(screen.queryByText("Reassign")).toBeNull();
        expect(
            screen.queryByText("The previous owner (if any) and the new owner are notified.")
        ).toBeNull();
    });

    it("shows the picker, the hint and a disabled Reassign when people are eligible", async () => {
        const fakes = createUseCases([
            {
                id: "user-3",
                displayName: "Ivan Horvat",
                teamNames: [],
                excluded: false,
                excludedReason: null
            }
        ]);

        renderWithContainer(
            <ReviewActionDialogs
                namespace={"cms.article"}
                request={{
                    kind: "reassign",
                    reviewId: "review-1",
                    stepId: "step-1",
                    context: "editor"
                }}
                reviewsUrl={null}
                onDone={vi.fn()}
                onClose={vi.fn()}
            />,
            createContainer(fakes)
        );

        expect(
            await screen.findByText("The previous owner (if any) and the new owner are notified.")
        ).toBeTruthy();
        expect(screen.getByText("Choose who reviews this step on “Spring campaign”.")).toBeTruthy();
        expect(screen.getByText("New owner", { selector: "span" })).toBeTruthy();
        expect(screen.getByPlaceholderText("Search people")).toBeTruthy();
        const confirm = screen.getByText("Reassign", { selector: "button *, button" });
        expect(confirm.closest("button")?.getAttribute("aria-disabled")).toBe("true");
        expect(screen.getByRole("button", { name: "Cancel" })).toBeTruthy();
    });
});
