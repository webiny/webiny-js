import { DomainError } from "@webiny/feature/admin";
import React from "react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { act } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { within } from "@testing-library/react";
import { waitFor } from "@testing-library/react";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/admin";
import { TargetReviewNotFoundError } from "~/domain/review/errors.js";
import { ReviewToasts } from "~/review/toasts/abstractions.js";
import { RequestReviewPresenterFeature } from "../../requestReview/feature.js";
import { ReviewerPickerPresenterFeature } from "../../reviewerPicker/feature.js";
import { renderWithContainer } from "~/review/testing/renderWithContainer.js";
import { ReviewBar } from "./ReviewBar.js";
import type { ReviewBarLayout } from "./ReviewBarLayout.js";
import { renderWithAdminUi } from "~/review/testing/renderWithAdminUi.js";
import { createFakePresenter } from "~/review/testing/fakeTargetReviewPresenter.js";
import { createTargetReviewViewModel } from "~/review/testing/createTargetReviewViewModel.js";
import type { TargetReviewPresenter } from "../abstractions.js";
import { createWorkflow } from "~/review/testing/createWorkflow.js";
import { GetBoundWorkflowUseCase } from "~/review/useCases/getBoundWorkflow/abstractions.js";
import { GetTargetReviewUseCase } from "~/review/useCases/getTargetReview/abstractions.js";
import { EventPublisher } from "@webiny/app/features/eventPublisher/abstractions.js";
import type { Identity } from "@webiny/app-admin/domain/Identity.js";
import { IdentityContext } from "@webiny/app-admin/features/security/IdentityContext/abstractions.js";
import { ReviewActivity } from "~/review/activity/abstractions.js";
import { PublishingOverridesRepository } from "~/review/publishingOverrides/repository/abstractions.js";
import { createFakePublishingOverridesRepository } from "~/review/testing/FakePublishingOverridesRepository.js";
import { ReviewState } from "~/review/domain/ReviewState.js";
import { createFakeActivity } from "~/review/testing/fakeReviewActivity.js";
import { createReviewUseCaseFakes } from "~/review/testing/createReviewUseCaseFakes.js";
import { registerReviewUseCaseFakes } from "~/review/testing/registerReviewUseCaseFakes.js";
import { createReview } from "~/review/testing/reviewFixtures.js";
import { createReviewWithFlags } from "~/review/testing/reviewFixtures.js";
import { TARGET } from "~/review/testing/reviewTarget.js";
import { ReviewActionDialogPresenterFeature } from "../../actionDialog/feature.js";
import { TargetReviewPresenterFeature } from "../feature.js";
import { ListStepCandidatesUseCase } from "~/review/useCases/listStepCandidates/abstractions.js";
import { RequestReviewUseCase } from "~/review/useCases/requestReview/abstractions.js";

const renderBar = (
    vm: TargetReviewPresenter.ViewModel,
    onOpenDetails?: () => void,
    layout?: ReviewBarLayout
) => {
    const presenter = createFakePresenter(vm);
    const result = renderWithAdminUi(
        <ReviewBar
            presenter={presenter}
            namespace={"cms.article"}
            reviewsUrl={null}
            onOpenDetails={onOpenDetails}
            layout={layout}
        />
    );
    return { presenter, ...result };
};

describe("ReviewBar", () => {
    it("renders nothing for content without a workflow", () => {
        const { container } = renderBar(
            createTargetReviewViewModel({ status: "noWorkflow", message: "" })
        );

        expect(container.querySelector("[data-role='review-bar']")).toBeNull();
        expect(screen.queryByText("Loading review status…")).toBeNull();
    });

    it("renders the skeleton with the loading text and no actions (QBZ-1)", () => {
        renderBar(
            createTargetReviewViewModel({
                status: "loading",
                message: "Loading review status…",
                lockText: null,
                stateTag: null,
                progress: null
            })
        );

        expect(screen.getByText("Loading review status…")).toBeTruthy();
        expect(screen.queryAllByRole("button")).toHaveLength(0);
    });

    it("renders the failed alert with Try again that refreshes the presenter", () => {
        const { presenter } = renderBar(
            createTargetReviewViewModel({
                status: "failed",
                failureKind: "error",
                message: "Could not load the review status",
                lockText: "Editing and publishing are unavailable until it loads.",
                stateTag: null,
                progress: null
            })
        );

        expect(screen.getByText("Could not load the review status")).toBeTruthy();
        expect(
            screen.getByText("Editing and publishing are unavailable until it loads.")
        ).toBeTruthy();
        fireEvent.click(screen.getByText("Try again"));
        expect(presenter.refresh).toHaveBeenCalledTimes(1);
    });

    it("renders the failed status inside the bar card with a cloud_off tile and a refresh Try again (QBZ-1)", () => {
        const { container } = renderBar(
            createTargetReviewViewModel({
                status: "failed",
                failureKind: "error",
                message: "Could not load the review status",
                lockText: "Editing and publishing are unavailable until it loads.",
                stateTag: null,
                progress: null
            })
        );

        const card = container.querySelector("[data-role='review-bar']") as HTMLElement;
        expect(card).not.toBeNull();
        expect(within(card).getByText("Could not load the review status")).toBeTruthy();
        expect(
            within(card).getByText("Editing and publishing are unavailable until it loads.")
        ).toBeTruthy();
        const tile = card.querySelector("[data-role='review-bar-failed-tile']") as HTMLElement;
        expect(tile.tagName.toLowerCase()).toBe("svg");
        const retry = within(card).getByRole("button", { name: /Try again/ });
        expect(retry.querySelector("svg")).not.toBeNull();
    });

    it("renders a read without access as an EmptyState with a title and body, without Try again (R225)", () => {
        const { container } = renderBar(
            createTargetReviewViewModel({
                status: "failed",
                failureKind: "noAccess",
                message:
                    "You don't have access to this content or its review. Ask an administrator if you need it.",
                lockText: null,
                stateTag: null,
                progress: null
            })
        );

        expect(container.querySelector("[data-role='review-bar']")).toBeNull();
        expect(screen.getByText("You don't have access to this content")).toBeTruthy();
        expect(
            screen.getByText(
                "You don't have access to this content or its review. Ask an administrator if you need it."
            )
        ).toBeTruthy();
        // The EmptyState illustration sits in a centred (text-center) block; the old Alert has none.
        expect(container.querySelector(".text-center svg[aria-hidden='true']")).not.toBeNull();
        expect(screen.queryByText("Try again")).toBeNull();
    });

    it("renders the loading text", () => {
        renderBar(
            createTargetReviewViewModel({
                status: "loading",
                message: "Loading review status…",
                lockText: null,
                stateTag: null,
                progress: null
            })
        );

        expect(screen.getByText("Loading review status…")).toBeTruthy();
    });

    it("renders the full lock text without truncation", () => {
        const lockText =
            "This revision is locked. Create a new revision to fix it, then request a new review.";
        const { container } = renderBar(
            createTargetReviewViewModel({ status: "none", lockText, progress: null })
        );

        const el = container.querySelector("[data-role='review-bar-lock-text']") as HTMLElement;
        expect(el.textContent).toBe(lockText);
        expect(el.className).not.toContain("truncate");
    });

    it("renders the lock text inline in the meta row for the strip and on its own line for the card", () => {
        const vm = createTargetReviewViewModel({
            status: "none",
            lockText: "Publishing needs an approved review.",
            progress: null
        });
        const strip = renderBar(vm, undefined, "strip");
        const stripMeta = strip.container.querySelector("[data-role='review-bar-meta']");
        expect(stripMeta?.querySelector("[data-role='review-bar-lock-text']")).not.toBeNull();
        strip.unmount();

        const card = renderBar(vm, undefined, "card");
        const lock = card.container.querySelector("[data-role='review-bar-lock-text']");
        expect(lock).not.toBeNull();
        expect(lock?.closest("[data-role='review-bar-meta']")).toBeNull();
    });

    it("renders Request review and records the request", () => {
        const { presenter } = renderBar(
            createTargetReviewViewModel({
                status: "none",
                message: "This content needs a review before it can be published.",
                lockText: "Publishing needs an approved review.",
                tile: "rule",
                stateTag: null,
                stepStateTag: null,
                stepMeta: null,
                ownerName: null,
                progress: null,
                reviewId: null,
                actions: [
                    {
                        kind: "request",
                        label: "Request review",
                        icon: "send",
                        stepId: null,
                        emphasis: "primary",
                        disabledReason: null
                    }
                ]
            })
        );

        expect(
            screen.getByText("This content needs a review before it can be published.")
        ).toBeTruthy();
        expect(screen.getByText("Publishing needs an approved review.")).toBeTruthy();
        fireEvent.click(screen.getByText("Request review"));
        expect(presenter.openAction).toHaveBeenCalledWith("request", null);
    });

    it("renders message, tag, meta, lock text and the actions in view model order", () => {
        const { presenter } = renderBar(
            createTargetReviewViewModel({
                actions: [
                    {
                        kind: "cancel",
                        label: "Cancel review",
                        icon: "block",
                        stepId: "step-2",
                        emphasis: "ghost",
                        disabledReason: null
                    },
                    {
                        kind: "takeOver",
                        label: "Take over",
                        icon: "front_hand",
                        stepId: "step-2",
                        emphasis: "secondary",
                        disabledReason: null
                    },
                    {
                        kind: "approve",
                        label: "Approve",
                        icon: "check",
                        stepId: "step-2",
                        emphasis: "primary",
                        disabledReason: null
                    }
                ]
            })
        );

        expect(screen.getByText("Luka Perić is reviewing this step.")).toBeTruthy();
        expect(screen.queryByText(/^Review:/)).toBeNull();
        expect(screen.getByText("In review")).toBeTruthy();
        expect(screen.getByText("Step 2 of 3: Legal sign-off")).toBeTruthy();
        expect(screen.getByText("Owner: Luka Perić")).toBeTruthy();
        expect(
            screen.getByText(
                "Editing, publishing and moving are locked while this revision is in review."
            )
        ).toBeTruthy();
        const labels = screen
            .getAllByRole("button")
            .map(button => button.textContent)
            .filter(text => ["Cancel review", "Take over", "Approve"].includes(text ?? ""));
        expect(labels).toEqual(["Take over", "Approve"]);

        fireEvent.click(screen.getByText("Take over"));
        expect(presenter.openAction).toHaveBeenCalledWith("takeOver", "step-2");
    });

    it("renders Restart from the actions of the view model and opens it for the failed step (R266)", () => {
        const { presenter } = renderBar(
            createTargetReviewViewModel({
                actions: [
                    {
                        kind: "cancel",
                        label: "Cancel review",
                        icon: "block",
                        stepId: "step-2",
                        emphasis: "ghost",
                        disabledReason: null
                    },
                    {
                        kind: "restart",
                        label: "Restart",
                        icon: "refresh",
                        stepId: "step-2",
                        emphasis: "primary",
                        disabledReason: null
                    }
                ]
            })
        );

        const labels = screen
            .getAllByRole("button")
            .map(button => button.textContent)
            .filter(text => ["Cancel review", "Restart"].includes(text ?? ""));
        // Cancel review lives in the More review actions menu, only Restart stays a button.
        expect(labels).toEqual(["Restart"]);

        fireEvent.click(screen.getByText("Restart"));
        expect(presenter.openAction).toHaveBeenCalledWith("restart", "step-2");
    });

    it("renders a blocked Request review as a disabled button that carries its reason", () => {
        const reason = "Save your changes before requesting a review.";
        const { presenter } = renderBar(
            createTargetReviewViewModel({
                status: "none",
                actions: [
                    {
                        kind: "request",
                        label: "Request review",
                        icon: "send",
                        stepId: null,
                        emphasis: "primary",
                        disabledReason: reason
                    }
                ]
            })
        );

        const button = screen.getByRole("button", { name: "Request review" });
        expect(button.getAttribute("aria-disabled")).toBe("true");
        const describedBy = button.getAttribute("aria-describedby");
        expect(describedBy).toBeTruthy();
        expect(document.getElementById(describedBy ?? "")?.textContent).toBe(reason);

        fireEvent.click(button);
        expect(presenter.openAction).not.toHaveBeenCalled();
    });

    it("renders no Restart when the view model offers none", () => {
        renderBar(createTargetReviewViewModel({ actions: [] }));

        expect(screen.queryByText("Restart")).toBeNull();
    });

    it("shows the progress count and opens Review details only when a handler is passed", () => {
        const onOpenDetails = vi.fn();
        const first = renderBar(createTargetReviewViewModel(), onOpenDetails);

        expect(screen.getByText("1 of 3 steps approved")).toBeTruthy();
        fireEvent.click(screen.getByText("Review details"));
        expect(onOpenDetails).toHaveBeenCalledTimes(1);
        first.unmount();

        renderBar(createTargetReviewViewModel());
        expect(screen.queryByText("Review details")).toBeNull();
    });

    it("renders the lock text on its own line below the meta row", () => {
        const { container } = renderBar(createTargetReviewViewModel());

        const meta = container.querySelector("[data-role='review-bar-meta']") as HTMLElement;
        const lock = container.querySelector("[data-role='review-bar-lock-text']") as HTMLElement;
        expect(meta.contains(lock)).toBe(false);
        expect(meta.compareDocumentPosition(lock) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it("renders one meta row with the step swatch, step text, tag and owner name", () => {
        const { container } = renderBar(createTargetReviewViewModel());

        const meta = container.querySelectorAll("[data-role='review-bar-meta']");
        expect(meta).toHaveLength(1);
        const row = meta[0] as HTMLElement;
        expect(row.querySelector("[style*='background']")).not.toBeNull();
        expect(within(row).getByText("Step 2 of 3: Legal sign-off")).toBeTruthy();
        expect(within(row).getByText("In review")).toBeTruthy();
        expect(row.textContent).toContain("Owner: Luka Perić");
        expect(row.textContent).not.toContain("locked while this revision");
    });

    it("renders no swatch and no background style when the review has no step colour", () => {
        const { container } = renderBar(
            createTargetReviewViewModel({ stepColor: null, reviewKind: "approved" })
        );

        expect(container.querySelector("[style*='background']")).toBeNull();
    });

    it.each([
        "rate_review",
        "hourglass_empty",
        "check_circle",
        "sync_problem",
        "cancel",
        "rule"
    ] as const)("renders the %s tile as an icon", tile => {
        const { container } = renderBar(createTargetReviewViewModel({ tile }));

        const tileElement = container.querySelector("[data-role='review-bar-tile']");
        expect(tileElement?.tagName.toLowerCase()).toBe("svg");
    });

    it("lays out the progress row with a separator, the progress bar and the details button", () => {
        const { container } = renderBar(createTargetReviewViewModel(), vi.fn());

        const row = container.querySelector("[data-role='review-bar-progress']") as HTMLElement;
        expect(row.previousElementSibling?.getAttribute("role")).toBe("none");
        const bar = within(row).getByRole("progressbar", { name: "Review progress" });
        expect(bar.getAttribute("aria-valuetext")).toBe("1 of 3 steps approved");
        const details = within(row).getByRole("button", { name: /Review details/ });
        expect(details.querySelector("svg")).not.toBeNull();
        expect(within(row).getByText("1 of 3 steps approved")).toBeTruthy();
        expect(within(row).queryByRole("button", { name: "1 of 3 steps approved" })).toBeNull();
    });

    describe("primary action", () => {
        const renderWithPrimary = (
            reviewKind: "rejected" | "approved" | "overridden" | "inProgress" | "none",
            onClick = vi.fn()
        ) => {
            const presenter = createFakePresenter(createTargetReviewViewModel({ reviewKind }));
            renderWithAdminUi(
                <ReviewBar
                    presenter={presenter}
                    namespace={"cms.article"}
                    reviewsUrl={null}
                    primaryAction={{ label: "New revision", onClick }}
                />
            );
            return onClick;
        };

        it.each(["rejected", "approved", "overridden"] as const)(
            "shows the primary action for a finished %s review",
            reviewKind => {
                const onClick = renderWithPrimary(reviewKind);

                fireEvent.click(screen.getByRole("button", { name: "New revision" }));

                expect(onClick).toHaveBeenCalledTimes(1);
            }
        );

        it.each(["inProgress", "none"] as const)(
            "does not show the primary action for a %s review",
            reviewKind => {
                renderWithPrimary(reviewKind);

                expect(screen.queryByRole("button", { name: "New revision" })).toBeNull();
            }
        );

        it("shows no primary action when none is provided", () => {
            renderBar(createTargetReviewViewModel({ reviewKind: "rejected" }));

            expect(screen.queryByRole("button", { name: "New revision" })).toBeNull();
        });
    });

    it("centres the actions column", () => {
        const { container } = renderBar(createTargetReviewViewModel());

        const actions = container.querySelector("[data-role='review-bar-actions']");
        expect(actions?.className).toContain("items-center");
    });

    it("disables the actions while busy", () => {
        const { presenter } = renderBar(
            createTargetReviewViewModel({
                busy: true,
                actions: [
                    {
                        kind: "approve",
                        label: "Approve",
                        icon: "check",
                        stepId: "step-2",
                        emphasis: "primary",
                        disabledReason: null
                    }
                ]
            })
        );

        const button = screen.getByText("Approve").closest("button");
        expect(button?.getAttribute("aria-disabled")).toBe("true");
        fireEvent.click(screen.getByText("Approve"));
        expect(presenter.openAction).not.toHaveBeenCalled();
    });

    it("gives the progress bar the approved share as a percent", () => {
        const base = createTargetReviewViewModel();
        const progress = base.progress!;
        renderBar(
            createTargetReviewViewModel({ progress: { ...progress, approved: 4, total: 5 } })
        );

        expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("80");
    });

    it("renders no progress row for a review without steps", () => {
        const { container } = renderBar(
            createTargetReviewViewModel({ progress: { approved: 0, total: 0 } })
        );

        expect(container.querySelector("[data-role='review-bar-progress']")).toBeNull();
    });

    it("renders no empty meta row", () => {
        const { container } = renderBar(
            createTargetReviewViewModel({
                stepMeta: null,
                stepColor: null,
                stepStateTag: null,
                ownerName: null,
                lockText: null
            })
        );

        expect(container.querySelector("[data-role='review-bar-meta']")).toBeNull();
    });

    it("shows a 300-character rejection message in full", () => {
        const message = `Rejected at Legal: “${"z".repeat(300)}”`;
        renderBar(createTargetReviewViewModel({ message }));

        expect(screen.getByText(message)).toBeTruthy();
    });

    it("keeps the progress text plain: no popover opens from it", () => {
        renderBar(createTargetReviewViewModel());

        fireEvent.click(screen.getByText("1 of 3 steps approved"));

        expect(document.querySelector("[data-slot='popover-content']")).toBeNull();
        expect(screen.queryByRole("button", { name: /steps approved/ })).toBeNull();
    });
});

describe("ReviewBar, overflow menu", () => {
    const cancel: TargetReviewPresenter.ViewModel["actions"][number] = {
        kind: "cancel",
        label: "Cancel review",
        icon: "block",
        stepId: "step-2",
        emphasis: "ghost",
        disabledReason: null
    };
    const reassign: TargetReviewPresenter.ViewModel["actions"][number] = {
        kind: "reassign",
        label: "Reassign",
        icon: "swap_horiz",
        stepId: "step-2",
        emphasis: "tertiary",
        disabledReason: null
    };
    const approve: TargetReviewPresenter.ViewModel["actions"][number] = {
        kind: "approve",
        label: "Approve",
        icon: "check",
        stepId: "step-2",
        emphasis: "primary",
        disabledReason: null
    };

    it("puts Cancel review and Reassign into the More review actions menu", async () => {
        const { presenter } = renderBar(
            createTargetReviewViewModel({ actions: [cancel, reassign, approve] })
        );

        expect(screen.queryByRole("button", { name: "Cancel review" })).toBeNull();
        expect(screen.queryByRole("button", { name: "Reassign" })).toBeNull();
        expect(screen.getByRole("button", { name: "Approve" })).toBeTruthy();

        const trigger = screen.getByRole("button", { name: "More review actions" });
        fireEvent.keyDown(trigger, { key: "Enter" });

        const items = await screen.findAllByRole("menuitem");
        expect(items.map(item => item.textContent)).toEqual(["Cancel review", "Reassign"]);

        // The item's onClick sits on its inner element, so click the label.
        fireEvent.click(screen.getByText("Reassign"));
        expect(presenter.openAction).toHaveBeenCalledWith("reassign", "step-2");
    });

    it("renders no menu when neither Cancel review nor Reassign is available", () => {
        renderBar(createTargetReviewViewModel({ actions: [approve] }));

        expect(screen.queryByRole("button", { name: "More review actions" })).toBeNull();
    });

    it("renders the menu for one available overflow action", () => {
        renderBar(createTargetReviewViewModel({ actions: [reassign] }));

        expect(screen.getByRole("button", { name: "More review actions" })).toBeTruthy();
    });
});

describe("ReviewBar after a conflict (F1)", () => {
    it("refreshes the bar when the request dialog hits a conflict", async () => {
        const container = new Container();
        const workflow = createWorkflow();
        const conflict = new DomainError({
            message: "Active.",
            code: "Workflows/Review/AlreadyActive"
        });
        const getBoundWorkflow = {
            execute: vi
                .fn<GetBoundWorkflowUseCase.Interface["execute"]>()
                .mockResolvedValue(Result.ok(workflow))
        };
        const listStepCandidates = {
            execute: vi
                .fn<ListStepCandidatesUseCase.Interface["execute"]>()
                .mockResolvedValue(Result.ok([]))
        };
        const requestReview = {
            execute: vi
                .fn<RequestReviewUseCase.Interface["execute"]>()
                .mockResolvedValue(Result.fail(conflict))
        };
        container.registerInstance(GetBoundWorkflowUseCase, getBoundWorkflow);
        container.registerInstance(ListStepCandidatesUseCase, listStepCandidates);
        container.registerInstance(RequestReviewUseCase, requestReview);
        container.registerInstance(ReviewToasts, { show: vi.fn() });
        ReviewerPickerPresenterFeature.register(container);
        RequestReviewPresenterFeature.register(container);
        const presenter = createFakePresenter(
            createTargetReviewViewModel({
                status: "none",
                reviewId: null,
                openAction: { kind: "request", stepId: null, reviewId: null }
            })
        );
        renderWithContainer(
            <ReviewBar presenter={presenter} namespace={"cms.article"} reviewsUrl={null} />,
            container
        );
        await screen.findByText("Editorial check");

        fireEvent.click(screen.getByRole("button", { name: "Request review" }));

        expect(await screen.findByText("Someone else acted first")).toBeTruthy();
        await waitFor(() => expect(presenter.refresh).toHaveBeenCalledTimes(1));
        expect(presenter.actionDone).not.toHaveBeenCalled();
    });
});

describe("ReviewBar, an action dialog across a refresh (R2)", () => {
    it("keeps the conflict when the refresh after it leaves the bar without a review", async () => {
        const container = new Container();
        const fakes = createReviewUseCaseFakes();
        const active = createReviewWithFlags(createReview());
        const cancelled = createReviewWithFlags(
            createReview({ state: ReviewState.Cancelled, isActive: false })
        );
        fakes.getReview.execute
            .mockResolvedValueOnce(Result.ok(active))
            .mockResolvedValue(Result.ok(cancelled));
        fakes.approveReviewStep.execute.mockResolvedValue(
            Result.fail(
                new DomainError({ message: "Conflict.", code: "Workflows/Review/InvalidState" })
            )
        );
        const getTargetReview = {
            execute: vi
                .fn<GetTargetReviewUseCase.Interface["execute"]>()
                .mockResolvedValueOnce(Result.ok(active))
                .mockResolvedValue(Result.fail(new TargetReviewNotFoundError(TARGET)))
        };
        const identity = { teams: [] } as unknown as Identity;
        registerReviewUseCaseFakes(container, fakes);
        container.registerInstance(GetBoundWorkflowUseCase, {
            execute: vi
                .fn<GetBoundWorkflowUseCase.Interface["execute"]>()
                .mockResolvedValue(Result.ok(createWorkflow()))
        });
        container.registerInstance(GetTargetReviewUseCase, getTargetReview);
        container.registerInstance(EventPublisher, {
            publish: vi.fn().mockResolvedValue(undefined)
        });
        container.registerInstance(ReviewActivity, createFakeActivity());
        container.registerInstance(
            PublishingOverridesRepository,
            createFakePublishingOverridesRepository()
        );
        container.registerInstance(IdentityContext, {
            getIdentity: () => identity,
            setIdentity: vi.fn(),
            clear: vi.fn()
        });
        container.registerInstance(ReviewToasts, { show: vi.fn() });
        TargetReviewPresenterFeature.register(container);
        ReviewActionDialogPresenterFeature.register(container);
        const { presenter } = TargetReviewPresenterFeature.resolve(container);
        await presenter.init({
            target: TARGET,
            canRequest: true,
            isPublished: false,
            isUnpublished: false,
            contentReloader: null,
            unsavedChanges: null
        });
        renderWithContainer(
            <ReviewBar presenter={presenter} namespace={"cms.article"} reviewsUrl={null} />,
            container
        );
        act(() => presenter.openAction("approve", "step-1"));
        await screen.findByText("Approve “Editorial check”?");

        fireEvent.click(screen.getByRole("button", { name: "Approve" }));

        expect(await screen.findByText("Someone else acted first")).toBeTruthy();
        await waitFor(() => expect(getTargetReview.execute).toHaveBeenCalledTimes(2));
        await waitFor(() => expect(presenter.vm.status).toBe("none"));
        expect(presenter.vm.reviewId).toBeNull();
        expect(screen.getByText("Someone else acted first")).toBeTruthy();
        expect(
            screen.getByText(/Someone cancelled this review at .+, so your approval/)
        ).toBeTruthy();
    });
});

describe("ReviewBar, running and failed steps (R263, R264)", () => {
    const runningTag = {
        label: "Running",
        variant: "accent-light" as const,
        icon: "progress_activity" as const
    };

    it("renders the running message, the Running tag with its icon and the meta line", () => {
        renderBar(
            createTargetReviewViewModel({
                message: "AI tone check is running.",
                tile: "rate_review",
                stepStateTag: runningTag,
                stepStateTooltip: "AI tone check is running since 14:20.",
                stepMeta: "Step 1 of 1: AI tone check",
                ownerName: "AI tone check",
                progress: { approved: 0, total: 1 }
            })
        );

        expect(screen.getByText("AI tone check is running.")).toBeTruthy();
        const tag = screen.getByText("Running");
        expect(tag.parentElement?.querySelector("[data-testid='svg-icon']")).not.toBeNull();
        expect(
            screen.getByText(
                "Editing, publishing and moving are locked while this revision is in review."
            )
        ).toBeTruthy();
    });

    it("renders the failed message with the Failed tag", () => {
        renderBar(
            createTargetReviewViewModel({
                message: "Notify web team failed: Webhook returned 503 Service Unavailable",
                tile: "sync_problem",
                stepStateTag: { label: "Failed", variant: "destructive" },
                stepStateTooltip:
                    "Notify web team failed. The requester or an operator can restart it.",
                stepMeta: "Step 1 of 1: Notify web team",
                ownerName: "Notify web team"
            })
        );

        expect(
            screen.getByText("Notify web team failed: Webhook returned 503 Service Unavailable")
        ).toBeTruthy();
        expect(screen.getByText("Failed")).toBeTruthy();
    });
});

describe("ReviewBar, content notice (R262)", () => {
    const AI_TEXT = "Content updated by AI tone check. The editor loaded the latest version.";
    const AUTOMATION_TEXT =
        "Content updated by Notify web team. The editor loaded the latest version.";

    it("shows the notice as a strip inside the bar card with its icon", () => {
        const { container } = renderBar(
            createTargetReviewViewModel({ contentNotice: { text: AI_TEXT, icon: "auto_awesome" } })
        );

        const bar = container.querySelector("[data-role='review-bar']") as HTMLElement;
        const notice = bar.querySelector("[data-role='content-notice']") as HTMLElement;
        expect(notice).not.toBeNull();
        expect(notice.getAttribute("role")).toBe("status");
        expect(notice.textContent).toContain(AI_TEXT);
        expect(notice.querySelector("[data-testid='svg-icon']")).not.toBeNull();
    });

    it("shows the notice of an automation step with its own text", () => {
        renderBar(
            createTargetReviewViewModel({ contentNotice: { text: AUTOMATION_TEXT, icon: "bolt" } })
        );

        expect(screen.getByText(AUTOMATION_TEXT)).toBeTruthy();
    });

    it("shows no notice without one", () => {
        const { container } = renderBar(createTargetReviewViewModel());

        expect(container.querySelector("[data-role='content-notice']")).toBeNull();
        expect(screen.queryByText(/Content updated by/)).toBeNull();
    });

    describe("layout", () => {
        it("renders the card by default", () => {
            const { container } = renderBar(createTargetReviewViewModel());

            const bar = container.querySelector("[data-role='review-bar']") as HTMLElement;
            expect(bar.closest("[data-card='content']")).not.toBeNull();
        });

        it("renders a full-width strip with a separator and no card", () => {
            const { container } = renderBar(createTargetReviewViewModel(), undefined, "strip");

            const bar = container.querySelector("[data-role='review-bar']") as HTMLElement;
            expect(bar.closest("[data-card='content']")).toBeNull();
            expect(bar.nextElementSibling?.getAttribute("role")).toBe("none");
        });

        it("renders the failed state as a strip too", () => {
            const { container } = renderBar(
                createTargetReviewViewModel({
                    status: "failed",
                    failureKind: "error",
                    message: "Could not load the review status",
                    lockText: "Unavailable.",
                    stateTag: null,
                    progress: null
                }),
                undefined,
                "strip"
            );

            const bar = container.querySelector("[data-role='review-bar']") as HTMLElement;
            expect(bar.closest("[data-card='content']")).toBeNull();
            expect(bar.nextElementSibling?.getAttribute("role")).toBe("none");
        });

        it("renders the loading skeleton as a strip too", () => {
            const { container } = renderBar(
                createTargetReviewViewModel({
                    status: "loading",
                    message: "Loading review status…"
                }),
                undefined,
                "strip"
            );

            const bar = container.querySelector("[data-role='review-bar-skeleton']") as HTMLElement;
            expect(bar.closest("[data-card='content']")).toBeNull();
            expect(bar.nextElementSibling?.getAttribute("role")).toBe("none");
        });
    });
});
