// @vitest-environment jsdom
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { IdentityContext } from "@webiny/app-admin/features/security/IdentityContext/abstractions.js";
import type { IPermission } from "@webiny/app-admin/domain/Identity.js";
import type { ITeam } from "@webiny/app-admin/domain/Identity.js";
import { ReviewActivity as ReviewActivityAbstraction } from "~/admin/review/activity/abstractions.js";
import { ReviewActivity } from "~/admin/review/activity/ReviewActivity.js";
import { StepState } from "~/admin/review/domain/StepState.js";
import { REVIEW_LIST_PAGE_SIZE } from "~/admin/review/domain/constants.js";
import type { ReviewWithFlags } from "~/admin/review/domain/types.js";
import { ListReviewsUseCase } from "~/admin/review/useCases/listReviews/abstractions.js";
import { createActor } from "~/admin/review/testing/createActor.js";
import { createReviewListItem } from "~/admin/review/testing/createReviewListItem.js";
import { createWorkflowsIdentityContext } from "~/admin/review/testing/createWorkflowsIdentityContext.js";
import { ReviewListPresenter } from "./abstractions.js";
import type { IReviewRowBinding } from "./abstractions.js";
import type { IReviewRowProvider } from "./abstractions.js";
import type { ReviewListInitParams } from "./abstractions.js";
import { ReviewListPresenterFeature } from "./feature.js";

type ListResult = Awaited<ListReviewsUseCase.Return>;

interface Deferred<T> {
    promise: Promise<T>;
    resolve(value: T): void;
}

const createDeferred = <T>(): Deferred<T> => {
    let resolve: (value: T) => void = () => undefined;
    const promise = new Promise<T>(res => {
        resolve = res;
    });
    return { promise, resolve };
};

const page = (
    items: ReviewWithFlags[],
    cursor: string | null = null,
    hasMoreItems = false
): ListResult => {
    return Result.ok({ items, meta: { cursor, hasMoreItems } });
};

const cmsBinding: IReviewRowBinding = {
    getContentUrl: ref => `/cms/content-entries/${ref.contentTypeId}?id=${ref.targetRevisionId}`,
    getContentTypeLabel: contentTypeId => `Type ${contentTypeId}`,
    renderContentTypeIcon: () => null
};

const rowProvider: IReviewRowProvider = {
    getBinding: namespace => {
        if (namespace.startsWith("cms.")) {
            return cmsBinding;
        }
        return null;
    }
};

const REASSIGN: IPermission[] = [{ name: "workflows", reassign: true }];

const createIdentityContext = (
    teamCount: number,
    permissions: IPermission[]
): IdentityContext.Interface => {
    const teams: ITeam[] = Array.from({ length: teamCount }, (_, index) => {
        return { id: `team-${index}`, slug: `team-${index}`, name: `Team ${index}` };
    });
    return createWorkflowsIdentityContext({ teams, permissions });
};

// The injected list use case as a fake (R355); the list routes by app (R348).
const setup = (teamCount = 1, permissions: IPermission[] = []) => {
    const container = new Container();
    const listReviews = { execute: vi.fn<ListReviewsUseCase.Interface["execute"]>() };
    container.registerInstance(ListReviewsUseCase, listReviews);
    container.register(ReviewActivity).inSingletonScope();
    container.registerInstance(IdentityContext, createIdentityContext(teamCount, permissions));
    ReviewListPresenterFeature.register(container);
    const activity = container.resolve(ReviewActivityAbstraction);
    const presenter = container.resolve(ReviewListPresenter);
    const params: ReviewListInitParams = {
        app: "cms",
        namespaces: ["cms.article", "cms.press"],
        rowProvider,
        initialScope: null,
        initialState: null,
        showContentType: true,
        fixedContentTypeId: null
    };
    return { container, presenter, activity, listReviews, params };
};

const ascendingPage = (count: number): ReviewWithFlags[] => {
    return Array.from({ length: count }, (_, index) => {
        return createReviewListItem({
            id: `a${index}`,
            lastChangedOn: new Date(Date.UTC(2026, 9, 16, 8, index)).toISOString()
        });
    });
};

describe("ReviewListPresenter", () => {
    it("loads the first page of the default scope and state with its default sort", async () => {
        const { presenter, listReviews, params } = setup();
        listReviews.execute.mockResolvedValue(
            page([createReviewListItem({ id: "r1", title: "First" })])
        );

        await presenter.init(params);

        expect(listReviews.execute).toHaveBeenCalledTimes(1);
        expect(listReviews.execute).toHaveBeenCalledWith({
            app: "cms",
            scope: "assignedToMe",
            where: { state: "inReview" },
            sort: "lastChangedOn_ASC",
            limit: REVIEW_LIST_PAGE_SIZE,
            after: null
        });
        expect(presenter.vm.status).toBe("ready");
        expect(presenter.vm.scope).toBe("assignedToMe");
        expect(presenter.vm.state).toBe("inReview");
        expect(presenter.vm.rows.map(row => row.title)).toEqual(["First"]);
    });

    it("lists the reviews of the app it was opened for (R348)", async () => {
        const { presenter, listReviews, params } = setup();
        listReviews.execute.mockResolvedValue(page([]));

        await presenter.init({ ...params, app: "wb", namespaces: ["wb.page"] });
        await presenter.setScope("pool");

        const apps = listReviews.execute.mock.calls.map(call => call[0].app);
        expect(apps).toEqual(["wb", "wb"]);
    });

    it("renders row labels, owner, requester and the content type from the binding", async () => {
        const { presenter, listReviews, params } = setup();
        listReviews.execute.mockResolvedValue(
            page([
                createReviewListItem({
                    id: "r1",
                    stepTitle: "Legal check",
                    stepState: StepState.InReview,
                    owner: createActor({ id: "u-owner", displayName: "Marko Babić" }),
                    requester: createActor({ id: "u-req", displayName: "Maja Kos" }),
                    modelId: "article",
                    targetRevisionId: "e1#0002"
                })
            ])
        );

        await presenter.init(params);

        const row = presenter.vm.rows[0];
        expect(row.reviewStateLabel).toBe("In progress");
        expect(row.stepTitle).toBe("Legal check");
        expect(row.stepStateLabel).toBe("In review");
        expect(row.stepStateVariant).toBe("accent-light");
        expect(row.ownerLabel).toBe("Marko Babić");
        expect(row.requesterName).toBe("Maja Kos");
        expect(row.contentTypeLabel).toBe("Type article");
        expect(row.contentTypeApp).toBe("CMS");
        expect(row.stepColor).toBe("#FA5723");
        expect(row.contentUrl).toBe("/cms/content-entries/article?id=e1#0002");
        expect(row.highlighted).toBe(false);
    });

    it("gives an unbound namespace no link, no content type and no actions (R206)", async () => {
        const { presenter, listReviews, params } = setup();
        listReviews.execute.mockResolvedValue(
            page([
                createReviewListItem({
                    id: "bound",
                    namespace: "cms.article",
                    flags: { canStart: true }
                }),
                createReviewListItem({
                    id: "unbound",
                    namespace: "other.app",
                    flags: { canStart: true, canCancel: true }
                })
            ])
        );

        await presenter.init(params);

        const [bound, unbound] = presenter.vm.rows;
        expect(bound.contentUrl).not.toBeNull();
        expect(bound.actions.map(action => action.kind)).toEqual(["start"]);
        expect(unbound.contentUrl).toBeNull();
        expect(unbound.contentTypeLabel).toBeNull();
        expect(unbound.actions).toEqual([]);
    });

    it("keeps search, content type and state on a scope switch and resets the sort (B2 design 1, B11)", async () => {
        const { presenter, listReviews, params } = setup();
        listReviews.execute.mockResolvedValue(page([]));
        await presenter.init(params);

        await presenter.setSearch("  budget  ");
        await presenter.setContentType("article");
        await presenter.setState("approved");
        expect(listReviews.execute).toHaveBeenLastCalledWith({
            app: "cms",
            scope: "assignedToMe",
            where: { titleContains: "budget", modelId: "article", state: "approved" },
            sort: "lastChangedOn_DESC",
            limit: REVIEW_LIST_PAGE_SIZE,
            after: null
        });
        expect(presenter.vm.isFiltered).toBe(true);

        await presenter.setScope("myRequests");
        expect(listReviews.execute).toHaveBeenLastCalledWith({
            app: "cms",
            scope: "myRequests",
            where: { titleContains: "budget", modelId: "article", state: "approved" },
            sort: "lastChangedOn_DESC",
            limit: REVIEW_LIST_PAGE_SIZE,
            after: null
        });
        expect(presenter.vm.search).toBe("  budget  ");
        expect(presenter.vm.contentTypeId).toBe("article");
        expect(presenter.vm.state).toBe("approved");

        // Team pool × Approved is empty by definition: the state falls back to In review, and the
        // sort to the pool's oldest first.
        await presenter.setScope("pool");
        expect(presenter.vm.state).toBe("inReview");
        expect(listReviews.execute).toHaveBeenLastCalledWith(
            expect.objectContaining({
                scope: "pool",
                where: { titleContains: "budget", modelId: "article", state: "inReview" },
                sort: "lastChangedOn_ASC"
            })
        );
        expect(presenter.vm.search).toBe("  budget  ");
        expect(presenter.vm.contentTypeId).toBe("article");
    });

    it("reloads the first page and keeps scope, state, search, content type and sort (B13)", async () => {
        const { presenter, listReviews, params } = setup();
        listReviews.execute.mockResolvedValue(page([]));
        await presenter.init({ ...params, initialScope: "myRequests" });
        await presenter.setSearch("budget");
        await presenter.setContentType("article");
        await presenter.setState("approved");
        await presenter.toggleSort("title");
        listReviews.execute.mockClear();
        listReviews.execute.mockResolvedValue(page([createReviewListItem({ id: "r1" })]));

        await presenter.reload();

        expect(listReviews.execute).toHaveBeenCalledTimes(1);
        expect(listReviews.execute).toHaveBeenLastCalledWith({
            app: "cms",
            scope: "myRequests",
            where: { titleContains: "budget", modelId: "article", state: "approved" },
            sort: "title_ASC",
            limit: REVIEW_LIST_PAGE_SIZE,
            after: null
        });
        expect(presenter.vm.rows.map(row => row.reviewId)).toEqual(["r1"]);
        expect(presenter.vm.scope).toBe("myRequests");
        expect(presenter.vm.state).toBe("approved");
        expect(presenter.vm.search).toBe("budget");
        expect(presenter.vm.contentTypeId).toBe("article");
        expect(presenter.vm.sort).toBe("title_ASC");
    });

    it("sets the state, refuses a state empty by definition and disables those options", async () => {
        const { presenter, listReviews, params } = setup();
        listReviews.execute.mockResolvedValue(page([]));
        await presenter.init({ ...params, initialScope: "pool" });

        expect(
            presenter.vm.states.filter(state => state.disabled).map(state => state.value)
        ).toEqual(["failed", "approved", "rejected", "overridden"]);
        await presenter.setState("failed");
        expect(listReviews.execute).toHaveBeenCalledTimes(1);
        expect(presenter.vm.state).toBe("inReview");

        await presenter.setState("all");
        expect(presenter.vm.state).toBe("all");
        expect(listReviews.execute).toHaveBeenLastCalledWith(
            expect.objectContaining({ scope: "pool", where: { state: "all" } })
        );

        await presenter.setScope("myRequests");
        expect(presenter.vm.states.every(state => !state.disabled)).toBe(true);
    });

    it("starts at the route's scope and state, falling back for an empty-by-definition pair", async () => {
        const { presenter, listReviews, params } = setup();
        listReviews.execute.mockResolvedValue(page([]));

        await presenter.init({ ...params, initialScope: "myRequests", initialState: "rejected" });
        expect(listReviews.execute).toHaveBeenLastCalledWith(
            expect.objectContaining({
                scope: "myRequests",
                where: { state: "rejected" },
                sort: "lastChangedOn_DESC"
            })
        );

        await presenter.init({ ...params, initialScope: "myRequests" });
        expect(presenter.vm.state).toBe("all");

        await presenter.init({ ...params, initialScope: "assignedToMe", initialState: "failed" });
        expect(presenter.vm.state).toBe("inReview");
    });

    it("does not refetch for an unchanged search and clears every filter", async () => {
        const { presenter, listReviews, params } = setup();
        listReviews.execute.mockResolvedValue(page([]));
        await presenter.init(params);

        await presenter.setSearch("");
        expect(listReviews.execute).toHaveBeenCalledTimes(1);

        await presenter.setSearch("a");
        await presenter.setContentType("press");
        await presenter.setState("all");
        await presenter.clearFilters();

        expect(listReviews.execute).toHaveBeenLastCalledWith({
            app: "cms",
            scope: "assignedToMe",
            where: { state: "inReview" },
            sort: "lastChangedOn_ASC",
            limit: REVIEW_LIST_PAGE_SIZE,
            after: null
        });
        expect(presenter.vm.isFiltered).toBe(false);
    });

    it("applies a route change once, keeping the search and the content model filter (B11)", async () => {
        const { presenter, listReviews, params } = setup();
        listReviews.execute.mockResolvedValue(page([]));
        await presenter.init(params);
        await presenter.setSearch("budget");
        await presenter.setContentType("article");
        listReviews.execute.mockClear();

        await presenter.applyRoute({ scope: "myRequests", state: "approved" });

        expect(listReviews.execute).toHaveBeenCalledTimes(1);
        expect(listReviews.execute).toHaveBeenLastCalledWith({
            app: "cms",
            scope: "myRequests",
            where: { titleContains: "budget", modelId: "article", state: "approved" },
            sort: "lastChangedOn_DESC",
            limit: REVIEW_LIST_PAGE_SIZE,
            after: null
        });
        expect(presenter.vm.search).toBe("budget");
        expect(presenter.vm.contentTypeId).toBe("article");
    });

    it("ignores a route change to the scope and state already shown, after its fallbacks", async () => {
        const { presenter, listReviews, params } = setup();
        listReviews.execute.mockResolvedValue(page([]));
        await presenter.init({ ...params, initialScope: "pool" });
        await presenter.setSearch("budget");
        listReviews.execute.mockClear();

        await presenter.applyRoute({ scope: "pool", state: "inReview" });
        // Team pool × Approved falls back to In review: the list already shows it.
        await presenter.applyRoute({ scope: "pool", state: "approved" });

        expect(listReviews.execute).not.toHaveBeenCalled();
        expect(presenter.vm.search).toBe("budget");
        expect(presenter.vm.state).toBe("inReview");
    });

    it("applies no route change before init", async () => {
        const { presenter, listReviews } = setup();

        await presenter.applyRoute({ scope: "pool", state: null });

        expect(listReviews.execute).not.toHaveBeenCalled();
    });

    it("is not filtered at a scope's own state without a search or content model", async () => {
        const { presenter, listReviews, params } = setup();
        listReviews.execute.mockResolvedValue(page([]));
        await presenter.init(params);
        expect(presenter.vm.isFiltered).toBe(false);

        // All, kept from Requested by me, is not a filter on Assigned to me either.
        await presenter.setState("all");
        expect(presenter.vm.isFiltered).toBe(false);
        expect(presenter.vm.empty?.title).toBe("Nothing assigned to you");

        await presenter.setState("rejected");
        expect(presenter.vm.isFiltered).toBe(true);

        await presenter.setState("inReview");
        await presenter.setContentType("article");
        expect(presenter.vm.isFiltered).toBe(true);
    });

    it("narrows every request to a fixed content model that is no filter and survives Clear filters", async () => {
        const { presenter, listReviews, params } = setup();
        listReviews.execute.mockResolvedValue(page([]));
        await presenter.init({
            ...params,
            initialScope: "all",
            initialState: "all",
            showContentType: false,
            fixedContentTypeId: "article"
        });

        expect(listReviews.execute).toHaveBeenLastCalledWith(
            expect.objectContaining({ scope: "all", where: { modelId: "article", state: "all" } })
        );
        expect(presenter.vm.contentTypeId).toBeNull();
        expect(presenter.vm.isFiltered).toBe(false);

        await presenter.setScope("myRequests");
        await presenter.setSearch("budget");
        expect(listReviews.execute).toHaveBeenLastCalledWith(
            expect.objectContaining({
                scope: "myRequests",
                where: { titleContains: "budget", modelId: "article", state: "all" }
            })
        );

        await presenter.clearFilters();
        expect(listReviews.execute).toHaveBeenLastCalledWith(
            expect.objectContaining({
                scope: "myRequests",
                where: { modelId: "article", state: "all" }
            })
        );
        expect(presenter.vm.isFiltered).toBe(false);

        // A new list without it is not narrowed.
        await presenter.init(params);
        expect(listReviews.execute).toHaveBeenLastCalledWith(
            expect.objectContaining({ where: { state: "inReview" } })
        );
    });

    it("toggles the sort direction and reloads in that order", async () => {
        const { presenter, listReviews, params } = setup();
        listReviews.execute.mockResolvedValue(page([]));
        await presenter.init(params);

        await presenter.toggleSort("lastChangedOn");
        expect(presenter.vm.sort).toBe("lastChangedOn_DESC");
        expect(listReviews.execute).toHaveBeenLastCalledWith(
            expect.objectContaining({ sort: "lastChangedOn_DESC", after: null })
        );

        await presenter.toggleSort("lastChangedOn");
        expect(presenter.vm.sort).toBe("lastChangedOn_ASC");
    });

    it("sorts by title, one sort at a time (B2 design 2)", async () => {
        const { presenter, listReviews, params } = setup();
        listReviews.execute.mockResolvedValue(page([]));
        await presenter.init(params);

        await presenter.toggleSort("title");
        expect(presenter.vm.sort).toBe("title_ASC");
        expect(listReviews.execute).toHaveBeenLastCalledWith(
            expect.objectContaining({ sort: "title_ASC", after: null })
        );

        await presenter.toggleSort("title");
        expect(presenter.vm.sort).toBe("title_DESC");

        await presenter.toggleSort("lastChangedOn");
        expect(presenter.vm.sort).toBe("lastChangedOn_ASC");
    });

    it("loads more by cursor, skips known rows and stops when the server has no more", async () => {
        const { presenter, listReviews, params } = setup();
        listReviews.execute.mockResolvedValueOnce(
            page(
                [createReviewListItem({ id: "r1" }), createReviewListItem({ id: "r2" })],
                "c1",
                true
            )
        );
        listReviews.execute.mockResolvedValueOnce(
            page(
                [createReviewListItem({ id: "r2" }), createReviewListItem({ id: "r3" })],
                null,
                false
            )
        );
        await presenter.init(params);
        expect(presenter.vm.hasMore).toBe(true);

        await presenter.loadMore();

        expect(listReviews.execute).toHaveBeenLastCalledWith({
            app: "cms",
            scope: "assignedToMe",
            where: { state: "inReview" },
            sort: "lastChangedOn_ASC",
            limit: REVIEW_LIST_PAGE_SIZE,
            after: "c1"
        });
        expect(presenter.vm.rows.map(row => row.reviewId)).toEqual(["r1", "r2", "r3"]);
        expect(presenter.vm.hasMore).toBe(false);
        expect(presenter.vm.loadingMore).toBe(false);

        await presenter.loadMore();
        expect(listReviews.execute).toHaveBeenCalledTimes(2);
    });

    it("keeps hasMore for a short or empty page the server says is not the end (R229)", async () => {
        const { presenter, listReviews, params } = setup();
        listReviews.execute.mockResolvedValueOnce(
            page([createReviewListItem({ id: "r1" })], "c1", true)
        );
        listReviews.execute.mockResolvedValueOnce(page([], "c2", true));
        await presenter.init(params);
        expect(presenter.vm.hasMore).toBe(true);

        await presenter.loadMore();

        expect(presenter.vm.rows).toHaveLength(1);
        expect(presenter.vm.hasMore).toBe(true);
        expect(presenter.vm.empty).toBeNull();
    });

    it("keeps the rows and shows the message when loading more fails", async () => {
        const { presenter, listReviews, params } = setup();
        listReviews.execute.mockResolvedValueOnce(
            page([createReviewListItem({ id: "r1" })], "c1", true)
        );
        listReviews.execute.mockResolvedValueOnce(
            Result.fail(new DomainError({ message: "network" }))
        );
        await presenter.init(params);

        await presenter.loadMore();

        expect(presenter.vm.status).toBe("ready");
        expect(presenter.vm.rows).toHaveLength(1);
        expect(presenter.vm.loadingMore).toBe(false);
        expect(presenter.vm.error).toBe("The server did not respond. Try again in a moment.");
    });

    it("fails with a message and retries through refresh", async () => {
        const { presenter, listReviews, params } = setup();
        listReviews.execute.mockResolvedValueOnce(
            Result.fail(new DomainError({ message: "network" }))
        );
        listReviews.execute.mockResolvedValueOnce(page([createReviewListItem({ id: "r1" })]));

        await presenter.init(params);
        expect(presenter.vm.status).toBe("failed");
        expect(presenter.vm.error).toBe("The server did not respond. Try again in a moment.");

        await presenter.refresh();
        expect(presenter.vm.status).toBe("ready");
        expect(presenter.vm.error).toBeNull();
        expect(presenter.vm.rows).toHaveLength(1);
    });

    it("shows the scope empty state, the filtered empty state and none when rows exist", async () => {
        const { presenter, listReviews, params } = setup();
        listReviews.execute.mockResolvedValue(page([]));
        await presenter.init(params);
        expect(presenter.vm.empty).toEqual({
            title: "Nothing assigned to you",
            description: "Steps you own and are reviewing appear here."
        });

        await presenter.setSearch("nothing like this");
        expect(presenter.vm.empty).toEqual({
            title: "No reviews match these filters",
            description: "Try another title, content model or state, or clear the filters."
        });

        listReviews.execute.mockResolvedValue(page([createReviewListItem({ id: "r1" })]));
        await presenter.clearFilters();
        expect(presenter.vm.empty).toBeNull();
    });

    it("tells a viewer in no team so on Team pool and Team in review only (QBZ-73)", async () => {
        const { presenter, listReviews, params } = setup(0);
        listReviews.execute.mockResolvedValue(page([]));
        await presenter.init(params);
        expect(presenter.vm.empty?.title).toBe("Nothing assigned to you");

        await presenter.setScope("pool");
        expect(presenter.vm.empty).toEqual({
            title: "You’re not in a reviewing team",
            description: "Ask a workflow manager to add you to a team that reviews CMS content."
        });

        await presenter.setScope("teamInReview");
        expect(presenter.vm.empty?.title).toBe("You’re not in a reviewing team");

        await presenter.setScope("myRequests");
        expect(presenter.vm.empty?.title).toBe("You haven’t requested any reviews");

        await presenter.setScope("pool");
        await presenter.setSearch("x");
        expect(presenter.vm.empty?.title).toBe("No reviews match these filters");
    });

    it("keeps the normal empty state for a member of a team", async () => {
        const { presenter, listReviews, params } = setup(2);
        listReviews.execute.mockResolvedValue(page([]));
        await presenter.init(params);

        await presenter.setScope("pool");

        expect(presenter.vm.empty?.title).toBe("Your team pools are empty");
    });

    it("ignores a signal for another namespace and refetches once per signal (R210)", async () => {
        const { presenter, activity, listReviews, params } = setup();
        listReviews.execute.mockResolvedValue(page([createReviewListItem({ id: "r1" })]));
        await presenter.init(params);

        activity.notify({
            namespace: "wb.page",
            source: "remote",
            reviewId: null,
            targetRevisionId: null
        });
        await Promise.resolve();
        expect(listReviews.execute).toHaveBeenCalledTimes(1);

        activity.notify({
            namespace: "cms.press",
            source: "remote",
            reviewId: null,
            targetRevisionId: null
        });
        await vi.waitFor(() => expect(listReviews.execute).toHaveBeenCalledTimes(2));

        activity.notify({
            namespace: "cms.article",
            source: "own",
            reviewId: null,
            targetRevisionId: null
        });
        await vi.waitFor(() => expect(listReviews.execute).toHaveBeenCalledTimes(3));
    });

    it("collapses signals that arrive during a refetch into one follow-up and never runs two at once", async () => {
        const { presenter, activity, listReviews, params } = setup();
        listReviews.execute.mockResolvedValueOnce(page([createReviewListItem({ id: "r1" })]));
        await presenter.init(params);

        const first = createDeferred<ListResult>();
        listReviews.execute.mockReturnValueOnce(first.promise);
        listReviews.execute.mockResolvedValueOnce(page([createReviewListItem({ id: "r1" })]));

        activity.notify({
            namespace: "cms.article",
            source: "remote",
            reviewId: null,
            targetRevisionId: null
        });
        activity.notify({
            namespace: "cms.article",
            source: "remote",
            reviewId: null,
            targetRevisionId: null
        });
        activity.notify({
            namespace: "cms.article",
            source: "own",
            reviewId: null,
            targetRevisionId: null
        });
        expect(listReviews.execute).toHaveBeenCalledTimes(2);

        first.resolve(page([createReviewListItem({ id: "r1" })]));
        await vi.waitFor(() => expect(listReviews.execute).toHaveBeenCalledTimes(3));
        await Promise.resolve();
        expect(listReviews.execute).toHaveBeenCalledTimes(3);
    });

    it("queues a signal that arrives while loading and refetches once after the load (R210)", async () => {
        const { presenter, activity, listReviews, params } = setup();
        const first = createDeferred<ListResult>();
        listReviews.execute.mockReturnValueOnce(first.promise);
        listReviews.execute.mockResolvedValueOnce(page([createReviewListItem({ id: "r1" })]));

        const loading = presenter.init(params);
        activity.notify({
            namespace: "cms.article",
            source: "remote",
            reviewId: null,
            targetRevisionId: null
        });
        activity.notify({
            namespace: "cms.article",
            source: "remote",
            reviewId: null,
            targetRevisionId: null
        });
        expect(listReviews.execute).toHaveBeenCalledTimes(1);

        first.resolve(page([createReviewListItem({ id: "r1" })]));
        await loading;

        await vi.waitFor(() => expect(listReviews.execute).toHaveBeenCalledTimes(2));
        await Promise.resolve();
        expect(listReviews.execute).toHaveBeenCalledTimes(2);
        expect(presenter.vm.status).toBe("ready");
    });

    it("does not refetch after a load when no signal arrived during it", async () => {
        const { presenter, listReviews, params } = setup();
        listReviews.execute.mockResolvedValue(page([createReviewListItem({ id: "r1" })]));

        await presenter.init(params);
        await Promise.resolve();

        expect(listReviews.execute).toHaveBeenCalledTimes(1);
    });

    it("keeps the rows and the ready status when showing new reviews fails", async () => {
        const { presenter, activity, listReviews, params } = setup();
        listReviews.execute.mockResolvedValueOnce(page([createReviewListItem({ id: "old" })]));
        await presenter.init(params);
        listReviews.execute.mockResolvedValueOnce(
            page([createReviewListItem({ id: "old" }), createReviewListItem({ id: "fresh" })])
        );
        activity.notify({
            namespace: "cms.article",
            source: "remote",
            reviewId: null,
            targetRevisionId: null
        });
        await vi.waitFor(() => expect(presenter.vm.notice).not.toBeNull());
        listReviews.execute.mockResolvedValueOnce(
            Result.fail(new DomainError({ message: "network" }))
        );

        await presenter.showNewReviews();

        expect(presenter.vm.status).toBe("ready");
        expect(presenter.vm.rows.map(row => row.reviewId)).toEqual(["old"]);
        expect(presenter.vm.error).not.toBeNull();
    });

    it("never polls", async () => {
        vi.useFakeTimers();
        try {
            const { presenter, listReviews, params } = setup();
            listReviews.execute.mockResolvedValue(page([createReviewListItem({ id: "r1" })]));
            await presenter.init(params);

            await vi.advanceTimersByTimeAsync(10 * 60 * 1000);

            expect(listReviews.execute).toHaveBeenCalledTimes(1);
        } finally {
            vi.useRealTimers();
        }
    });

    it("refetches the whole loaded window, at least one page and at most the server maximum", async () => {
        const { presenter, activity, listReviews, params } = setup();
        listReviews.execute.mockResolvedValue(page(ascendingPage(25), "c1", true));
        await presenter.init(params);

        activity.notify({
            namespace: "cms.article",
            source: "remote",
            reviewId: null,
            targetRevisionId: null
        });
        await vi.waitFor(() => expect(listReviews.execute).toHaveBeenCalledTimes(2));

        expect(listReviews.execute).toHaveBeenLastCalledWith(
            expect.objectContaining({ limit: 25, after: null })
        );
    });

    it("updates rows in place, highlights them, drops vanished rows and holds new rows back", async () => {
        const { presenter, activity, listReviews, params } = setup();
        listReviews.execute.mockResolvedValueOnce(
            page([
                createReviewListItem({ id: "keep", stepState: StepState.Awaiting }),
                createReviewListItem({ id: "same" }),
                createReviewListItem({ id: "gone", stepState: StepState.Awaiting })
            ])
        );
        await presenter.init(params);

        listReviews.execute.mockResolvedValueOnce(
            page([
                createReviewListItem({
                    id: "keep",
                    stepState: StepState.InReview,
                    owner: createActor({ id: "u-owner", displayName: "Marko Babić" })
                }),
                createReviewListItem({ id: "same" }),
                createReviewListItem({ id: "fresh", title: "Brand new" })
            ])
        );
        activity.notify({
            namespace: "cms.article",
            source: "remote",
            reviewId: null,
            targetRevisionId: null
        });
        await vi.waitFor(() => expect(presenter.vm.notice).not.toBeNull());

        const rows = presenter.vm.rows;
        expect(rows.map(row => row.reviewId)).toEqual(["keep", "same"]);
        expect(rows[0].stepStateLabel).toBe("In review");
        expect(rows[0].ownerLabel).toBe("Marko Babić");
        expect(rows[0].highlighted).toBe(true);
        expect(rows[1].highlighted).toBe(false);
        expect(presenter.vm.notice).toBe("New reviews are available.");
    });

    it("keeps a row the refetch window pushed out when the server has more (new row on a full page)", async () => {
        const { presenter, activity, listReviews, params } = setup();
        const loaded = ascendingPage(20);
        listReviews.execute.mockResolvedValueOnce(page(loaded, "c1", true));
        await presenter.init(params);

        const brandNew = createReviewListItem({
            id: "newest",
            lastChangedOn: new Date(Date.UTC(2026, 9, 16, 7, 0)).toISOString()
        });
        listReviews.execute.mockResolvedValueOnce(
            page([brandNew, ...loaded.slice(0, 19)], "c1", true)
        );
        activity.notify({
            namespace: "cms.article",
            source: "remote",
            reviewId: null,
            targetRevisionId: null
        });
        await vi.waitFor(() => expect(presenter.vm.notice).not.toBeNull());

        const rows = presenter.vm.rows;
        expect(rows).toHaveLength(20);
        expect(rows[19].reviewId).toBe("a19");
    });

    it("keeps the loaded cursor when the refetch window did not reach every loaded row (R4)", async () => {
        const { presenter, activity, listReviews, params } = setup();
        const loaded = ascendingPage(120);
        listReviews.execute.mockResolvedValueOnce(page(loaded.slice(0, 20), "c1", true));
        await presenter.init(params);
        for (let index = 1; index < 6; index++) {
            const start = index * 20;
            listReviews.execute.mockResolvedValueOnce(
                page(loaded.slice(start, start + 20), `c${index + 1}`, true)
            );
            await presenter.loadMore();
        }
        expect(presenter.vm.rows).toHaveLength(120);

        listReviews.execute.mockResolvedValueOnce(page(loaded.slice(0, 100), "w100", true));
        activity.notify({
            namespace: "cms.article",
            source: "remote",
            reviewId: null,
            targetRevisionId: null
        });
        await vi.waitFor(() => expect(listReviews.execute).toHaveBeenCalledTimes(7));
        expect(listReviews.execute).toHaveBeenLastCalledWith(
            expect.objectContaining({ limit: 100, after: null })
        );
        await vi.waitFor(() => expect(presenter.vm.rows).toHaveLength(120));

        listReviews.execute.mockResolvedValueOnce(page([], null, false));
        await presenter.loadMore();

        expect(listReviews.execute).toHaveBeenLastCalledWith(
            expect.objectContaining({ limit: REVIEW_LIST_PAGE_SIZE, after: "c6" })
        );
    });

    it("takes the refetch cursor when the window covered every loaded row (R4)", async () => {
        const { presenter, activity, listReviews, params } = setup();
        const loaded = ascendingPage(20);
        listReviews.execute.mockResolvedValueOnce(page(loaded, "c1", true));
        await presenter.init(params);

        listReviews.execute.mockResolvedValueOnce(page(loaded, "w20", true));
        activity.notify({
            namespace: "cms.article",
            source: "remote",
            reviewId: null,
            targetRevisionId: null
        });
        await vi.waitFor(() => expect(listReviews.execute).toHaveBeenCalledTimes(2));
        await Promise.resolve();

        listReviews.execute.mockResolvedValueOnce(page([], null, false));
        await presenter.loadMore();

        expect(listReviews.execute).toHaveBeenLastCalledWith(
            expect.objectContaining({ after: "w20" })
        );
    });

    it("still drops a row that vanished inside the refetch window when the server has more", async () => {
        const { presenter, activity, listReviews, params } = setup();
        const loaded = ascendingPage(20);
        listReviews.execute.mockResolvedValueOnce(page(loaded, "c1", true));
        await presenter.init(params);

        const withoutFifth = loaded.filter(item => item.review.id !== "a5");
        listReviews.execute.mockResolvedValueOnce(page(withoutFifth, "c1", true));
        activity.notify({
            namespace: "cms.article",
            source: "remote",
            reviewId: null,
            targetRevisionId: null
        });
        await vi.waitFor(() => {
            expect(presenter.vm.rows.some(row => row.reviewId === "a5")).toBe(false);
        });

        expect(presenter.vm.rows).toHaveLength(19);
    });

    it("drops a vanished last row when the server has no more", async () => {
        const { presenter, activity, listReviews, params } = setup();
        const loaded = ascendingPage(3);
        listReviews.execute.mockResolvedValueOnce(page(loaded, null, false));
        await presenter.init(params);

        listReviews.execute.mockResolvedValueOnce(page(loaded.slice(0, 2), null, false));
        activity.notify({
            namespace: "cms.article",
            source: "remote",
            reviewId: null,
            targetRevisionId: null
        });

        await vi.waitFor(() => {
            expect(presenter.vm.rows.map(row => row.reviewId)).toEqual(["a0", "a1"]);
        });
    });

    it("shows new reviews by reloading the first page, highlighted, and clears the notice", async () => {
        const { presenter, activity, listReviews, params } = setup();
        listReviews.execute.mockResolvedValueOnce(page([createReviewListItem({ id: "old" })]));
        await presenter.init(params);
        listReviews.execute.mockResolvedValueOnce(
            page([createReviewListItem({ id: "old" }), createReviewListItem({ id: "fresh" })])
        );
        activity.notify({
            namespace: "cms.article",
            source: "remote",
            reviewId: null,
            targetRevisionId: null
        });
        await vi.waitFor(() => expect(presenter.vm.notice).not.toBeNull());

        listReviews.execute.mockResolvedValueOnce(
            page([createReviewListItem({ id: "fresh" }), createReviewListItem({ id: "old" })])
        );
        await presenter.showNewReviews();

        expect(listReviews.execute).toHaveBeenLastCalledWith(
            expect.objectContaining({ limit: REVIEW_LIST_PAGE_SIZE, after: null })
        );
        expect(presenter.vm.notice).toBeNull();
        expect(presenter.vm.rows.map(row => row.reviewId)).toEqual(["fresh", "old"]);
        expect(presenter.vm.rows.map(row => row.highlighted)).toEqual([true, false]);
    });

    it("keeps the visible rows when a background refetch fails", async () => {
        const { presenter, activity, listReviews, params } = setup();
        listReviews.execute.mockResolvedValueOnce(page([createReviewListItem({ id: "r1" })]));
        await presenter.init(params);
        listReviews.execute.mockResolvedValueOnce(
            Result.fail(new DomainError({ message: "network" }))
        );

        activity.notify({
            namespace: "cms.article",
            source: "remote",
            reviewId: null,
            targetRevisionId: null
        });
        await vi.waitFor(() => expect(listReviews.execute).toHaveBeenCalledTimes(2));
        await Promise.resolve();

        expect(presenter.vm.status).toBe("ready");
        expect(presenter.vm.rows).toHaveLength(1);
        expect(presenter.vm.error).toBeNull();
    });

    it("opens a row dialog, closes it and turns a finished action into one own signal and one refetch", async () => {
        const { presenter, activity, listReviews, params } = setup();
        const notify = vi.spyOn(activity, "notify");
        listReviews.execute.mockResolvedValue(
            page([createReviewListItem({ id: "r1", stepId: "step-7", flags: { canStart: true } })])
        );
        await presenter.init(params);

        presenter.openRowAction("r1", "start", "step-7");
        expect(presenter.vm.dialog).toEqual({
            kind: "start",
            namespace: "cms.article",
            reviewId: "r1",
            stepId: "step-7"
        });

        presenter.closeDialog();
        expect(presenter.vm.dialog).toBeNull();

        presenter.openDetails("r1");
        expect(presenter.vm.dialog).toEqual({
            kind: "details",
            namespace: "cms.article",
            reviewId: "r1",
            stepId: null
        });

        presenter.openRowAction("r1", "takeOver", "step-7");
        presenter.actionDone();

        expect(presenter.vm.dialog).toBeNull();
        expect(notify).toHaveBeenCalledTimes(1);
        expect(notify).toHaveBeenCalledWith({
            namespace: "cms.article",
            source: "own",
            reviewId: "r1",
            targetRevisionId: null
        });
        await vi.waitFor(() => expect(listReviews.execute).toHaveBeenCalledTimes(2));
    });

    it("ignores an unknown row and the request kind when opening a dialog", async () => {
        const { presenter, listReviews, params } = setup();
        listReviews.execute.mockResolvedValue(page([createReviewListItem({ id: "r1" })]));
        await presenter.init(params);

        presenter.openRowAction("missing", "start", null);
        presenter.openRowAction("r1", "request", null);
        presenter.openDetails("missing");

        expect(presenter.vm.dialog).toBeNull();
    });

    it("unsubscribes on dispose and ignores a response that arrives afterwards", async () => {
        const { presenter, activity, listReviews, params } = setup();
        const pending = createDeferred<ListResult>();
        listReviews.execute.mockReturnValueOnce(pending.promise);

        const initializing = presenter.init(params);
        presenter.dispose();
        pending.resolve(page([createReviewListItem({ id: "late" })]));
        await initializing;

        expect(presenter.vm.rows).toEqual([]);

        activity.notify({
            namespace: "cms.article",
            source: "remote",
            reviewId: null,
            targetRevisionId: null
        });
        await Promise.resolve();
        expect(listReviews.execute).toHaveBeenCalledTimes(1);
    });

    it("keeps refreshing after a reload that superseded an in-flight refetch", async () => {
        const { presenter, activity, listReviews, params } = setup();
        listReviews.execute.mockResolvedValueOnce(page([createReviewListItem({ id: "r1" })]));
        await presenter.init(params);

        const stale = createDeferred<ListResult>();
        listReviews.execute.mockReturnValueOnce(stale.promise);
        activity.notify({
            namespace: "cms.article",
            source: "remote",
            reviewId: null,
            targetRevisionId: null
        });
        expect(listReviews.execute).toHaveBeenCalledTimes(2);

        listReviews.execute.mockResolvedValueOnce(page([createReviewListItem({ id: "r2" })]));
        await presenter.setScope("pool");
        stale.resolve(page([createReviewListItem({ id: "stale" })]));
        await Promise.resolve();

        listReviews.execute.mockResolvedValueOnce(page([createReviewListItem({ id: "r3" })]));
        activity.notify({
            namespace: "cms.article",
            source: "remote",
            reviewId: null,
            targetRevisionId: null
        });
        await vi.waitFor(() => expect(presenter.vm.notice).not.toBeNull());

        // The stale response never applied; the fresh refetch held r3 back and dropped r2.
        expect(presenter.vm.rows).toEqual([]);
    });

    it("resolves a new presenter each time and keeps two presenters independent", async () => {
        const { container, presenter: first, listReviews, params } = setup();
        const second = container.resolve(ReviewListPresenter);
        expect(second).not.toBe(first);
        listReviews.execute.mockResolvedValueOnce(page([createReviewListItem({ id: "a" })]));
        listReviews.execute.mockResolvedValueOnce(page([createReviewListItem({ id: "b" })]));
        listReviews.execute.mockResolvedValueOnce(page([createReviewListItem({ id: "c" })]));

        await first.init(params);
        await second.init(params);
        await second.setScope("pool");

        expect(first.vm.scope).toBe("assignedToMe");
        expect(second.vm.scope).toBe("pool");
        expect(first.vm.rows.map(row => row.reviewId)).toEqual(["a"]);
        expect(second.vm.rows.map(row => row.reviewId)).toEqual(["c"]);
    });

    describe("All scope and Failed state (QBZ-29, QBZ-69, B7, B2 design 1)", () => {
        const SCOPE_LABELS = ["Assigned to me", "Team pool", "Team in review", "Requested by me"];

        const createFailedItem = (id: string) => {
            return createReviewListItem({
                id,
                stepId: "step-5",
                stepTitle: "AI tone check",
                stepState: StepState.Failed,
                owner: createActor({ id: "ai-1", displayName: "gpt-model", type: "ai" }),
                flags: { canRestart: true, canCancel: true }
            });
        };

        it("lists five scopes for every viewer, over several roles, workflows.* and *", async () => {
            const cases: IPermission[][] = [
                [],
                [{ name: "workflows", editor: true }],
                [{ name: "workflows", reassign: true }],
                [{ name: "workflows.*" }],
                [{ name: "*" }]
            ];

            for (const permissions of cases) {
                const { presenter, listReviews, params } = setup(1, permissions);
                listReviews.execute.mockResolvedValue(page([]));
                await presenter.init(params);

                const labels = presenter.vm.scopes.map(scope => scope.label);
                expect(labels).toEqual([...SCOPE_LABELS, "All"]);
            }
        });

        it("starts on All when the route asks for it without permission (B7)", async () => {
            const { presenter, listReviews, params } = setup();
            listReviews.execute.mockResolvedValue(page([]));

            await presenter.init({ ...params, initialScope: "all", initialState: "failed" });

            expect(presenter.vm.scope).toBe("all");
            expect(presenter.vm.state).toBe("failed");
            expect(listReviews.execute).toHaveBeenCalledTimes(1);
            expect(listReviews.execute).toHaveBeenCalledWith({
                app: "cms",
                scope: "all",
                where: { state: "failed" },
                sort: "lastChangedOn_ASC",
                limit: REVIEW_LIST_PAGE_SIZE,
                after: null
            });
        });

        it("starts on All × Failed for a viewer with reassign, oldest first", async () => {
            const { presenter, listReviews, params } = setup(1, REASSIGN);
            listReviews.execute.mockResolvedValue(page([]));

            await presenter.init({ ...params, initialScope: "all", initialState: "failed" });

            expect(presenter.vm.scope).toBe("all");
            expect(presenter.vm.state).toBe("failed");
            expect(presenter.vm.sort).toBe("lastChangedOn_ASC");
            expect(listReviews.execute).toHaveBeenCalledTimes(1);
            expect(listReviews.execute).toHaveBeenCalledWith({
                app: "cms",
                scope: "all",
                where: { state: "failed" },
                sort: "lastChangedOn_ASC",
                limit: REVIEW_LIST_PAGE_SIZE,
                after: null
            });
            expect(presenter.vm.empty).toEqual({
                title: "No failed steps",
                description: "AI and automation steps that hit a technical error appear here."
            });
        });

        it("switches to All without permission and sends a request", async () => {
            const { presenter, listReviews, params } = setup(1, [
                { name: "workflows", editor: true }
            ]);
            listReviews.execute.mockResolvedValue(page([]));
            await presenter.init(params);

            await presenter.setScope("all");

            expect(presenter.vm.scope).toBe("all");
            expect(listReviews.execute).toHaveBeenCalledTimes(2);
        });

        it("switches to All with permission, keeps the state and sends the search and the content type", async () => {
            const { presenter, listReviews, params } = setup(1, REASSIGN);
            listReviews.execute.mockResolvedValue(page([]));
            await presenter.init(params);

            await presenter.setScope("all");

            expect(listReviews.execute).toHaveBeenLastCalledWith({
                app: "cms",
                scope: "all",
                where: { state: "inReview" },
                sort: "lastChangedOn_ASC",
                limit: REVIEW_LIST_PAGE_SIZE,
                after: null
            });
            expect(presenter.vm.empty).toEqual({
                title: "No reviews yet",
                description: "Reviews you can act on or follow appear here."
            });

            await presenter.setSearch("  tone  ");
            await presenter.setContentType("article");

            expect(listReviews.execute).toHaveBeenLastCalledWith({
                app: "cms",
                scope: "all",
                where: { titleContains: "tone", modelId: "article", state: "inReview" },
                sort: "lastChangedOn_ASC",
                limit: REVIEW_LIST_PAGE_SIZE,
                after: null
            });
            expect(presenter.vm.empty?.title).toBe("No reviews match these filters");
        });

        it("resets the sort to the default of the new scope and state", async () => {
            const { presenter, listReviews, params } = setup(1, REASSIGN);
            listReviews.execute.mockResolvedValue(page([]));
            await presenter.init({ ...params, initialScope: "all", initialState: "failed" });
            await presenter.toggleSort("title");
            expect(presenter.vm.sort).toBe("title_ASC");

            await presenter.setState("approved");
            expect(presenter.vm.sort).toBe("lastChangedOn_DESC");

            await presenter.setScope("assignedToMe");
            expect(presenter.vm.sort).toBe("lastChangedOn_DESC");

            await presenter.setState("inReview");
            expect(presenter.vm.sort).toBe("lastChangedOn_ASC");
        });

        it("renders a failed row with the Failed tag, the step title as owner and Restart and Cancel review", async () => {
            const { presenter, listReviews, params } = setup(1, REASSIGN);
            listReviews.execute.mockResolvedValue(page([createFailedItem("f1")]));

            await presenter.init({ ...params, initialScope: "all", initialState: "failed" });

            const row = presenter.vm.rows[0];
            expect(row.stepStateLabel).toBe("Failed");
            expect(row.stepStateVariant).toBe("destructive-light");
            expect(row.stepTitle).toBe("AI tone check");
            expect(row.ownerLabel).toBe("AI tone check");
            expect(row.actions.map(action => action.kind).sort()).toEqual(["cancel", "restart"]);
            const restart = row.actions.find(action => action.kind === "restart");
            expect(restart?.label).toBe("Restart");
            expect(restart?.stepId).toBe("step-5");
        });

        it("opens the restart dialog of a row and, once it is done, refetches once and lets the row leave", async () => {
            const { presenter, listReviews, params } = setup(1, REASSIGN);
            listReviews.execute.mockResolvedValueOnce(page([createFailedItem("f1")]));
            await presenter.init({ ...params, initialScope: "all", initialState: "failed" });

            presenter.openRowAction("f1", "restart", "step-5");

            expect(presenter.vm.dialog).toEqual({
                kind: "restart",
                namespace: "cms.article",
                reviewId: "f1",
                stepId: "step-5"
            });

            listReviews.execute.mockResolvedValueOnce(page([]));
            presenter.actionDone();

            expect(presenter.vm.dialog).toBeNull();
            await vi.waitFor(() => expect(listReviews.execute).toHaveBeenCalledTimes(2));
            expect(listReviews.execute).toHaveBeenLastCalledWith(
                expect.objectContaining({ scope: "all", where: { state: "failed" } })
            );
            await vi.waitFor(() => expect(presenter.vm.rows).toHaveLength(0));
        });
    });

    describe("search draft", () => {
        afterEach(() => {
            vi.useRealTimers();
        });

        it("updates the draft at once and applies the search after 300 ms without typing", async () => {
            const { presenter, listReviews, params } = setup();
            listReviews.execute.mockResolvedValue(page([]));
            await presenter.init(params);
            vi.useFakeTimers();

            presenter.setSearchDraft("bud");
            await vi.advanceTimersByTimeAsync(200);
            presenter.setSearchDraft("budget");
            expect(presenter.vm.searchDraft).toBe("budget");
            await vi.advanceTimersByTimeAsync(299);
            expect(presenter.vm.search).toBe("");
            expect(listReviews.execute).toHaveBeenCalledTimes(1);

            await vi.advanceTimersByTimeAsync(1);

            expect(presenter.vm.search).toBe("budget");
            expect(listReviews.execute).toHaveBeenCalledTimes(2);
            expect(listReviews.execute).toHaveBeenLastCalledWith(
                expect.objectContaining({
                    where: expect.objectContaining({ titleContains: "budget" })
                })
            );
        });

        it("does not apply a draft equal to the applied search", async () => {
            const { presenter, listReviews, params } = setup();
            listReviews.execute.mockResolvedValue(page([]));
            await presenter.init(params);
            vi.useFakeTimers();

            presenter.setSearchDraft("");
            await vi.advanceTimersByTimeAsync(1000);

            expect(listReviews.execute).toHaveBeenCalledTimes(1);
        });

        it("keeps the draft on a tab switch and clears the timer on dispose", async () => {
            const { presenter, listReviews, params } = setup();
            listReviews.execute.mockResolvedValue(page([]));
            await presenter.init(params);
            vi.useFakeTimers();

            presenter.setSearchDraft("pending");
            await presenter.setScope("pool");
            expect(presenter.vm.searchDraft).toBe("pending");
            await vi.advanceTimersByTimeAsync(1000);
            expect(presenter.vm.search).toBe("pending");

            presenter.setSearchDraft("again");
            presenter.dispose();
            // A timer that survived dispose would apply "again" once the presenter has an app again.
            await presenter.init(params);
            await vi.advanceTimersByTimeAsync(1000);

            const searches = listReviews.execute.mock.calls.map(call => {
                return call[0].where.titleContains;
            });
            expect(searches).not.toContain("again");
            expect(presenter.vm.search).toBe("");
            expect(listReviews.execute).toHaveBeenCalledTimes(4);
        });
    });

    describe("vanished rows", () => {
        it("drops a vanished row", async () => {
            const { presenter, listReviews, activity, params } = setup();
            listReviews.execute.mockResolvedValueOnce(page(ascendingPage(2)));
            listReviews.execute.mockResolvedValueOnce(page(ascendingPage(1)));
            await presenter.init(params);

            activity.notify({
                namespace: "cms.article",
                source: "remote",
                reviewId: null,
                targetRevisionId: null
            });

            await vi.waitFor(() => {
                expect(presenter.vm.rows).toHaveLength(1);
            });
        });
    });
});
