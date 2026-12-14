// @vitest-environment jsdom
import { DomainError } from "@webiny/feature/admin";
import React from "react";
import { ReviewStepRunGoneError } from "~/admin/domain/review/errors.js";
import { Result } from "@webiny/feature/admin";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { fireEvent } from "@testing-library/react";
import { within } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { waitFor } from "@testing-library/react";
import { Container } from "@webiny/di";
import { ReviewActivity } from "~/admin/review/activity/abstractions.js";
import { ReviewToasts } from "~/admin/review/toasts/abstractions.js";
import { IdentityContext } from "@webiny/app-admin/features/security/IdentityContext/abstractions.js";
import type { IPermission } from "@webiny/app-admin/domain/Identity.js";
import { StepState } from "~/admin/review/domain/StepState.js";
import { ReviewState } from "~/admin/review/domain/ReviewState.js";
import { ReviewActionDialogPresenterFeature } from "../../actionDialog/feature.js";
import { ReviewDetailsPresenterFeature } from "../feature.js";
import type { ReviewDetailsDrawerProps } from "./ReviewDetailsDrawer.js";
import { ReviewDetailsDrawer } from "./ReviewDetailsDrawer.js";
import { renderWithContainer } from "~/admin/review/testing/renderWithContainer.js";
import { createActor } from "~/admin/review/testing/createActor.js";
import { createFlags } from "~/admin/review/testing/createFlags.js";
import { createReview } from "~/admin/review/testing/reviewFixtures.js";
import { createReviewWithFlags } from "~/admin/review/testing/reviewFixtures.js";
import { createStep } from "~/admin/review/testing/createStep.js";
import { createReviewUseCaseFakes } from "~/admin/review/testing/createReviewUseCaseFakes.js";
import type { ReviewUseCaseFakes } from "~/admin/review/testing/createReviewUseCaseFakes.js";
import { registerReviewUseCaseFakes } from "~/admin/review/testing/registerReviewUseCaseFakes.js";
import { createFakeActivity } from "~/admin/review/testing/fakeReviewActivity.js";
import type { ReviewStepRunInfo } from "~/admin/review/domain/types.js";
import { createStepRunInfo } from "~/admin/review/testing/reviewFixtures.js";
import { createWorkflowsIdentityContext } from "~/admin/review/testing/createWorkflowsIdentityContext.js";
import { at } from "~/admin/review/testing/at.js";
import { TaskPermissionsFeature } from "@webiny/background-tasks/admin/features/permissions/index.js";
import { createRunningAiStep } from "~/admin/review/testing/createAutomatedStep.js";

const createContainer = (fakes: ReviewUseCaseFakes, permissions: IPermission[] = []) => {
    const container = new Container();
    registerReviewUseCaseFakes(container, fakes);
    container.registerInstance(ReviewActivity, createFakeActivity());
    container.registerInstance(IdentityContext, createWorkflowsIdentityContext({ permissions }));
    container.registerInstance(ReviewToasts, { show: vi.fn() });
    ReviewDetailsPresenterFeature.register(container);
    ReviewActionDialogPresenterFeature.register(container);
    TaskPermissionsFeature.register(container);
    return container;
};

const createUseCases = (): ReviewUseCaseFakes => {
    const fakes = createReviewUseCaseFakes();
    const luka = createActor({ id: "user-2", displayName: "Luka Perić" });
    const review = createReview({
        title: "Spring campaign review",
        currentStepId: "s2",
        steps: [
            createStep({
                id: "s1",
                title: "Editorial check",
                state: StepState.Approved,
                owner: luka,
                comment: "Looks fine.",
                reachedOn: new Date().toISOString()
            }),
            createStep({
                id: "s2",
                title: "Legal sign-off",
                state: StepState.Awaiting,
                reachedOn: new Date().toISOString(),
                candidateTeams: [{ id: "t1", name: "Legal" }]
            }),
            createStep({ id: "s3", title: "Brand check", state: StepState.Pending })
        ]
    });
    fakes.getReview.execute.mockResolvedValue(
        Result.ok(createReviewWithFlags(review, createFlags({ canStart: true })))
    );
    return fakes;
};

const renderDrawer = (
    fakes = createUseCases(),
    onClose = vi.fn(),
    permissions: IPermission[] = [],
    extra: Partial<ReviewDetailsDrawerProps> = {}
) => {
    renderWithContainer(
        <ReviewDetailsDrawer
            namespace={"cms.article"}
            reviewId={"review-1"}
            reviewsUrl={null}
            onClose={onClose}
            {...extra}
        />,
        createContainer(fakes, permissions)
    );
    return { fakes, onClose };
};

describe("ReviewDetailsDrawer", () => {
    it("shows the loading text first", () => {
        renderDrawer();

        expect(screen.getByText("Loading review…")).toBeTruthy();
    });

    it("reads the review and runs the nested dialogs on the drawer's namespace (R363)", async () => {
        const fakes = createUseCases();
        renderWithContainer(
            <ReviewDetailsDrawer
                namespace={"wb.page"}
                reviewId={"review-1"}
                reviewsUrl={null}
                onClose={vi.fn()}
            />,
            createContainer(fakes)
        );
        await screen.findByText("Spring campaign review");

        fireEvent.click(screen.getByText("Start", { selector: "button *, button" }));
        await screen.findByText("Start “Legal sign-off”?");
        fireEvent.click(screen.getAllByText("Start", { selector: "button *, button" }).pop()!);

        await waitFor(() => expect(fakes.startReviewStep.execute).toHaveBeenCalledTimes(1));
        expect(fakes.getReview.execute).toHaveBeenCalledWith({
            namespace: "wb.page",
            reviewId: "review-1"
        });
        expect(fakes.startReviewStep.execute).toHaveBeenCalledWith({
            namespace: "wb.page",
            reviewId: "review-1",
            stepId: "s2"
        });
    });

    it("shows the header and the timeline with owner, comment and team pool", async () => {
        renderDrawer();

        expect(await screen.findByText("Spring campaign review")).toBeTruthy();
        expect(screen.getByText("Requested by Maja Kos")).toBeTruthy();
        expect(screen.getByText("Editorial check")).toBeTruthy();
        expect(screen.getByText("Team pool (Legal)")).toBeTruthy();
        fireEvent.click(screen.getByText("Editorial check"));
        expect(screen.getByText("Luka Perić: “Looks fine.”")).toBeTruthy();
        ["Approved", "Awaiting", "Pending"].forEach(label => {
            expect(screen.getAllByText(label).length).toBeGreaterThan(0);
        });
    });

    it("never renders a task id as text", async () => {
        const fakes = createUseCases();
        const loaded = (
            await fakes.getReview.execute({
                namespace: "cms.article",
                reviewId: "review-1"
            })
        ).value;
        const step = loaded.review.steps[0];
        step.type = "ai";
        step.owner = createActor({ type: "ai", displayName: "model" });
        step.startedOn = at(10, 0);
        step.finishedOn = at(10, 5);
        step.taskId = "task-secret-1";
        step.runs = [
            {
                taskId: "task-secret-0",
                startedOn: at(9, 0),
                finishedOn: at(9, 5),
                outcome: "failed",
                reason: "Webhook returned 503"
            }
        ];
        fakes.getReview.execute.mockResolvedValue(Result.ok(loaded));
        renderDrawer(fakes);

        await screen.findByText("Spring campaign review");
        fireEvent.click(screen.getByText("Editorial check"));

        expect(screen.getByText("Webhook returned 503")).toBeTruthy();
        expect(document.body.textContent).not.toContain("task-secret");
    });

    it("shows the full time on hover through the title attribute (QBZ-54)", async () => {
        renderDrawer();
        await screen.findByText("Spring campaign review");

        const requested = screen.getByText(/^Requested (?!by)/);

        expect(requested.getAttribute("title")).toMatch(/\d{4}/);
    });

    it("shows the failed state with Try again that reloads", async () => {
        const fakes = createUseCases();
        fakes.getReview.execute.mockResolvedValueOnce(
            Result.fail(new DomainError({ message: "Network." }))
        );
        renderDrawer(fakes);

        expect(await screen.findByText("Could not load review details")).toBeTruthy();
        expect(screen.getByText("The server did not respond. Try again in a moment.")).toBeTruthy();
        fireEvent.click(screen.getByText("Try again"));

        expect(await screen.findByText("Spring campaign review")).toBeTruthy();
    });

    it("shows the footer actions from the flags and opens the same action dialog", async () => {
        renderDrawer();
        await screen.findByText("Spring campaign review");

        fireEvent.click(screen.getByText("Start", { selector: "button *, button" }));

        expect(await screen.findByText("Start “Legal sign-off”?")).toBeTruthy();
    });

    it("puts Cancel review and Reassign into the More review actions menu of the footer", async () => {
        const fakes = createUseCases();
        const base = (await fakes.getReview.execute({ namespace: "cms.article", reviewId: "r" }))
            .value;
        fakes.getReview.execute.mockResolvedValue(
            Result.ok({
                ...base,
                flags: createFlags({ canStart: true, canCancel: true, canReassign: true })
            })
        );
        renderDrawer(fakes);
        await screen.findByText("Spring campaign review");

        expect(screen.queryByRole("button", { name: "Cancel review" })).toBeNull();
        expect(screen.queryByRole("button", { name: "Reassign" })).toBeNull();
        expect(screen.getByRole("button", { name: "Start" })).toBeTruthy();

        const trigger = screen.getByRole("button", { name: "More review actions" });
        fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false });
        fireEvent.click(trigger);

        const items = await screen.findAllByRole("menuitem");
        expect(items.map(item => item.textContent)).toEqual(["Cancel review", "Reassign"]);
    });

    it("renders no overflow menu when neither Cancel review nor Reassign is available", async () => {
        renderDrawer();
        await screen.findByText("Spring campaign review");

        expect(screen.queryByRole("button", { name: "More review actions" })).toBeNull();
    });

    it("opens the action dialog with the editor wording, even from Content Reviews (AD3)", async () => {
        renderDrawer();
        await screen.findByText("Spring campaign review");

        fireEvent.click(screen.getByText("Start", { selector: "button *, button" }));

        expect(
            await screen.findByText(
                "You become the owner of this step and it leaves the team pool."
            )
        ).toBeTruthy();
    });

    it("calls onClose from the close control", async () => {
        const { onClose } = renderDrawer();
        await screen.findByText("Spring campaign review");

        // The drawer header holds the icon-only close control as its first button.
        fireEvent.click(within(screen.getByRole("dialog")).getAllByRole("button")[0]);

        expect(onClose).toHaveBeenCalled();
    });

    it("refreshes itself and tells the host after a conflict (F1)", async () => {
        const fakes = createUseCases();
        fakes.startReviewStep.execute.mockResolvedValue(
            Result.fail(
                new DomainError({
                    message: "Conflict.",
                    code: "Workflows/Review/StepNotCurrent"
                })
            )
        );
        const onChanged = vi.fn();
        renderWithContainer(
            <ReviewDetailsDrawer
                namespace={"cms.article"}
                reviewId={"review-1"}
                reviewsUrl={null}
                onClose={vi.fn()}
                onChanged={onChanged}
            />,
            createContainer(fakes)
        );
        await screen.findByText("Spring campaign review");
        fireEvent.click(screen.getByText("Start", { selector: "button *, button" }));
        await screen.findByText("Start “Legal sign-off”?");
        const readsBefore = fakes.getReview.execute.mock.calls.length;

        fireEvent.click(screen.getAllByText("Start", { selector: "button *, button" }).pop()!);

        expect(await screen.findByText("Someone else acted first")).toBeTruthy();
        await waitFor(() => expect(onChanged).toHaveBeenCalledTimes(1));
        // One read for the dialog's conflict re-read, one for the drawer's own refresh.
        await waitFor(() =>
            expect(fakes.getReview.execute.mock.calls.length).toBe(readsBefore + 2)
        );
    });
});

const createAiUseCases = (stepOverrides = {}): ReviewUseCaseFakes => {
    const fakes = createReviewUseCaseFakes();
    const review = createReview({
        title: "Spring campaign review",
        currentStepId: "s1",
        steps: [
            createRunningAiStep({
                id: "s1",
                state: StepState.Failed,
                reachedOn: at(9, 0),
                startedOn: at(10, 0),
                finishedOn: at(10, 5),
                comment: "Provider unavailable: request timed out after 60 s",
                taskId: "task-2",
                runs: [
                    {
                        taskId: "task-1",
                        startedOn: at(9, 0),
                        finishedOn: at(9, 5),
                        outcome: "failed",
                        reason: "Webhook returned 503"
                    }
                ],
                issues: [
                    {
                        fieldPath: "body",
                        severity: "error",
                        message: "Tone is too casual.",
                        suggestion: "Use a formal greeting."
                    },
                    {
                        fieldPath: null,
                        severity: "warning",
                        message: "Title is long.",
                        suggestion: null
                    }
                ],
                ...stepOverrides
            })
        ]
    });
    fakes.getReview.execute.mockResolvedValue(
        Result.ok(createReviewWithFlags(review, createFlags()))
    );
    return fakes;
};

describe("ReviewDetailsDrawer, AI and automation steps (R261, R264)", () => {
    it("shows the attempts oldest first with the current attempt last", async () => {
        renderDrawer(createAiUseCases());

        expect(await screen.findByText("Attempts")).toBeTruthy();
        const attempts = document.querySelector("[data-role='attempts']") as HTMLElement;
        const rows = Array.from(attempts.querySelectorAll("[tabindex='0']"));
        expect(rows.map(row => row.textContent)).toEqual([
            "Failed#1 09:00–09:05Webhook returned 503",
            "Failed#2 10:00–10:05Provider unavailable: request timed out after 60 s"
        ]);
    });

    it("shows the failure reason of a failed step in its own box", async () => {
        renderDrawer(createAiUseCases());

        await screen.findByText("Attempts");

        const reason = document.querySelector("[data-role='failed-reason']") as HTMLElement;
        // The alert carries an icon label before its text.
        expect(reason.textContent).toMatch(
            /Failed at .*10:05: Provider unavailable: request timed out after 60 s$/
        );
        expect(screen.queryByText(/AI tone check: “/)).toBeNull();
    });

    it("puts the severity tag first, then the field name, in the issue title", async () => {
        renderDrawer(createAiUseCases());

        await screen.findByText("Issues reported by the AI");

        const titles = Array.from(document.querySelectorAll("[data-role='issue-title']"));
        expect(titles.map(title => title.textContent)).toEqual([
            "Errorbody",
            "WarningWhole content"
        ]);
    });

    it("shows the issues the AI reported with severity, field, message and suggestion", async () => {
        renderDrawer(createAiUseCases());

        expect(await screen.findByText("Issues reported by the AI")).toBeTruthy();
        expect(screen.getByText("Error")).toBeTruthy();
        expect(screen.getByText("body")).toBeTruthy();
        expect(screen.getByText("Tone is too casual.")).toBeTruthy();
        expect(screen.getByText("Suggestion: Use a formal greeting.")).toBeTruthy();
        expect(screen.getByText("Warning")).toBeTruthy();
        expect(screen.getByText("Whole content")).toBeTruthy();
        expect(screen.getByText("Title is long.")).toBeTruthy();
        expect(screen.getByText("—")).toBeTruthy();
    });

    it("shows a running step with the Running tag, its icon and the running attempt", async () => {
        renderDrawer(
            createAiUseCases({
                state: StepState.InReview,
                finishedOn: null,
                comment: null,
                runs: [],
                issues: []
            })
        );

        const tag = (await screen.findAllByText("Running"))[0];

        expect(tag.parentElement?.querySelector("[data-testid='svg-icon']")).not.toBeNull();
        expect(screen.getByText("since 10:00")).toBeTruthy();
        const attempts = document.querySelector("[data-role='attempts']") as HTMLElement;
        expect(within(attempts).getByText("Running")).toBeTruthy();
        expect(screen.queryByText("Issues reported by the AI")).toBeNull();
    });

    it("shows no attempts and no issues for a step a person reviews", async () => {
        renderDrawer();
        await screen.findByText("Spring campaign review");

        expect(screen.queryByText("Attempts")).toBeNull();
        expect(screen.queryByText("Issues reported by the AI")).toBeNull();
    });
});

describe("ReviewDetailsDrawer, background task panel (R257, R258, R264)", () => {
    const TASK_ACCESS: IPermission = { name: "backgroundTasks.*" };
    const OPERATOR: IPermission[] = [{ name: "workflows", editor: true }, TASK_ACCESS];

    // A failed run on top of Task 8's builder defaults.
    const FAILED_RUN: Partial<ReviewStepRunInfo> = {
        status: "failed",
        startedOn: at(9, 0),
        finishedOn: at(9, 5),
        iterations: 3,
        outcome: "failed",
        reason: "Webhook returned 503"
    };

    const getPanel = async (): Promise<HTMLElement> => {
        await waitFor(() =>
            expect(document.querySelector("[data-role='step-run-panel']")).not.toBeNull()
        );
        return document.querySelector("[data-role='step-run-panel']") as HTMLElement;
    };

    it("shows a Background task link per attempt to an operator", async () => {
        renderDrawer(createAiUseCases(), vi.fn(), OPERATOR);

        await screen.findByText("Attempts");

        expect(screen.getAllByText("Background task")).toHaveLength(2);
    });

    it("shows the link to a viewer with only the reassign permission", async () => {
        renderDrawer(createAiUseCases(), vi.fn(), [
            { name: "workflows", reassign: true },
            TASK_ACCESS
        ]);

        await screen.findByText("Attempts");

        expect(screen.getAllByText("Background task")).toHaveLength(2);
    });

    it("hides the link from a viewer who is not an operator", async () => {
        renderDrawer(createAiUseCases());

        await screen.findByText("Attempts");

        expect(screen.queryByText("Background task")).toBeNull();
    });

    it("hides the link from an operator without the background tasks permission", async () => {
        renderDrawer(createAiUseCases(), vi.fn(), [{ name: "workflows", editor: true }]);

        await screen.findByText("Attempts");

        expect(screen.queryByText("Background task")).toBeNull();
        expect(screen.getAllByText("Failed").length).toBeGreaterThan(0);
    });

    it("shows the link with only the background task entity permission", async () => {
        renderDrawer(createAiUseCases(), vi.fn(), [
            { name: "workflows", editor: true },
            { name: "backgroundTasks.task" }
        ]);

        await screen.findByText("Attempts");

        expect(screen.getAllByText("Background task")).toHaveLength(2);
    });

    it("shows no link for an attempt without a task id", async () => {
        renderDrawer(createAiUseCases({ taskId: null }), vi.fn(), OPERATOR);

        await screen.findByText("Attempts");

        expect(screen.getAllByText("Background task")).toHaveLength(1);
    });

    it("opens the panel with the task of the attempt that was clicked", async () => {
        const fakes = createAiUseCases();
        fakes.getStepRun.execute.mockResolvedValue(Result.ok(createStepRunInfo(FAILED_RUN)));
        renderDrawer(fakes, vi.fn(), OPERATOR);
        await screen.findByText("Attempts");

        fireEvent.click(screen.getAllByText("Background task")[0]);

        const panel = await getPanel();
        expect(fakes.getStepRun.execute).toHaveBeenCalledWith({
            namespace: "cms.article",
            reviewId: "review-1",
            stepId: "s1",
            taskId: "task-1"
        });
        await within(panel).findByText("Iterations");
        expect(within(panel).getByText("Status")).toBeTruthy();
        expect(within(panel).getByText("Failed")).toBeTruthy();
        expect(within(panel).getByText("Started")).toBeTruthy();
        expect(within(panel).getByText("Finished")).toBeTruthy();
        expect(within(panel).getByText("3")).toBeTruthy();
        expect(within(panel).getByText("Reason")).toBeTruthy();
        expect(within(panel).getByText("Webhook returned 503")).toBeTruthy();
        expect(document.body.textContent).not.toContain("task-1");
    });

    it("opens the current attempt's task from the last row", async () => {
        const fakes = createAiUseCases();
        fakes.getStepRun.execute.mockResolvedValue(
            Result.ok(createStepRunInfo({ ...FAILED_RUN, taskId: "task-2", status: "done" }))
        );
        renderDrawer(fakes, vi.fn(), OPERATOR);
        await screen.findByText("Attempts");

        fireEvent.click(screen.getAllByText("Background task")[1]);

        await getPanel();
        expect(fakes.getStepRun.execute).toHaveBeenCalledWith({
            namespace: "cms.article",
            reviewId: "review-1",
            stepId: "s1",
            taskId: "task-2"
        });
    });

    it("says the task is no longer available when it is gone", async () => {
        const fakes = createAiUseCases();
        fakes.getStepRun.execute.mockResolvedValue(
            Result.fail(
                new ReviewStepRunGoneError({ reviewId: "review-1", stepId: "s1", taskId: "t" })
            )
        );
        renderDrawer(fakes, vi.fn(), OPERATOR);
        await screen.findByText("Attempts");

        fireEvent.click(screen.getAllByText("Background task")[0]);

        expect(await screen.findByText("This task is no longer available.")).toBeTruthy();
    });

    it("shows the error text when the load fails", async () => {
        const fakes = createAiUseCases();
        fakes.getStepRun.execute.mockResolvedValue(
            Result.fail(new DomainError({ message: "Network." }))
        );
        renderDrawer(fakes, vi.fn(), OPERATOR);
        await screen.findByText("Attempts");

        fireEvent.click(screen.getAllByText("Background task")[0]);

        const panel = await getPanel();
        expect(
            await within(panel).findByText("The server did not respond. Try again in a moment.")
        ).toBeTruthy();
    });

    it("closes the panel with Escape and keeps the drawer open", async () => {
        const fakes = createAiUseCases();
        fakes.getStepRun.execute.mockResolvedValue(Result.ok(createStepRunInfo(FAILED_RUN)));
        renderDrawer(fakes, vi.fn(), OPERATOR);
        await screen.findByText("Attempts");
        fireEvent.click(screen.getAllByText("Background task")[0]);
        await getPanel();

        fireEvent.keyDown(document, { key: "Escape", code: "Escape" });

        await waitFor(() =>
            expect(document.querySelector("[data-role='step-run-panel']")).toBeNull()
        );
        expect(screen.getByText("Attempts")).toBeTruthy();
    });
});

describe("ReviewDetailsDrawer, header, timeline and cancelled state (RD1, RD3, P2C-5, RD5)", () => {
    it("holds the eyebrow and title in the drawer title, with no state tag while in progress", async () => {
        renderDrawer();
        await screen.findByText("Spring campaign review");

        const dialog = screen.getByRole("dialog");
        const eyebrow = within(dialog).getByText("Review details");
        expect(eyebrow.parentElement?.textContent).toContain("Spring campaign review");
        expect(eyebrow.parentElement?.textContent).not.toContain("In progress");
    });

    it("holds Content, Requester and Requested in the description", async () => {
        renderDrawer(createUseCases(), vi.fn(), [], { contentTypeLabel: "Article" });
        await screen.findByText("Spring campaign review");

        const content = screen.getByText("Content:");
        const description = content.parentElement as HTMLElement;
        expect(description.textContent).toContain("Requested by Maja Kos");
        expect(description.textContent).toContain("Requested ");
        expect(content.textContent).toMatch(/^Content: Article · .+ \(#\d+\)$/);
    });

    it("titles the loading drawer Loading review… and the failed one Review details", async () => {
        const fakes = createUseCases();
        fakes.getReview.execute.mockResolvedValueOnce(
            Result.fail(new DomainError({ message: "Network." }))
        );
        renderDrawer(fakes);

        expect(screen.getAllByText("Loading review…").length).toBeGreaterThan(0);
        await screen.findByText("Could not load review details");
        expect(within(screen.getByRole("dialog")).getByText("Review details")).toBeTruthy();
        expect(screen.queryByText("Loading review…")).toBeNull();
    });

    it("makes the content a close button without a content URL", async () => {
        const { onClose } = renderDrawer();
        await screen.findByText("Spring campaign review");

        const link = screen.getByText("Content:").querySelector("button")!;
        fireEvent.click(link);

        expect(onClose).toHaveBeenCalled();
    });

    it("makes the content an anchor with a content URL", async () => {
        renderDrawer(createUseCases(), vi.fn(), [], { contentUrl: "/cms/entries/1" });
        await screen.findByText("Spring campaign review");

        const anchor = screen.getByText("Content:").querySelector("a")!;

        expect(anchor.getAttribute("href")).toBe("/cms/entries/1");
    });

    it("draws a state icon per step", async () => {
        renderDrawer();
        await screen.findByText("Spring campaign review");

        const circles = document.querySelectorAll("[data-role='step-circle']");

        expect(circles).toHaveLength(3);
        expect(circles[0].tagName.toLowerCase()).toBe("svg");
    });

    describe("default expansion", () => {
        const getItem = (stepId: string) => {
            return screen.getByTestId(`review-step-${stepId}`);
        };
        const isOpen = (stepId: string) => {
            return (
                getItem(stepId).querySelector("[aria-expanded]")?.getAttribute("aria-expanded") ===
                "true"
            );
        };

        it("opens the step in review and closes the others", async () => {
            renderDrawer();
            await screen.findByText("Spring campaign review");

            expect(isOpen("s1")).toBe(false);
            expect(isOpen("s2")).toBe(true);
            expect(isOpen("s3")).toBe(false);
        });

        it("shows the content of the open step and hides the content of a closed one", async () => {
            renderDrawer();
            await screen.findByText("Spring campaign review");

            expect(screen.getByText("Team pool (Legal)")).toBeTruthy();
            expect(screen.queryByText("Luka Perić: “Looks fine.”")).toBeNull();
            expect(screen.queryByText("Luka Perić")).toBeNull();
        });

        it("opens a closed step from its header and closes it again", async () => {
            renderDrawer();
            await screen.findByText("Spring campaign review");

            fireEvent.click(screen.getByText("Editorial check"));
            expect(screen.getByText("Luka Perić: “Looks fine.”")).toBeTruthy();
            expect(isOpen("s1")).toBe(true);

            fireEvent.click(screen.getByText("Editorial check"));
            await waitFor(() => expect(screen.queryByText("Luka Perić: “Looks fine.”")).toBeNull());
        });

        it("opens the failed step of a stopped review with its failure and attempts", async () => {
            renderDrawer(createAiUseCases());
            await screen.findByText("Attempts");

            expect(isOpen("s1")).toBe(true);
            expect(
                screen.getByText(/Provider unavailable: request timed out after 60 s$/, {
                    selector: "[data-role='failed-reason'] *"
                })
            ).toBeTruthy();
        });

        it("opens the next step after a refresh moves the review on", async () => {
            const fakes = createUseCases();
            renderDrawer(fakes);
            await screen.findByText("Spring campaign review");
            const moved = (
                await fakes.getReview.execute({
                    namespace: "cms.article",
                    reviewId: "review-1"
                })
            ).value;
            moved.review.steps[1].state = StepState.Approved;
            moved.review.steps[2].state = StepState.InReview;
            moved.review.currentStepId = "s3";
            fakes.getReview.execute.mockResolvedValue(Result.ok(moved));

            fireEvent.click(screen.getByText("Editorial check"));
            fireEvent.click(screen.getByText("Legal sign-off"));
            // A conflict makes the drawer refresh itself.
            fakes.startReviewStep.execute.mockResolvedValue(
                Result.fail(
                    new DomainError({
                        message: "Conflict.",
                        code: "Workflows/Review/StepNotCurrent"
                    })
                )
            );
            fireEvent.click(screen.getByText("Start", { selector: "button *, button" }));
            await screen.findByText("Start “Legal sign-off”?");
            fireEvent.click(screen.getAllByText("Start", { selector: "button *, button" }).pop()!);

            await waitFor(() => expect(isOpen("s3")).toBe(true));
        });
    });

    it("renders the issues before the attempts, with the header inside", async () => {
        renderDrawer(createAiUseCases());
        await screen.findByText("Issues reported by the AI");

        const issues = document.querySelector("[data-role='issues']") as HTMLElement;
        const attempts = document.querySelector("[data-role='attempts']") as HTMLElement;

        expect(
            issues.compareDocumentPosition(attempts) & Node.DOCUMENT_POSITION_FOLLOWING
        ).toBeTruthy();
        expect(within(issues).getByText("Issues reported by the AI")).toBeTruthy();
        expect(within(issues).getByText("Tone is too casual.")).toBeTruthy();
    });

    it("renders Background task as a plain link button without an icon", async () => {
        renderDrawer(createAiUseCases(), vi.fn(), [
            { name: "workflows", editor: true },
            { name: "backgroundTasks.*" }
        ]);
        await screen.findByText("Attempts");

        const button = screen.getAllByText("Background task")[0].closest("button")!;

        expect(button.querySelector("[data-testid='svg-icon']")).toBeNull();
    });

    describe("cancelled review", () => {
        const createCancelledUseCases = () => {
            const fakes = createUseCases();
            fakes.getReview.execute.mockImplementation(async () => {
                const loaded = (
                    await createUseCases().getReview.execute({
                        namespace: "cms.article",
                        reviewId: "review-1"
                    })
                ).value;
                loaded.review.state = ReviewState.Cancelled;
                return Result.ok(loaded);
            });
            return fakes;
        };

        it("shows an info alert with the cancel text, the steps read-only and the meta line", async () => {
            renderDrawer(createCancelledUseCases(), vi.fn(), [], { contentUrl: "/c/1" });

            const alert = await screen.findByText(/^This review was cancelled by .+ on /);
            expect(alert.closest("[data-role='cancelled-alert']")).toBeTruthy();
            expect(screen.queryByText("This review was cancelled")).toBeNull();
            expect(screen.getByText("Editorial check")).toBeTruthy();
            expect(screen.getByText("Content:")).toBeTruthy();
            expect(screen.getByText(/^Requested by/)).toBeTruthy();
        });

        it("gives a step cut short by the cancel the neutral pending icon, not the in-review one", async () => {
            renderDrawer(createCancelledUseCases());
            await screen.findByText(/^This review was cancelled by /);

            const tiles = Array.from(document.querySelectorAll("[data-role='step-circle']")).map(
                circle => circle.getAttribute("data-tile")
            );

            expect(tiles).not.toContain("rate_review");
            expect(tiles).not.toContain("hourglass_empty");
        });

        it("shows no footer actions", async () => {
            renderDrawer(createCancelledUseCases());
            await screen.findByText(/^This review was cancelled by /);

            expect(screen.queryByRole("button", { name: "Start" })).toBeNull();
            expect(screen.queryByRole("button", { name: "More review actions" })).toBeNull();
        });
    });
});
