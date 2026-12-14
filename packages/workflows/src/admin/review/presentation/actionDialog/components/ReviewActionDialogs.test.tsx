// @vitest-environment jsdom
import { DomainError } from "@webiny/feature/admin";
import React from "react";
import { Result } from "@webiny/feature/admin";
import { beforeEach } from "vitest";
import type { Mock } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { fireEvent } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { waitFor } from "@testing-library/react";
import { Container } from "@webiny/di";
import { ReviewToasts } from "~/admin/review/toasts/abstractions.js";
import { StepState } from "~/admin/review/domain/StepState.js";
import { ReviewActionDialogPresenterFeature } from "../feature.js";
import { ReassignDialogPresenterFeature } from "../reassignFeature.js";
import { ReviewerPickerPresenterFeature } from "../../reviewerPicker/feature.js";
import { ReviewActionDialogs } from "./ReviewActionDialogs.js";
import { ReviewBar } from "~/admin/review/presentation/targetReview/components/ReviewBar.js";
import { renderWithContainer } from "~/admin/review/testing/renderWithContainer.js";
import { createFakePresenter } from "~/admin/review/testing/fakeTargetReviewPresenter.js";
import { createTargetReviewViewModel } from "~/admin/review/testing/createTargetReviewViewModel.js";
import { createActor } from "~/admin/review/testing/createActor.js";
import { createReviewUseCaseFakes } from "~/admin/review/testing/createReviewUseCaseFakes.js";
import type { ReviewUseCaseFakes } from "~/admin/review/testing/createReviewUseCaseFakes.js";
import { registerReviewUseCaseFakes } from "~/admin/review/testing/registerReviewUseCaseFakes.js";
import { createFlags } from "~/admin/review/testing/createFlags.js";
import { createReview } from "~/admin/review/testing/reviewFixtures.js";
import { createReviewWithFlags } from "~/admin/review/testing/reviewFixtures.js";
import { createStep } from "~/admin/review/testing/createStep.js";
import { at } from "~/admin/review/testing/at.js";

const createContainer = (fakes: ReviewUseCaseFakes) => {
    const container = new Container();
    registerReviewUseCaseFakes(container, fakes);
    container.registerInstance(ReviewToasts, { show: vi.fn() });
    ReviewActionDialogPresenterFeature.register(container);
    ReviewerPickerPresenterFeature.register(container);
    ReassignDialogPresenterFeature.register(container);
    return container;
};

const createUseCases = (): ReviewUseCaseFakes => {
    const fakes = createReviewUseCaseFakes();
    const review = createReview({
        currentStepId: "step-1",
        steps: [
            createStep({
                title: "Legal sign-off",
                state: StepState.InReview,
                owner: createActor({ id: "user-2", displayName: "Luka Perić" })
            })
        ]
    });
    const flags = createFlags();
    const loaded = createReviewWithFlags(review, flags);
    fakes.getReview.execute.mockResolvedValue(Result.ok(loaded));
    return fakes;
};

const FAILED_AT = at(10, 20);

const createFailedUseCases = (): ReviewUseCaseFakes => {
    const fakes = createReviewUseCaseFakes();
    const failed = createReview({
        currentStepId: "step-1",
        steps: [
            createStep({
                title: "AI tone check",
                type: "ai",
                state: StepState.Failed,
                owner: createActor({ type: "ai" }),
                comment: "Provider unavailable: request timed out after 60 s",
                finishedOn: FAILED_AT
            })
        ]
    });
    const flags = createFlags({ canRestart: true });
    const loaded = createReviewWithFlags(failed, flags);
    fakes.getReview.execute.mockResolvedValue(Result.ok(loaded));
    return fakes;
};

describe("ReviewActionDialogs", () => {
    let onDone: Mock<() => void>;
    let onClose: Mock<() => void>;

    beforeEach(() => {
        onDone = vi.fn<() => void>();
        onClose = vi.fn<() => void>();
    });

    it("renders nothing without a request", () => {
        const fakes = createUseCases();
        renderWithContainer(
            <ReviewActionDialogs
                namespace={"cms.article"}
                request={null}
                reviewsUrl={null}
                onDone={onDone}
                onClose={onClose}
            />,
            createContainer(fakes)
        );

        expect(screen.queryByRole("dialog")).toBeNull();
    });

    it("loads the review and shows the reject dialog with the counter and a disabled confirm", async () => {
        const fakes = createUseCases();
        renderWithContainer(
            <ReviewActionDialogs
                namespace={"cms.article"}
                request={{
                    kind: "reject",
                    reviewId: "review-1",
                    stepId: "step-1",
                    context: "editor"
                }}
                reviewsUrl={null}
                onDone={onDone}
                onClose={onClose}
            />,
            createContainer(fakes)
        );

        expect(await screen.findByText("Reject “Legal sign-off”?")).toBeTruthy();
        expect(screen.getByText("0 / 10 min.")).toBeTruthy();
        expect(screen.getByText("Reject").closest("button")?.getAttribute("aria-disabled")).toBe(
            "true"
        );
    });

    it("keeps the reject hint until the first edit, then shows the length error (AD2)", async () => {
        const fakes = createUseCases();
        renderWithContainer(
            <ReviewActionDialogs
                namespace={"cms.article"}
                request={{
                    kind: "reject",
                    reviewId: "review-1",
                    stepId: "step-1",
                    context: "editor"
                }}
                reviewsUrl={null}
                onDone={onDone}
                onClose={onClose}
            />,
            createContainer(fakes)
        );
        await screen.findByText("Reject “Legal sign-off”?");

        expect(screen.queryByText("Use at least 10 characters.")).toBeNull();
        expect(screen.getByText("Reason")).toBeTruthy();
        expect(screen.getByRole("button", { name: "Cancel" })).toBeTruthy();

        fireEvent.change(screen.getByRole("textbox"), {
            target: { value: "too short" }
        });

        expect(await screen.findByText("Use at least 10 characters.")).toBeTruthy();
        expect(screen.getByText("9 / 10 min.")).toBeTruthy();
    });

    it("uses the list wording when the request comes from the list (AD3)", async () => {
        const fakes = createUseCases();
        renderWithContainer(
            <ReviewActionDialogs
                namespace={"cms.article"}
                request={{ kind: "start", reviewId: "review-1", stepId: "step-1", context: "list" }}
                reviewsUrl={null}
                onDone={onDone}
                onClose={onClose}
            />,
            createContainer(fakes)
        );

        expect(
            await screen.findByText(/You become the owner of this step on “.+” and it leaves/)
        ).toBeTruthy();
    });

    it("submits an approve and calls onDone", async () => {
        const fakes = createUseCases();
        renderWithContainer(
            <ReviewActionDialogs
                namespace={"cms.article"}
                request={{
                    kind: "approve",
                    reviewId: "review-1",
                    stepId: "step-1",
                    context: "editor"
                }}
                reviewsUrl={null}
                onDone={onDone}
                onClose={onClose}
            />,
            createContainer(fakes)
        );
        await screen.findByText("Approve “Legal sign-off”?");

        fireEvent.click(screen.getByText("Approve", { selector: "button *, button" }));

        await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
        expect(fakes.approveReviewStep.execute).toHaveBeenCalledWith({
            namespace: "cms.article",
            reviewId: "review-1",
            stepId: "step-1",
            comment: null
        });
    });

    it("forwards listRefreshed and onConflict to the reassign dialog (R220, F1)", async () => {
        const fakes = createUseCases();
        fakes.listReviewStepCandidates.execute.mockResolvedValue(
            Result.ok([
                {
                    id: "user-3",
                    displayName: "Ivan Horvat",
                    teamNames: [],
                    excluded: false,
                    excludedReason: null
                }
            ])
        );
        fakes.reassignReviewStep.execute.mockResolvedValue(
            Result.fail(
                new DomainError({
                    message: "Conflict.",
                    code: "Workflows/Review/StepNotReassignable"
                })
            )
        );
        const onConflict = vi.fn();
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
                listRefreshed={true}
                onConflict={onConflict}
                onDone={onDone}
                onClose={onClose}
            />,
            createContainer(fakes)
        );
        await screen.findByText("Reassign “Legal sign-off”");
        fireEvent.click(screen.getByRole("combobox"));
        fireEvent.click(await screen.findByText("Ivan Horvat"));

        fireEvent.click(screen.getByRole("button", { name: "Reassign" }));

        expect(await screen.findByText(/The list has been refreshed\./)).toBeTruthy();
        expect(onConflict).toHaveBeenCalledTimes(1);
    });

    it("collapses to Close after a conflict", async () => {
        const fakes = createUseCases();
        fakes.startReviewStep.execute.mockResolvedValue(
            Result.fail(
                new DomainError({
                    message: "Conflict.",
                    code: "Workflows/Review/StepNotCurrent"
                })
            )
        );
        renderWithContainer(
            <ReviewActionDialogs
                namespace={"cms.article"}
                request={{
                    kind: "start",
                    reviewId: "review-1",
                    stepId: "step-1",
                    context: "editor"
                }}
                reviewsUrl={null}
                onDone={onDone}
                onClose={onClose}
            />,
            createContainer(fakes)
        );
        await screen.findByText("Start “Legal sign-off”?");

        fireEvent.click(screen.getByText("Start", { selector: "button *, button" }));

        expect(await screen.findByText("Someone else acted first")).toBeTruthy();
        expect(screen.getByText("Close")).toBeTruthy();
        expect(screen.queryByText("Cancel")).toBeNull();
        fireEvent.click(screen.getByText("Close"));
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("shows the restart dialog with the failed attempt and restarts on confirm", async () => {
        const fakes = createFailedUseCases();
        renderWithContainer(
            <ReviewActionDialogs
                namespace={"cms.article"}
                request={{
                    kind: "restart",
                    reviewId: "review-1",
                    stepId: "step-1",
                    context: "editor"
                }}
                reviewsUrl={null}
                onDone={onDone}
                onClose={onClose}
            />,
            createContainer(fakes)
        );

        expect(await screen.findByText("Restart “AI tone check”?")).toBeTruthy();
        expect(
            screen.getByText(
                "Last attempt failed at 10:20: Provider unavailable: request timed out after 60 s. Restarting runs the step again from the start."
            )
        ).toBeTruthy();
        fireEvent.click(screen.getByText("Restart", { selector: "button *, button" }));

        await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
        expect(fakes.restartReviewStep.execute).toHaveBeenCalledWith({
            namespace: "cms.article",
            reviewId: "review-1",
            stepId: "step-1"
        });
    });

    it("collapses to Close with the restart conflict when the step is running again", async () => {
        const fakes = createFailedUseCases();
        const running = createReview({
            currentStepId: "step-1",
            steps: [
                createStep({
                    title: "AI tone check",
                    type: "ai",
                    state: StepState.InReview,
                    owner: createActor({ type: "ai" })
                })
            ]
        });
        fakes.getReview.execute
            .mockResolvedValueOnce(
                Result.ok(
                    createReviewWithFlags(
                        createReview({
                            currentStepId: "step-1",
                            steps: [
                                createStep({
                                    title: "AI tone check",
                                    type: "ai",
                                    state: StepState.Failed,
                                    owner: createActor({ type: "ai" }),
                                    finishedOn: FAILED_AT
                                })
                            ]
                        }),
                        createFlags({ canRestart: true })
                    )
                )
            )
            .mockResolvedValueOnce(Result.ok(createReviewWithFlags(running, createFlags())));
        fakes.restartReviewStep.execute.mockResolvedValue(
            Result.fail(
                new DomainError({ message: "Conflict.", code: "Workflows/Review/InvalidState" })
            )
        );
        renderWithContainer(
            <ReviewActionDialogs
                namespace={"cms.article"}
                request={{
                    kind: "restart",
                    reviewId: "review-1",
                    stepId: "step-1",
                    context: "editor"
                }}
                reviewsUrl={null}
                onDone={onDone}
                onClose={onClose}
            />,
            createContainer(fakes)
        );
        await screen.findByText("Restart “AI tone check”?");

        fireEvent.click(screen.getByText("Restart", { selector: "button *, button" }));

        expect(await screen.findByText("Someone else acted first")).toBeTruthy();
        expect(
            screen.getByText(
                /Someone restarted “AI tone check” at .+\. It is running again, so your restart was not saved\./
            )
        ).toBeTruthy();
        expect(screen.getByText("Close")).toBeTruthy();
        expect(onDone).not.toHaveBeenCalled();
    });

    it("is mounted by the review bar from the open action and closes through the presenter", async () => {
        const presenter = createFakePresenter(
            createTargetReviewViewModel({
                openAction: { kind: "approve", stepId: "step-1", reviewId: "review-1" },
                reviewId: "review-1"
            })
        );
        const fakes = createUseCases();
        renderWithContainer(
            <ReviewBar presenter={presenter} namespace={"cms.article"} reviewsUrl={null} />,
            createContainer(fakes)
        );

        expect(await screen.findByText("Approve “Legal sign-off”?")).toBeTruthy();
        fireEvent.click(screen.getByText("Cancel"));
        expect(presenter.closeAction).toHaveBeenCalledTimes(1);
    });
});
