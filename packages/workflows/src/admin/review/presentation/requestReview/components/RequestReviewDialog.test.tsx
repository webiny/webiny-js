// @vitest-environment jsdom
import { DomainError } from "@webiny/feature/admin";
import React from "react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { within } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/admin";
import { ReviewToasts } from "~/admin/review/toasts/abstractions.js";
import { ReviewerPickerPresenterFeature } from "../../reviewerPicker/feature.js";
import { RequestReviewPresenterFeature } from "../feature.js";
import { RequestReviewDialog } from "./RequestReviewDialog.js";
import { ReviewBar } from "~/admin/review/presentation/targetReview/components/ReviewBar.js";
import { renderWithContainer } from "~/admin/review/testing/renderWithContainer.js";
import { createFakePresenter } from "~/admin/review/testing/fakeTargetReviewPresenter.js";
import { createTargetReviewViewModel } from "~/admin/review/testing/createTargetReviewViewModel.js";
import { TARGET } from "~/admin/review/testing/reviewTarget.js";
import { createWorkflow } from "~/admin/review/testing/createWorkflow.js";
import { createReview } from "~/admin/review/testing/reviewFixtures.js";
import { GetBoundWorkflowUseCase } from "~/admin/review/useCases/getBoundWorkflow/abstractions.js";
import { ListStepCandidatesUseCase } from "~/admin/review/useCases/listStepCandidates/abstractions.js";
import { RequestReviewUseCase } from "~/admin/review/useCases/requestReview/abstractions.js";

// One fake per use case the request presenter injects (R355).
const createUseCaseFakes = () => {
    const workflow = createWorkflow({
        steps: [
            {
                id: "editorial",
                title: "Editorial check",
                color: "#FA5723",
                description: "Reads the copy.",
                type: "review",
                typeTitle: null,
                allowManualPick: true,
                assignedAutomatically: false,
                candidateTeamNames: []
            },
            {
                id: "tone",
                title: "AI tone check",
                color: "#7C3AED",
                description: null,
                type: "ai",
                typeTitle: null,
                allowManualPick: false,
                assignedAutomatically: false,
                candidateTeamNames: []
            }
        ]
    });
    const review = createReview();
    return {
        getBoundWorkflow: {
            execute: vi
                .fn<GetBoundWorkflowUseCase.Interface["execute"]>()
                .mockResolvedValue(Result.ok(workflow))
        },
        listStepCandidates: {
            execute: vi.fn<ListStepCandidatesUseCase.Interface["execute"]>().mockResolvedValue(
                Result.ok([
                    {
                        id: "u1",
                        displayName: "Ivan Horvat",
                        teamNames: [],
                        excluded: false,
                        excludedReason: null
                    }
                ])
            )
        },
        requestReview: {
            execute: vi
                .fn<RequestReviewUseCase.Interface["execute"]>()
                .mockResolvedValue(Result.ok(review))
        }
    };
};

type UseCaseFakes = ReturnType<typeof createUseCaseFakes>;

const createContainer = (
    fakes: UseCaseFakes,
    toasts: ReviewToasts.Interface = { show: vi.fn() }
) => {
    const container = new Container();
    container.registerInstance(GetBoundWorkflowUseCase, fakes.getBoundWorkflow);
    container.registerInstance(ListStepCandidatesUseCase, fakes.listStepCandidates);
    container.registerInstance(RequestReviewUseCase, fakes.requestReview);
    container.registerInstance(ReviewToasts, toasts);
    ReviewerPickerPresenterFeature.register(container);
    RequestReviewPresenterFeature.register(container);
    return container;
};

const renderDialog = (fakes = createUseCaseFakes(), onClose = vi.fn(), onDone = vi.fn()) => {
    renderWithContainer(
        <RequestReviewDialog target={TARGET} reviewsUrl={null} onDone={onDone} onClose={onClose} />,
        createContainer(fakes)
    );
    return { fakes, onClose, onDone };
};

describe("RequestReviewDialog", () => {
    it("shows the steps with their tags once loaded", async () => {
        renderDialog();

        expect(await screen.findByText("Editorial check")).toBeTruthy();
        expect(screen.getByText("AI tone check")).toBeTruthy();
        expect(screen.getByText("Reads the copy.")).toBeTruthy();
        expect(screen.getAllByText("People").length).toBeGreaterThan(0);
        expect(screen.getByText("Team pool")).toBeTruthy();
        expect(screen.getAllByText("AI").length).toBeGreaterThan(0);
    });

    it("explains the team pool on a people step without a manual pick", async () => {
        const fakes = createUseCaseFakes();
        fakes.getBoundWorkflow.execute.mockResolvedValue(
            Result.ok(
                createWorkflow({
                    steps: [
                        {
                            id: "pool",
                            title: "Pool review",
                            color: "#FA5723",
                            description: null,
                            type: "review",
                            typeTitle: null,
                            allowManualPick: false,
                            assignedAutomatically: false,
                            candidateTeamNames: []
                        }
                    ]
                })
            )
        );
        renderDialog(fakes);

        await screen.findByText("Pool review");

        expect(
            screen.getByText("Goes to the team pool. Anyone in the team can take it over.")
        ).toBeTruthy();
    });

    it("renders the AI tag once on an AI step, not as both type and owner", async () => {
        renderDialog();

        await screen.findByText("AI tone check");

        expect(screen.getAllByText("AI")).toHaveLength(1);
    });

    it("keeps the step number in a fixed-width column", async () => {
        renderDialog();

        await screen.findByText("Editorial check");

        const columns = document.querySelectorAll("[data-role='request-step-number']");
        expect(columns.length).toBeGreaterThanOrEqual(2);
        columns.forEach(column =>
            expect(column.querySelector("[data-slot='tag'], span")).not.toBeNull()
        );
    });

    it("shows no step controls while the candidates are loading", async () => {
        const fakes = createUseCaseFakes();
        fakes.listStepCandidates.execute.mockReturnValue(new Promise(() => undefined));
        renderDialog(fakes);

        await vi.waitFor(() => expect(fakes.listStepCandidates.execute).toHaveBeenCalled());

        expect(screen.queryByText("Editorial check")).toBeNull();
        expect(screen.queryByRole("radio", { name: "Choose a person" })).toBeNull();
        expect(
            document.querySelectorAll("[data-role='skeleton'], [class*='skeleton']").length
        ).toBeGreaterThanOrEqual(4);
    });

    it("disables Request review until the steps are ready", async () => {
        renderDialog();

        const loadingButton = screen.getByText("Request review", { selector: "button *, button" });
        expect(loadingButton.closest("button")?.getAttribute("aria-disabled")).toBe("true");

        await screen.findByText("Editorial check");
        const readyButton = screen.getByText("Request review", { selector: "button *, button" });
        expect(readyButton.closest("button")?.getAttribute("aria-disabled")).not.toBe("true");
    });

    it("has no Title field and shows a Cancel button", async () => {
        renderDialog();
        await screen.findByText("Editorial check");

        expect(screen.queryByText("Title")).toBeNull();
        expect(screen.queryByDisplayValue("Spring campaign")).toBeNull();
        expect(screen.getByRole("button", { name: "Cancel" })).toBeTruthy();
    });

    it("lays the steps out under a Steps heading with their type tags", async () => {
        renderDialog();
        await screen.findByText("Editorial check");

        expect(screen.getByRole("heading", { name: "Steps" })).toBeTruthy();
        const list = screen.getByTestId("request-steps");
        expect(within(list).getByText("Editorial check")).toBeTruthy();
        expect(within(list).getByText("Reads the copy.")).toBeTruthy();
        expect(
            within(list).getAllByText("People")[0].parentElement?.querySelector("svg")
        ).toBeTruthy();
    });

    it("shows both radios and the pick hint only under Choose a person", async () => {
        renderDialog();
        await screen.findByText("Editorial check");

        const hint =
            "Picks are checked again when the step is reached. If the person is no longer eligible, a reviewer is assigned automatically.";
        expect(screen.queryByText(hint)).toBeNull();
        const group = screen
            .getByRole("radio", { name: "Automatic" })
            .closest("[role='radiogroup']");
        expect(group?.querySelectorAll("[role='radio']")).toHaveLength(2);
        expect(group?.getAttribute("aria-orientation")).toBe("horizontal");
        expect(screen.queryByText("Reviewer")).toBeNull();

        fireEvent.click(screen.getByRole("radio", { name: "Choose a person" }));
        expect(await screen.findAllByText(hint)).toHaveLength(1);
    });

    it("shows the picker and the hint when Choose a person is selected", async () => {
        renderDialog();
        await screen.findByText("Editorial check");

        fireEvent.click(screen.getByRole("radio", { name: "Choose a person" }));

        expect(
            await screen.findByText(
                "Picks are checked again when the step is reached. If the person is no longer eligible, a reviewer is assigned automatically."
            )
        ).toBeTruthy();
    });

    it("orders the pick block radios, picker, then hint", async () => {
        renderDialog();
        await screen.findByText("Editorial check");

        fireEvent.click(screen.getByRole("radio", { name: "Choose a person" }));
        const picker = await screen.findByPlaceholderText("Search people");
        const radio = screen.getByRole("radio", { name: "Automatic" });
        const hint = screen.getByText(/^Picks are checked again/);

        expect(
            radio.compareDocumentPosition(picker) & Node.DOCUMENT_POSITION_FOLLOWING
        ).toBeTruthy();
        expect(
            picker.compareDocumentPosition(hint) & Node.DOCUMENT_POSITION_FOLLOWING
        ).toBeTruthy();
    });

    it("shows the QBZ-4 note and no picker when nobody else can be picked", async () => {
        const fakes = createUseCaseFakes();
        fakes.listStepCandidates.execute.mockResolvedValue(
            Result.ok([
                {
                    id: "u1",
                    displayName: "Ivan Horvat",
                    teamNames: [],
                    excluded: true,
                    excludedReason: null
                }
            ])
        );
        renderDialog(fakes);

        expect(
            await screen.findByText(
                "Nobody other than you can review this step. Ask a workflow manager to add reviewers."
            )
        ).toBeTruthy();
        expect(screen.queryByText("Reviewer")).toBeNull();
        expect(screen.queryByText(/^Picks are checked again/)).toBeNull();
        const choose = screen.getByRole("radio", { name: "Choose a person" });
        expect(choose.hasAttribute("disabled")).toBe(true);
    });

    it("shows the steps failure with Try again that reloads", async () => {
        const fakes = createUseCaseFakes();
        fakes.getBoundWorkflow.execute.mockResolvedValueOnce(
            Result.fail(new DomainError({ message: "Network." }))
        );
        renderDialog(fakes);

        expect(await screen.findByText("Could not load the steps for this review.")).toBeTruthy();
        fireEvent.click(screen.getByText("Try again"));

        expect(await screen.findByText("Editorial check")).toBeTruthy();
    });

    it("is mounted by the review bar for the request action", async () => {
        const presenter = createFakePresenter(
            createTargetReviewViewModel({
                status: "none",
                reviewKind: "none",
                progress: null,
                reviewId: null,
                openAction: { kind: "request", stepId: null, reviewId: null }
            })
        );
        const fakes = createUseCaseFakes();
        renderWithContainer(
            <ReviewBar presenter={presenter} reviewsUrl={null} />,
            createContainer(fakes)
        );

        expect(await screen.findByText("Editorial check")).toBeTruthy();
        fireEvent.click(screen.getByText("Cancel"));
        expect(presenter.closeAction).toHaveBeenCalledTimes(1);
    });

    it("links the Review requested toast to the review bar's request url", async () => {
        const presenter = createFakePresenter(
            createTargetReviewViewModel({
                status: "none",
                reviewKind: "none",
                progress: null,
                reviewId: null,
                openAction: { kind: "request", stepId: null, reviewId: null }
            })
        );
        const toasts = { show: vi.fn<ReviewToasts.Interface["show"]>() };
        renderWithContainer(
            <ReviewBar
                presenter={presenter}
                reviewsUrl={"/cms/content-reviews"}
                requestReviewsUrl={"/cms/content-reviews?scope=myRequests"}
            />,
            createContainer(createUseCaseFakes(), toasts)
        );

        await screen.findByText("Editorial check");
        fireEvent.click(screen.getByText("Request review", { selector: "button *, button" }));

        await vi.waitFor(() =>
            expect(toasts.show).toHaveBeenCalledWith(
                expect.objectContaining({
                    kind: "requested",
                    reviewsUrl: "/cms/content-reviews?scope=myRequests"
                })
            )
        );
    });
});
