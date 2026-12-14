// @vitest-environment jsdom
import { DomainError } from "@webiny/feature/admin";
import { beforeEach } from "vitest";
import { Result } from "@webiny/feature/admin";
import type { Mock } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { ReviewToasts } from "~/admin/review/toasts/abstractions.js";
import { StepState } from "~/admin/review/domain/StepState.js";
import { NO_ACCESS_MESSAGE } from "../noAccessMessage.js";
import type { StepCandidate } from "~/admin/review/domain/types.js";
import { ReviewerPickerPresenterFeature } from "../reviewerPicker/feature.js";
import { ReassignDialogPresenterFeature } from "./reassignFeature.js";
import type { ReassignDialogInitParams } from "./reassignAbstractions.js";
import { createActor } from "~/admin/review/testing/createActor.js";
import { createReviewUseCaseFakes } from "~/admin/review/testing/createReviewUseCaseFakes.js";
import type { ReviewUseCaseFakes } from "~/admin/review/testing/createReviewUseCaseFakes.js";
import { registerReviewUseCaseFakes } from "~/admin/review/testing/registerReviewUseCaseFakes.js";
import { createFlags } from "~/admin/review/testing/createFlags.js";
import { createReview } from "~/admin/review/testing/reviewFixtures.js";
import { createReviewWithFlags } from "~/admin/review/testing/reviewFixtures.js";
import { createStep } from "~/admin/review/testing/createStep.js";

const LUKA = createActor({ id: "user-2", displayName: "Luka Perić" });

const CANDIDATES: StepCandidate[] = [
    {
        id: "user-2",
        displayName: "Luka Perić",
        teamNames: [],
        excluded: false,
        excludedReason: null
    },
    {
        id: "user-3",
        displayName: "Ivan Horvat",
        teamNames: [],
        excluded: false,
        excludedReason: null
    },
    {
        id: "user-4",
        displayName: "Petra Novak",
        teamNames: [],
        excluded: true,
        excludedReason: null
    }
];

interface Setup extends ReviewUseCaseFakes {
    presenter: ReturnType<typeof ReassignDialogPresenterFeature.resolve>["presenter"];
    toasts: { show: Mock };
    onDone: Mock;
    onClose: Mock;
    params: () => ReassignDialogInitParams;
}

const createSetup = (): Setup => {
    const container = new Container();
    const toasts = { show: vi.fn() };
    const fakes = createReviewUseCaseFakes();
    const step = createStep({
        id: "step-1",
        title: "Legal sign-off",
        state: StepState.InReview,
        owner: LUKA
    });
    const review = createReview({ currentStepId: "step-1", steps: [step] });
    const flags = createFlags({ canReassign: true });
    const loaded = createReviewWithFlags(review, flags);
    fakes.getReview.execute.mockResolvedValue(Result.ok(loaded));
    fakes.listReviewStepCandidates.execute.mockResolvedValue(Result.ok(CANDIDATES));
    registerReviewUseCaseFakes(container, fakes);
    container.registerInstance(ReviewToasts, toasts);
    ReviewerPickerPresenterFeature.register(container);
    ReassignDialogPresenterFeature.register(container);
    const { presenter } = ReassignDialogPresenterFeature.resolve(container);
    const onDone = vi.fn();
    const onClose = vi.fn();
    return {
        ...fakes,
        presenter,
        toasts,
        onDone,
        onClose,
        params: () => ({
            namespace: "cms.article",
            request: {
                kind: "reassign",
                reviewId: "review-1",
                stepId: "step-1",
                context: "editor"
            },
            reviewsUrl: "/cms/content-reviews",
            onDone,
            onClose
        })
    };
};

describe("ReassignDialogPresenter", () => {
    let setup: Setup;

    beforeEach(() => {
        setup = createSetup();
    });

    it("loads the review by id, then the candidates of the step (R230, R234)", async () => {
        const pending = setup.presenter.init(setup.params());
        expect(setup.presenter.vm.status).toBe("loading");

        await pending;

        expect(setup.getReview.execute).toHaveBeenCalledWith({
            namespace: "cms.article",
            reviewId: "review-1"
        });
        expect(setup.listReviewStepCandidates.execute).toHaveBeenCalledWith({
            namespace: "cms.article",
            reviewId: "review-1",
            stepId: "step-1"
        });
        const { vm } = setup.presenter;
        expect(vm.status).toBe("ready");
        expect(vm.title).toBe("Reassign “Legal sign-off”");
        expect(vm.description).toBe("Choose who reviews this step on “Spring campaign”.");
        expect(vm.hint).toBe("The previous owner (if any) and the new owner are notified.");
        expect(vm.confirmLabel).toBe("Reassign");
        expect(vm.cancelLabel).toBe("Cancel");
        expect(vm.nobodyEligible).toBe(false);
        expect(vm.nobody).toBeNull();
    });

    it("marks the current owner and excluded people disabled in the private picker", async () => {
        await setup.presenter.init(setup.params());

        const picker = setup.presenter.getPickerPresenter();
        expect(picker.vm.options).toEqual([
            {
                label: "Luka Perić",
                value: "user-2",
                disabled: true,
                teams: "",
                note: "Current owner"
            },
            {
                label: "Ivan Horvat",
                value: "user-3",
                disabled: false,
                teams: "",
                note: null
            },
            {
                label: "Petra Novak",
                value: "user-4",
                disabled: true,
                teams: "",
                note: "Unavailable"
            }
        ]);
    });

    it("keeps the confirm disabled until a person is chosen", async () => {
        await setup.presenter.init(setup.params());
        expect(setup.presenter.vm.canSubmit).toBe(false);

        setup.presenter.getPickerPresenter().select("user-3");

        expect(setup.presenter.vm.canSubmit).toBe(true);
    });

    it("shows only the message and Close when nobody is eligible (QBZ-34)", async () => {
        setup.listReviewStepCandidates.execute.mockResolvedValue(
            Result.ok([
                {
                    id: "user-2",
                    displayName: "Luka Perić",
                    teamNames: [],
                    excluded: false,
                    excludedReason: null
                }
            ])
        );

        await setup.presenter.init(setup.params());

        const { vm } = setup.presenter;
        expect(vm.nobodyEligible).toBe(true);
        expect(vm.nobody).toEqual({
            text: "Nobody else is eligible to review this step.",
            detail: "“Spring campaign” · currently Luka Perić."
        });
        expect(vm.hint).toBe("");
        expect(vm.cancelLabel).toBe("Close");
        expect(vm.canSubmit).toBe(false);
    });

    it("reassigns, shows the toast with the new owner's name and calls onDone", async () => {
        await setup.presenter.init(setup.params());
        setup.presenter.getPickerPresenter().select("user-3");

        await setup.presenter.submit();

        expect(setup.reassignReviewStep.execute).toHaveBeenCalledWith({
            namespace: "cms.article",
            reviewId: "review-1",
            stepId: "step-1",
            userId: "user-3"
        });
        expect(setup.toasts.show).toHaveBeenCalledWith({
            kind: "reassigned",
            stepTitle: "Legal sign-off",
            personName: "Ivan Horvat",
            reviewsUrl: "/cms/content-reviews",
            contentNotUpdated: false
        });
        expect(setup.onDone).toHaveBeenCalledTimes(1);
    });

    it("treats TargetSync as a success: the toast with the warning and onDone, no error (R266)", async () => {
        setup.reassignReviewStep.execute.mockResolvedValue(
            Result.fail(
                new DomainError({
                    message: "The review was saved, but updating its content failed.",
                    code: "Workflows/Review/TargetSync",
                    data: { review: {}, cause: "Sync failed." }
                })
            )
        );
        await setup.presenter.init(setup.params());
        setup.presenter.getPickerPresenter().select("user-3");

        await setup.presenter.submit();

        expect(setup.toasts.show).toHaveBeenCalledWith({
            kind: "reassigned",
            stepTitle: "Legal sign-off",
            personName: "Ivan Horvat",
            reviewsUrl: "/cms/content-reviews",
            contentNotUpdated: true
        });
        expect(setup.onDone).toHaveBeenCalledTimes(1);
        expect(setup.presenter.vm.dialogError).toBeNull();
        expect(setup.presenter.vm.conflict).toBeNull();
        expect(setup.presenter.vm.submitting).toBe(false);
    });

    it("collapses to Close on a conflict and names who acted (R220)", async () => {
        setup.reassignReviewStep.execute.mockResolvedValue(
            Result.fail(
                new DomainError({
                    message: "Conflict.",
                    code: "Workflows/Review/StepNotReassignable"
                })
            )
        );
        await setup.presenter.init(setup.params());
        setup.presenter.getPickerPresenter().select("user-3");

        await setup.presenter.submit();

        const { vm } = setup.presenter;
        expect(vm.conflict?.title).toBe("Someone else acted first");
        expect(vm.cancelLabel).toBe("Close");
        expect(vm.canSubmit).toBe(false);
        expect(setup.getReview.execute).toHaveBeenCalledTimes(2);
        expect(setup.toasts.show).not.toHaveBeenCalled();
    });

    it("calls onConflict once after the re-read, on a conflict only (F1)", async () => {
        const onConflict = vi.fn();
        setup.reassignReviewStep.execute.mockResolvedValue(
            Result.fail(
                new DomainError({
                    message: "Conflict.",
                    code: "Workflows/Review/StepNotReassignable"
                })
            )
        );
        await setup.presenter.init({ ...setup.params(), onConflict });
        setup.presenter.getPickerPresenter().select("user-3");

        await setup.presenter.submit();

        expect(onConflict).toHaveBeenCalledTimes(1);
        expect(setup.getReview.execute).toHaveBeenCalledTimes(2);
    });

    it("does not call onConflict on success or on other errors (F1)", async () => {
        const onConflict = vi.fn();
        await setup.presenter.init({ ...setup.params(), onConflict });
        setup.presenter.getPickerPresenter().select("user-3");
        await setup.presenter.submit();

        const other = createSetup();
        other.reassignReviewStep.execute.mockResolvedValue(
            Result.fail(
                new DomainError({ message: "No.", code: "Workflows/Workflow/NotAuthorized" })
            )
        );
        await other.presenter.init({ ...other.params(), onConflict });
        other.presenter.getPickerPresenter().select("user-3");
        await other.presenter.submit();

        expect(onConflict).not.toHaveBeenCalled();
    });

    it("ends the conflict with the list note when listRefreshed (R220)", async () => {
        setup.reassignReviewStep.execute.mockResolvedValue(
            Result.fail(
                new DomainError({
                    message: "Conflict.",
                    code: "Workflows/Review/StepNotReassignable"
                })
            )
        );
        await setup.presenter.init({ ...setup.params(), listRefreshed: true });
        setup.presenter.getPickerPresenter().select("user-3");

        await setup.presenter.submit();

        expect(setup.presenter.vm.conflict?.message).toMatch(/The list has been refreshed\.$/);
    });

    it("maps an initial NotAuthorized or NotFound read to the same messages as submit (F3)", async () => {
        setup.getReview.execute.mockResolvedValue(
            Result.fail(
                new DomainError({ message: "No.", code: "Workflows/Workflow/NotAuthorized" })
            )
        );
        await setup.presenter.init(setup.params());
        expect(setup.presenter.vm.status).toBe("failed");
        expect(setup.presenter.vm.dialogError).toBe(NO_ACCESS_MESSAGE);

        const missing = createSetup();
        missing.getReview.execute.mockResolvedValue(
            Result.fail(new DomainError({ message: "Gone.", code: "Workflows/Review/NotFound" }))
        );
        await missing.presenter.init(missing.params());
        expect(missing.presenter.vm.dialogError).toBe("This review no longer exists.");
    });

    it("shows a Validation message as the field error and a transport error as the dialog error", async () => {
        setup.reassignReviewStep.execute.mockResolvedValueOnce(
            Result.fail(
                new DomainError({
                    message: "Pick someone else.",
                    code: "Workflows/Review/Validation"
                })
            )
        );
        await setup.presenter.init(setup.params());
        setup.presenter.getPickerPresenter().select("user-3");

        await setup.presenter.submit();
        expect(setup.presenter.vm.fieldError).toBe("Pick someone else.");

        setup.reassignReviewStep.execute.mockResolvedValueOnce(
            Result.fail(
                new DomainError({
                    message: "This content is locked by another review.",
                    code: "Workflows/Review/TargetLocked"
                })
            )
        );
        await setup.presenter.submit();
        expect(setup.presenter.vm.dialogError).toBe("This content is locked by another review.");

        setup.reassignReviewStep.execute.mockResolvedValueOnce(
            Result.fail(new DomainError({ message: "Network." }))
        );
        await setup.presenter.submit();
        expect(setup.presenter.vm.dialogError).toBe(
            "The server did not respond, so nothing was changed. Try again."
        );
        expect(setup.presenter.vm.fieldError).toBeNull();
        expect(setup.onDone).not.toHaveBeenCalled();
    });

    it("keeps the picker shown while a Retry is loading", async () => {
        setup.listReviewStepCandidates.execute.mockResolvedValueOnce(
            Result.fail(new DomainError({ message: "Network." }))
        );
        await setup.presenter.init(setup.params());
        expect(setup.presenter.vm.showPicker).toBe(true);

        let release: (value: StepCandidate[]) => void = () => undefined;
        setup.listReviewStepCandidates.execute.mockReturnValue(
            new Promise(resolve => {
                release = candidates => resolve(Result.ok(candidates));
            })
        );
        const pending = setup.presenter.getPickerPresenter().retry();

        expect(setup.presenter.vm.nobodyEligible).toBe(false);
        expect(setup.presenter.vm.showPicker).toBe(true);
        expect(setup.presenter.vm.closeOnly).toBe(false);

        release(CANDIDATES);
        await pending;
        expect(setup.presenter.vm.nobodyEligible).toBe(false);
    });

    it("names the chosen person in the toast even when a later search hides them", async () => {
        await setup.presenter.init(setup.params());
        const picker = setup.presenter.getPickerPresenter();
        picker.select("user-3");
        picker.search("petra");
        expect(picker.vm.options.map(option => option.value)).toEqual(["user-4"]);

        await setup.presenter.submit();

        expect(setup.toasts.show).toHaveBeenCalledWith(
            expect.objectContaining({ kind: "reassigned", personName: "Ivan Horvat" })
        );
    });

    it("fails the load with a dialog error", async () => {
        setup.getReview.execute.mockResolvedValue(
            Result.fail(new DomainError({ message: "Network." }))
        );

        await setup.presenter.init(setup.params());

        expect(setup.presenter.vm.status).toBe("failed");
        expect(setup.presenter.vm.dialogError).toBe(
            "The server did not respond, so nothing was changed. Try again."
        );
        expect(setup.presenter.vm.cancelLabel).toBe("Close");
    });

    it("fails the load when the named step is not in the review (R244, no invented title)", async () => {
        await setup.presenter.init({
            ...setup.params(),
            request: {
                kind: "reassign",
                reviewId: "review-1",
                stepId: "step-unknown",
                context: "editor"
            }
        });

        expect(setup.presenter.vm.status).toBe("failed");
        expect(setup.listReviewStepCandidates.execute).not.toHaveBeenCalled();
        expect(setup.presenter.vm.cancelLabel).toBe("Close");
    });

    it("keeps the dialog open while submitting", async () => {
        let release: () => void = () => undefined;
        setup.reassignReviewStep.execute.mockReturnValue(
            new Promise(resolve => {
                release = () => resolve(Result.ok(createReview()));
            })
        );
        await setup.presenter.init(setup.params());
        setup.presenter.getPickerPresenter().select("user-3");

        const pending = setup.presenter.submit();
        setup.presenter.dismiss();
        expect(setup.onClose).not.toHaveBeenCalled();

        release();
        await pending;
        expect(setup.onDone).toHaveBeenCalledTimes(1);
    });

    it("shows the shared no-access message for NotAuthorized", async () => {
        setup.reassignReviewStep.execute.mockResolvedValue(
            Result.fail(
                new DomainError({ message: "No.", code: "Workflows/Workflow/NotAuthorized" })
            )
        );
        await setup.presenter.init(setup.params());
        setup.presenter.getPickerPresenter().select("user-3");

        await setup.presenter.submit();

        expect(setup.presenter.vm.dialogError).toBe(NO_ACCESS_MESSAGE);
    });

    it("calls onClose on dismiss and resets on dispose", async () => {
        await setup.presenter.init(setup.params());
        setup.presenter.getPickerPresenter().select("user-3");

        setup.presenter.dismiss();
        expect(setup.onClose).toHaveBeenCalledTimes(1);

        setup.presenter.dispose();
        expect(setup.presenter.vm.status).toBe("loading");
        expect(setup.presenter.getPickerPresenter().vm.value).toBeNull();
    });
});
