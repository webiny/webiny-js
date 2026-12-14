import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ListUserTeamsUseCase } from "@webiny/api-core/features/users/ListUserTeams/index.js";
import { createContextHandler } from "~tests/api/__helpers/handler.js";
import { createTeam } from "~tests/api/__helpers/FakeListUserTeams.js";
import { FakeListUserTeams } from "~tests/api/__helpers/FakeListUserTeams.js";
import { CountingReviewList } from "~tests/api/__helpers/CountingReviewList.js";
import { resetReviewListCalls } from "~tests/api/__helpers/CountingReviewList.js";
import { reviewListCalls } from "~tests/api/__helpers/CountingReviewList.js";
import type { FixedReadFilter } from "~tests/api/__helpers/FixedReviewListReadFilterProvider.js";
import { registerFixedReadFilterProvider } from "~tests/api/__helpers/FixedReviewListReadFilterProvider.js";
import type { ListedReviewParams } from "~tests/api/__helpers/listedReviews.js";
import { seedListedReviews } from "~tests/api/__helpers/listedReviews.js";
import { ARTICLE_MODEL } from "~tests/api/__helpers/fixtures.js";
import { expectOk } from "~tests/api/__helpers/fixtures.js";
import { REVIEW_TEAM_ID } from "~tests/api/__helpers/fixtures.js";
import { ReviewRepository } from "~/api/domain/review/abstractions/ReviewRepository.js";
import { ReviewPersistenceError } from "~/api/domain/review/errors.js";
import type { Actor } from "~/api/domain/review/types.js";
import { ListReviewsAcrossAppsUseCase } from "~/api/features/review/ListReviewsAcrossApps/index.js";

/** The default identity of `createCmsTestHandler`: the viewer. */
const VIEWER_ID = "id-12345678";
const PAGE_MODEL = "wb.page";
const NEWS_MODEL = "cms.news";
const DENIED_FOLDER_ID = "folder-denied";

const viewerActor: Actor = { type: "user", id: VIEWER_ID, displayName: "John Doe" };

/** CMS: every article readable, one folder denied; news is not readable. */
const CMS_FILTER: FixedReadFilter = {
    models: [ARTICLE_MODEL],
    ownOnlyModels: [],
    authorId: VIEWER_ID,
    deniedFolderIds: [DENIED_FOLDER_ID]
};

/** Website Builder: only the pages the viewer created. */
const WB_FILTER: FixedReadFilter = {
    models: [],
    ownOnlyModels: [PAGE_MODEL],
    authorId: VIEWER_ID,
    deniedFolderIds: []
};

const NOTHING_READABLE: FixedReadFilter = {
    models: [],
    ownOnlyModels: [],
    authorId: VIEWER_ID,
    deniedFolderIds: []
};

const REVIEWS: ListedReviewParams[] = [
    // The pool: awaiting, the viewer's team, requested by someone else.
    { id: "pool-cms", minute: 1 },
    { id: "pool-page-own", minute: 2, model: PAGE_MODEL, authorId: VIEWER_ID },
    /*
     * Pool rows the viewer cannot read: another author's page (own-only), a denied folder, an
     * unreadable model.
     */
    { id: "pool-page-other", minute: 3, model: PAGE_MODEL },
    { id: "pool-cms-denied", minute: 4, folderId: DENIED_FOLDER_ID },
    { id: "pool-news", minute: 5, model: NEWS_MODEL },
    // Assigned to the viewer.
    { id: "assigned-cms", minute: 6, ownerId: VIEWER_ID, stepState: "inReview" },
    {
        id: "assigned-page",
        minute: 7,
        model: PAGE_MODEL,
        authorId: VIEWER_ID,
        ownerId: VIEWER_ID,
        stepState: "inReview"
    },
    {
        id: "assigned-news",
        minute: 8,
        model: NEWS_MODEL,
        ownerId: VIEWER_ID,
        stepState: "inReview"
    },
    // Requested by the viewer.
    { id: "request-cms", minute: 9, requester: viewerActor },
    {
        id: "request-page",
        minute: 10,
        model: PAGE_MODEL,
        authorId: VIEWER_ID,
        requester: viewerActor
    },
    { id: "request-page-other", minute: 11, model: PAGE_MODEL, requester: viewerActor }
];

const createContext = async (filters: FixedReadFilter[]) => {
    const teams = new FakeListUserTeams(new Map([[VIEWER_ID, [createTeam(REVIEW_TEAM_ID)]]]));
    const api = await createContextHandler({
        setup: container => {
            container.registerInstance(ListUserTeamsUseCase, teams);
            container.registerDecorator(CountingReviewList);
            for (const filter of filters) {
                registerFixedReadFilterProvider(container, filter);
            }
        }
    });
    await seedListedReviews(api.context.container.resolve(ReviewRepository), REVIEWS);
    resetReviewListCalls();
    return {
        ...api,
        listReviews: api.context.container.resolve(ListReviewsAcrossAppsUseCase)
    };
};

const sortedIds = (value: ListReviewsAcrossAppsUseCase.Value): string[] => {
    return value.items.map(item => item.review.id).sort();
};

const LIST_QUERY = /* GraphQL */ `
    query ListReviewsAcrossApps($scope: WorkflowsReviewsAcrossAppsScope!) {
        workflows {
            listReviewsAcrossApps(scope: $scope) {
                data {
                    review {
                        id
                        model
                        targetContext {
                            contentTypeName
                        }
                    }
                    flags {
                        canStart
                    }
                }
                meta {
                    hasMoreItems
                }
                error {
                    code
                }
            }
        }
    }
`;

interface ListedTargetContextRow {
    contentTypeName: string | null;
}

interface ListedReviewRow {
    id: string;
    model: string;
    targetContext: ListedTargetContextRow;
}

interface ListedFlagsRow {
    canStart: boolean;
}

interface ListedRow {
    review: ListedReviewRow;
    flags: ListedFlagsRow;
}

interface ListedMetaRow {
    hasMoreItems: boolean;
}

interface ListedErrorRow {
    code: string;
}

interface ListResponseRow {
    data: ListedRow[] | null;
    meta: ListedMetaRow | null;
    error: ListedErrorRow | null;
}

interface ListBody {
    data: { workflows: { listReviewsAcrossApps: ListResponseRow } };
    errors?: { message: string }[];
}

describe("ListReviewsAcrossAppsUseCase (D1, C1)", () => {
    beforeEach(() => {
        resetReviewListCalls();
    });

    it("lists the readable pool rows of every app with one storage list call", async () => {
        const { listReviews } = await createContext([CMS_FILTER, WB_FILTER]);

        const page = expectOk(await listReviews.execute({ scope: "pool" }));

        expect(sortedIds(page)).toEqual(["pool-cms", "pool-page-own"]);
        expect(reviewListCalls).toHaveLength(1);
        expect(reviewListCalls[0].where.read).toEqual({
            models: [ARTICLE_MODEL],
            ownOnlyModels: [PAGE_MODEL],
            authorId: VIEWER_ID,
            deniedFolderIds: [DENIED_FOLDER_ID]
        });
        // A pool row can be started by its candidate team's member.
        expect(page.items.every(item => item.flags.canStart)).toBe(true);
    });

    it("lists the readable reviews assigned to the viewer in every app", async () => {
        const { listReviews } = await createContext([CMS_FILTER, WB_FILTER]);

        const page = expectOk(await listReviews.execute({ scope: "assignedToMe" }));

        expect(sortedIds(page)).toEqual(["assigned-cms", "assigned-page"]);
        expect(reviewListCalls).toHaveLength(1);
    });

    it("lists the readable requests of the viewer in every app", async () => {
        const { listReviews } = await createContext([CMS_FILTER, WB_FILTER]);

        const page = expectOk(await listReviews.execute({ scope: "myRequests" }));

        expect(sortedIds(page)).toEqual(["request-cms", "request-page"]);
        expect(reviewListCalls).toHaveLength(1);
    });

    it("lists only the apps the viewer reads", async () => {
        const { listReviews } = await createContext([CMS_FILTER, NOTHING_READABLE]);

        const page = expectOk(await listReviews.execute({ scope: "pool" }));

        expect(sortedIds(page)).toEqual(["pool-cms"]);
    });

    it("returns an empty page without a storage call when no app is readable", async () => {
        const { listReviews } = await createContext([NOTHING_READABLE, NOTHING_READABLE]);

        const page = expectOk(await listReviews.execute({ scope: "pool" }));

        expect(page).toEqual({ items: [], meta: { cursor: null, hasMoreItems: false } });
        expect(reviewListCalls).toHaveLength(0);
    });

    it("fails with the persistence error of a provider, without a storage call", async () => {
        const { listReviews } = await createContext([CMS_FILTER, null]);

        const result = await listReviews.execute({ scope: "pool" });

        expect(result.isFail()).toBe(true);
        expect(result.isFail() && result.error).toBeInstanceOf(ReviewPersistenceError);
        expect(reviewListCalls).toHaveLength(0);
    });

    it("serves the list on workflows.listReviewsAcrossApps with the content type name", async () => {
        const { createQuery } = await createContext([CMS_FILTER, WB_FILTER]);
        const list = createQuery<ListBody>(LIST_QUERY);

        const [body] = await list({ scope: "myRequests" });

        expect(body.errors).toBeUndefined();
        const response = body.data.workflows.listReviewsAcrossApps;
        expect(response.error).toBeNull();
        expect(response.meta).toEqual({ hasMoreItems: false });
        expect(
            (response.data ?? []).map(row => {
                return {
                    id: row.review.id,
                    model: row.review.model,
                    contentTypeName: row.review.targetContext.contentTypeName
                };
            })
        ).toEqual([
            { id: "request-page", model: PAGE_MODEL, contentTypeName: "Article" },
            { id: "request-cms", model: ARTICLE_MODEL, contentTypeName: "Article" }
        ]);
    });
});
