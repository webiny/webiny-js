// @vitest-environment jsdom
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import React from "react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { act } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { within } from "@testing-library/react";
import { Container } from "@webiny/di";
import { IdentityContext } from "@webiny/app-admin/features/security/IdentityContext/abstractions.js";
import type { Identity } from "@webiny/app-admin/domain/Identity.js";
import { StepState } from "~/admin/review/domain/StepState.js";
import { ReviewActivity as ReviewActivityAbstraction } from "~/admin/review/activity/abstractions.js";
import { ReviewActivity } from "~/admin/review/activity/ReviewActivity.js";
import type { ReviewListPage } from "~/admin/review/domain/ReviewListPage.js";
import type { IReviewRowProvider } from "~/admin/review/presentation/reviewList/abstractions.js";
import { createReviewListItem } from "~/admin/review/testing/createReviewListItem.js";
import { createReviewWidgetSource } from "~/admin/review/testing/createReviewWidgetSource.js";
import { renderWithContainer } from "~/admin/review/testing/renderWithContainer.js";
import { ListReviewsAcrossAppsUseCase } from "~/admin/review/useCases/listReviewsAcrossApps/abstractions.js";
import { ReviewWidgetSource } from "~/admin/review/widgetSource/abstractions.js";
import { ReviewWidgetPresenterFeature } from "../feature.js";
import { ReviewForMeWidget } from "./ReviewForMeWidget.js";
import { ReviewMyRequestsWidget } from "./ReviewMyRequestsWidget.js";

const page = (items: ReturnType<typeof createReviewListItem>[]): ReviewListPage => {
    return { items, meta: { cursor: null, hasMoreItems: false } };
};

const cmsRowProvider: IReviewRowProvider = {
    getBinding: namespace => {
        if (!namespace.startsWith("cms.")) {
            return null;
        }
        return {
            getContentUrl: ref => `/content/${ref.targetId}`,
            getContentTypeLabel: contentTypeId => `Type ${contentTypeId}`,
            renderContentTypeIcon: () => null
        };
    }
};

const wbRowProvider: IReviewRowProvider = {
    getBinding: namespace => {
        if (namespace !== "wb.page") {
            return null;
        }
        return {
            getContentUrl: ref => `/pages/${ref.targetId}`,
            getContentTypeLabel: () => "Page",
            renderContentTypeIcon: () => null
        };
    }
};

type ListResult = ReviewListPage | Error;

// The injected list use case (R355): answers the given results in order, then empty pages.
const createListReviews = (...results: ListResult[]) => {
    const execute = vi.fn<ListReviewsAcrossAppsUseCase.Interface["execute"]>();
    execute.mockResolvedValue(Result.ok(page([])));
    results.forEach(result => {
        if (result instanceof Error) {
            execute.mockResolvedValueOnce(
                Result.fail(new DomainError({ message: result.message }))
            );
            return;
        }
        execute.mockResolvedValueOnce(Result.ok(result));
    });
    return { execute };
};

type ListReviewsFake = ReturnType<typeof createListReviews>;

const mount = (ui: React.ReactElement, listReviews: ListReviewsFake, teamCount = 1) => {
    const container = new Container();
    container.registerInstance(ListReviewsAcrossAppsUseCase, listReviews);
    container.register(ReviewActivity).inSingletonScope();
    container.registerInstance(
        ReviewWidgetSource,
        createReviewWidgetSource(cmsRowProvider, ["cms.article"])
    );
    container.registerInstance(
        ReviewWidgetSource,
        createReviewWidgetSource(wbRowProvider, ["wb.page"])
    );
    const teams = Array.from({ length: teamCount }, (_, index) => {
        return { id: `team-${index}`, slug: `team-${index}`, name: `Team ${index}` };
    });
    const identity = { teams } as unknown as Identity;
    container.registerInstance(IdentityContext, {
        getIdentity: () => identity,
        setIdentity: vi.fn(),
        clear: vi.fn()
    });
    ReviewWidgetPresenterFeature.register(container);
    renderWithContainer(ui, container);
    return { activity: container.resolve(ReviewActivityAbstraction) };
};

const callsOf = (listReviews: ListReviewsFake, mine: boolean): number => {
    return listReviews.execute.mock.calls.filter(call => {
        return (call[0].scope === "myRequests") !== mine;
    }).length;
};

describe("review dashboard widgets", () => {
    it("renders For me to review with its rows, link, step line and no View all (D1)", async () => {
        const item = createReviewListItem({
            id: "r1",
            targetId: "e1",
            title: "Spring launch",
            stepTitle: "Legal check",
            modelId: "article"
        });
        const listReviews = createListReviews(page([item]));

        mount(<ReviewForMeWidget />, listReviews);

        expect(await screen.findByText("For me to review")).toBeTruthy();
        const link = await screen.findByRole("link", { name: "Spring launch" });
        expect(link.getAttribute("href")).toBe("/content/e1");
        expect(screen.getByText("Legal check · Type article (CMS)")).toBeTruthy();
        expect(screen.queryByText("View all")).toBeNull();
        expect(listReviews.execute.mock.calls[0][0]).not.toHaveProperty("app");
    });

    it("lists the rows of both apps in one widget, each with its content type and app (D1)", async () => {
        const cmsItem = createReviewListItem({
            id: "r1",
            targetId: "e1",
            title: "Spring launch",
            stepTitle: "Legal check",
            contentTypeName: "Article"
        });
        const wbItem = createReviewListItem({
            id: "r2",
            namespace: "wb.page",
            targetId: "p1",
            title: "Pricing page",
            stepTitle: "Editorial check",
            modelId: ""
        });
        mount(<ReviewForMeWidget />, createListReviews(page([cmsItem, wbItem])));

        const cmsRow = await screen.findByTestId("review-widget-row-r1");
        const wbRow = await screen.findByTestId("review-widget-row-r2");
        expect(within(cmsRow).getByText("Legal check · Article (CMS)")).toBeTruthy();
        expect(within(wbRow).getByText("Editorial check · Page (Website Builder)")).toBeTruthy();
        expect(within(wbRow).getByRole("link", { name: "Pricing page" }).getAttribute("href")).toBe(
            "/pages/p1"
        );
    });

    it("renders the step dot, the step line with the app and a text-only Failed tag", async () => {
        const item = createReviewListItem({
            id: "r1",
            title: "Spring launch",
            stepTitle: "Legal sign-off",
            stepState: StepState.Failed,
            modelId: "Article"
        });
        mount(<ReviewForMeWidget />, createListReviews(page([item])));

        const row = await screen.findByTestId("review-widget-row-r1");
        expect(within(row).getByText("Legal sign-off · Type Article (CMS)")).toBeTruthy();
        expect(row.querySelector("[style*='background-color']")).not.toBeNull();
        expect(within(row).getByText("Failed")).toBeTruthy();
        // The Failed tag is text only: the row has no icon.
        expect(row.querySelectorAll("svg")).toHaveLength(0);
    });

    it("renders no step dot for a row without a current step", async () => {
        const item = createReviewListItem({ id: "r1", title: "Spring launch" });
        item.review.currentStepId = "gone";
        mount(<ReviewForMeWidget />, createListReviews(page([item])));

        const row = await screen.findByTestId("review-widget-row-r1");
        expect(row.querySelector("[style*='background']")).toBeNull();
    });

    it("gives each widget its header icon", async () => {
        mount(
            <>
                <ReviewForMeWidget />
                <ReviewMyRequestsWidget />
            </>,
            createListReviews(page([]), page([]))
        );

        const forMe = await screen.findByTestId("review-widget-forMe");
        const requests = await screen.findByTestId("review-widget-myRequests");
        expect(within(forMe).getByText("For me to review icon")).toBeTruthy();
        expect(within(requests).getByText("My requests icon")).toBeTruthy();
    });

    it("switches the segment", async () => {
        const listReviews = createListReviews(page([]), page([]));
        mount(<ReviewForMeWidget />, listReviews);
        await screen.findByText("Nothing assigned to you");

        fireEvent.click(screen.getByRole("radio", { name: "Team pool" }));

        expect(await screen.findByText("Your team pools are empty")).toBeTruthy();
        expect(listReviews.execute).toHaveBeenLastCalledWith(
            expect.objectContaining({ scope: "pool", where: { state: "inReview" } })
        );
    });

    it("tells a viewer in no team so on the Team pool segment (QBZ-73)", async () => {
        const listReviews = createListReviews(page([]), page([]));
        mount(<ReviewForMeWidget />, listReviews, 0);
        await screen.findByText("Nothing assigned to you");

        fireEvent.click(screen.getByRole("radio", { name: "Team pool" }));

        expect(await screen.findByText("You’re not in a reviewing team")).toBeTruthy();
        expect(
            screen.getByText("Ask a workflow manager to add you to a team that reviews content.")
        ).toBeTruthy();
    });

    it("renders My requests with its empty state", async () => {
        const listReviews = createListReviews(page([]));
        mount(<ReviewMyRequestsWidget />, listReviews);

        expect(await screen.findByText("My requests")).toBeTruthy();
        expect(await screen.findByText("You haven’t requested any reviews")).toBeTruthy();
        expect(screen.queryByRole("radio")).toBeNull();
        expect(listReviews.execute).toHaveBeenCalledWith(
            expect.objectContaining({ scope: "myRequests", where: { state: "all" } })
        );
    });

    it("names no app in the widget header: the widgets list every app (D1)", async () => {
        mount(<ReviewForMeWidget />, createListReviews(page([])));
        const forMe = await screen.findByTestId("review-widget-forMe");
        expect(within(forMe).getByText("For me to review")).toBeTruthy();
        expect(within(forMe).queryByText("CMS")).toBeNull();
        expect(within(forMe).queryByText("Website Builder")).toBeNull();
    });

    it("shows the loading skeleton before the first response", async () => {
        const execute = vi.fn<ListReviewsAcrossAppsUseCase.Interface["execute"]>();
        const pending = new Promise<Awaited<ListReviewsAcrossAppsUseCase.Return>>(() => undefined);
        execute.mockReturnValue(pending);
        mount(<ReviewMyRequestsWidget />, { execute });

        expect(await screen.findByTestId("review-widget-loading")).toBeTruthy();
        expect(screen.queryByText("You haven’t requested any reviews")).toBeNull();
    });

    it("shows the error state and retries", async () => {
        const item = createReviewListItem({ id: "r1", title: "Back again" });
        const listReviews = createListReviews(new Error("network"), page([item]));
        mount(<ReviewMyRequestsWidget />, listReviews);

        expect(await screen.findByText("Could not load reviews.")).toBeTruthy();

        fireEvent.click(screen.getByRole("button", { name: "Try again" }));

        expect(await screen.findByText("Back again")).toBeTruthy();
        expect(listReviews.execute).toHaveBeenCalledTimes(2);
    });

    it("refreshes both widgets on a signal of any app and switches the segment of one only", async () => {
        const mineItem = createReviewListItem({ id: "a", title: "Mine" });
        const requestedItem = createReviewListItem({ id: "b", title: "Requested" });
        // One injected use case answers both widgets, by the list each asks for.
        const execute = vi.fn<ListReviewsAcrossAppsUseCase.Interface["execute"]>(async params => {
            if (params.scope === "myRequests") {
                return Result.ok(page([requestedItem]));
            }
            return Result.ok(page([mineItem]));
        });
        const listReviews = { execute };
        const { activity } = mount(
            <>
                <ReviewForMeWidget />
                <ReviewMyRequestsWidget />
            </>,
            listReviews
        );
        await screen.findByText("Mine");
        await screen.findByText("Requested");

        act(() => {
            activity.notify({
                namespace: "cms.article",
                source: "remote",
                reviewId: null,
                targetRevisionId: null
            });
        });

        await vi.waitFor(() => expect(callsOf(listReviews, true)).toBe(2));
        await vi.waitFor(() => expect(callsOf(listReviews, false)).toBe(2));

        act(() => {
            activity.notify({
                namespace: "wb.page",
                source: "remote",
                reviewId: null,
                targetRevisionId: null
            });
        });
        await vi.waitFor(() => expect(callsOf(listReviews, true)).toBe(3));
        await vi.waitFor(() => expect(callsOf(listReviews, false)).toBe(3));

        fireEvent.click(screen.getByRole("radio", { name: "Team pool" }));
        await vi.waitFor(() => expect(callsOf(listReviews, true)).toBe(4));
        const requested = within(screen.getByTestId("review-widget-myRequests"));
        expect(requested.getByText("Requested")).toBeTruthy();
        expect(callsOf(listReviews, false)).toBe(3);
    });
});
