import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Result } from "@webiny/feature/api";
import { createContextHandler } from "~tests/__helpers/handler.js";
import { cmsEntryReads } from "~tests/__helpers/CountingCmsEntryReads.js";
import { countCmsEntryReads } from "~tests/__helpers/CountingCmsEntryReads.js";
import { resetCmsEntryReads } from "~tests/__helpers/CountingCmsEntryReads.js";
import { createListedReview } from "~tests/__helpers/listedReviews.js";
import { createListInput } from "~tests/__helpers/listedReviews.js";
import { createReadFilter } from "~tests/__helpers/listedReviews.js";
import { listedIds } from "~tests/__helpers/listedReviews.js";
import { type ListedReviewParams } from "~tests/__helpers/listedReviews.js";
import { seedListedReviews } from "~tests/__helpers/listedReviews.js";
import { ARTICLE_MODEL } from "~tests/__helpers/fixtures.js";
import { expectOk } from "~tests/__helpers/fixtures.js";
import { OTHER_TEAM_ID } from "~tests/__helpers/fixtures.js";
import { otherReviewer } from "~tests/__helpers/fixtures.js";
import { REVIEW_TEAM_ID } from "~tests/__helpers/fixtures.js";
import { reviewer } from "~tests/__helpers/fixtures.js";
import { ReviewRepository } from "~/domain/review/abstractions/ReviewRepository.js";
import { ReviewPersistenceError } from "~/domain/review/errors.js";
import { matchesReviewReadFilter } from "~/domain/review/matchesReviewReadFilter.js";
import type { ReviewData } from "~/domain/review/types.js";
import type { ReviewListScope } from "~/domain/review/ReviewListScope.js";
import type { ReviewListState } from "~/domain/review/ReviewListState.js";
import { ListReviewsUseCase } from "~/features/review/ListReviews/index.js";
import { ReviewListLimits } from "~/features/review/ListReviews/ReviewListLimits.js";
import { decodeReviewListCursor } from "~/features/review/ListReviews/reviewListCursor.js";

const createStorageContext = async (reviews: ListedReviewParams[]) => {
    const { context } = await createContextHandler({ setup: countCmsEntryReads });
    await seedListedReviews(context.container.resolve(ReviewRepository), reviews);
    return context.container.resolve(ListReviewsUseCase);
};

interface MemoryRepositoryOptions {
    /** Listed, but gone from primary storage (R18). */
    missingIds?: string[];
    failList?: boolean;
    failGetId?: string;
    /** What primary storage holds now for these ids, instead of the listed row (R18). */
    primaryRows?: ReviewData[];
    /** Every page after the first answers with the cursor it was asked with. */
    repeatCursor?: boolean;
    limits?: ReviewListLimits.Interface;
}

interface MemoryCalls {
    list: number;
    getMany: number;
}

/**
 * In-memory repository: pages by offset; of the where it applies the read filter and the cursor
 * keyset (rows are built to match the rest).
 */
const createMemoryContext = async (
    reviews: ReviewData[],
    options: MemoryRepositoryOptions = {}
) => {
    const calls: MemoryCalls = { list: 0, getMany: 0 };
    const repository: ReviewRepository.Interface = {
        get: async () => {
            throw new Error("Lists confirm rows with getMany.");
        },
        getMany: async ids => {
            calls.getMany++;
            if (options.failGetId && ids.includes(options.failGetId)) {
                return Result.fail(new ReviewPersistenceError(new Error("Storage is down.")));
            }
            const found: ReviewData[] = [];
            for (const id of ids) {
                const review =
                    options.primaryRows?.find(item => item.id === id) ??
                    reviews.find(item => item.id === id);
                if (review && !options.missingIds?.includes(id)) {
                    found.push(review);
                }
            }
            return Result.ok(found);
        },
        getActiveByTarget: async () => Result.ok(null),
        listReviewedModels: async () => Result.ok([]),
        listInProgressByWorkflow: async () => Result.ok([]),
        listByTarget: async () => Result.ok([]),
        listByTargets: async () => Result.ok([]),
        listInReviewByOwners: async () => Result.ok([]),
        create: async review => Result.ok(review),
        update: async review => Result.ok(review),
        deleteMany: async () => Result.ok(),
        list: async params => {
            calls.list++;
            if (options.failList) {
                return Result.fail(new ReviewPersistenceError(new Error("Storage is down.")));
            }
            // The keyset a list cursor resumes at, in the order the list is read in.
            const { read, lastChangedOn_gte, lastChangedOn_lte, id_not_in } = params.where;
            const matching = reviews
                .filter(review => matchesReviewReadFilter(review, read))
                .filter(review => !lastChangedOn_gte || review.lastChangedOn >= lastChangedOn_gte)
                .filter(review => !lastChangedOn_lte || review.lastChangedOn <= lastChangedOn_lte)
                .filter(review => !id_not_in?.includes(review.id));
            const ordered =
                params.sort === "lastChangedOn_DESC"
                    ? [...matching].sort((a, b) => b.lastChangedOn.localeCompare(a.lastChangedOn))
                    : [...matching].sort((a, b) => a.lastChangedOn.localeCompare(b.lastChangedOn));
            const start = params.after ? Number(params.after) : 0;
            const end = start + params.limit;
            const hasMoreItems = end < ordered.length;
            return Result.ok({
                items: ordered.slice(start, end),
                meta: {
                    cursor: hasMoreItems
                        ? options.repeatCursor && params.after
                            ? params.after
                            : String(end)
                        : null,
                    hasMoreItems,
                    totalCount: ordered.length
                }
            });
        }
    };
    const { context } = await createContextHandler({
        setup: container => {
            container.registerInstance(ReviewRepository, repository);
            if (options.limits) {
                container.registerInstance(ReviewListLimits, options.limits);
            }
        }
    });
    return {
        calls,
        listReviews: context.container.resolve(ListReviewsUseCase)
    };
};

/** `count` pool rows that every list call keeps, one second apart, oldest first. */
const poolRows = (count: number): ReviewData[] => {
    return Array.from({ length: count }, (_, index) => {
        return {
            ...createListedReview({ id: `pool-${index + 1}`, minute: 0 }),
            lastChangedOn: new Date(Date.UTC(2026, 9, 9, 10, 0, index)).toISOString()
        };
    });
};

/** What makes a seeded review match each list for the `reviewer` viewer. */
const MATCHING: Record<ReviewListScope, Partial<ListedReviewParams>> = {
    assignedToMe: { stepState: "inReview", ownerId: reviewer.id },
    pool: { stepState: "awaiting" },
    teamInReview: { stepState: "inReview", ownerId: otherReviewer.id },
    myRequests: { requester: reviewer },
    all: { stepState: "failed", stepType: "ai" }
};

const ALL_SCOPES: ReviewListScope[] = ["assignedToMe", "pool", "teamInReview", "myRequests", "all"];

describe("ListReviewsUseCase lists (spec 11, R91)", () => {
    it("lists the viewer's in-review reviews in assignedToMe, oldest change first", async () => {
        const listReviews = await createStorageContext([
            { id: "a01", minute: 3, stepState: "inReview", ownerId: reviewer.id },
            { id: "a02", minute: 1, stepState: "inReview", ownerId: reviewer.id },
            { id: "a03", minute: 2, stepState: "inReview", ownerId: otherReviewer.id },
            { id: "a04", minute: 4, stepState: "awaiting" },
            {
                id: "a05",
                minute: 5,
                stepState: "inReview",
                ownerId: reviewer.id,
                isActive: false,
                state: "cancelled"
            },
            {
                id: "a06",
                minute: 6,
                stepState: "inReview",
                ownerId: reviewer.id,
                model: "cms.other"
            }
        ]);

        const result = expectOk(
            await listReviews.execute(createListInput({ scope: "assignedToMe" }))
        );

        expect(listedIds(result)).toEqual(["a02", "a01"]);
        expect(result.meta).toEqual({ cursor: null, hasMoreItems: false });
    });

    it("lists awaiting reviews of the viewer's teams in pool, without the viewer's own requests", async () => {
        const listReviews = await createStorageContext([
            { id: "p01", minute: 1 },
            { id: "p02", minute: 2, teamIds: [OTHER_TEAM_ID] },
            { id: "p03", minute: 3, requester: reviewer },
            { id: "p04", minute: 4, teamIds: [OTHER_TEAM_ID, "team-reviewers"] },
            { id: "p05", minute: 5, stepState: "inReview", ownerId: otherReviewer.id }
        ]);

        const result = expectOk(await listReviews.execute(createListInput({ scope: "pool" })));

        expect(listedIds(result)).toEqual(["p01", "p04"]);
    });

    it("lists the viewer's teams' reviews held by someone else in teamInReview", async () => {
        const listReviews = await createStorageContext([
            { id: "t01", minute: 1, stepState: "inReview", ownerId: otherReviewer.id },
            { id: "t02", minute: 2, stepState: "inReview", ownerId: reviewer.id },
            {
                id: "t03",
                minute: 3,
                stepState: "inReview",
                ownerId: otherReviewer.id,
                teamIds: [OTHER_TEAM_ID]
            },
            { id: "t04", minute: 4, stepState: "awaiting" }
        ]);

        const result = expectOk(
            await listReviews.execute(createListInput({ scope: "teamInReview" }))
        );

        expect(listedIds(result)).toEqual(["t01"]);
    });

    it("lists the viewer's active requests in myRequests, newest change first, with state filters", async () => {
        const listReviews = await createStorageContext([
            { id: "m01", minute: 1, requester: reviewer },
            { id: "m02", minute: 2, requester: otherReviewer },
            {
                id: "m03",
                minute: 3,
                requester: reviewer,
                state: "approved",
                stepState: "approved"
            },
            {
                id: "m04",
                minute: 4,
                requester: reviewer,
                isActive: false,
                state: "cancelled",
                stepState: null
            }
        ]);

        const all = expectOk(
            await listReviews.execute(createListInput({ scope: "myRequests", where: {} }))
        );
        const approved = expectOk(
            await listReviews.execute(
                createListInput({ scope: "myRequests", where: { state: "approved" } })
            )
        );
        const awaiting = expectOk(
            await listReviews.execute(
                createListInput({ scope: "myRequests", where: { state: "inReview" } })
            )
        );

        expect(listedIds(all)).toEqual(["m03", "m01"]);
        expect(listedIds(approved)).toEqual(["m03"]);
        expect(listedIds(awaiting)).toEqual(["m01"]);
    });

    it("lists every readable review in all, by state, with the default sort per state", async () => {
        const listReviews = await createStorageContext([
            { id: "f01", minute: 1, stepState: "failed", stepType: "ai" },
            { id: "f02", minute: 2, stepState: "failed", stepType: "automation" },
            { id: "f03", minute: 3, stepState: "awaiting", stepType: "ai", teamIds: [] },
            {
                id: "f04",
                minute: 4,
                requester: otherReviewer,
                stepState: "inReview",
                ownerId: otherReviewer.id,
                teamIds: [OTHER_TEAM_ID]
            },
            { id: "f05", minute: 5, state: "approved", stepState: "approved" },
            { id: "f06", minute: 6, state: "rejected", stepState: "rejected" },
            { id: "f07", minute: 7, isActive: false, state: "cancelled", stepState: null }
        ]);
        const list = async (state: ReviewListState) => {
            return listedIds(
                expectOk(
                    await listReviews.execute(createListInput({ scope: "all", where: { state } }))
                )
            );
        };

        expect(await list("all")).toEqual(["f06", "f05", "f04", "f03", "f02", "f01"]);
        expect(await list("failed")).toEqual(["f01", "f02"]);
        expect(await list("inReview")).toEqual(["f03", "f04"]);
        expect(await list("approved")).toEqual(["f05"]);
        expect(await list("rejected")).toEqual(["f06"]);
    });

    it("filters the queues by state", async () => {
        const listReviews = await createStorageContext([
            { id: "q01", minute: 1, stepState: "inReview", ownerId: reviewer.id },
            {
                id: "q02",
                minute: 2,
                state: "approved",
                stepState: "approved",
                ownerId: reviewer.id
            },
            {
                id: "q03",
                minute: 3,
                state: "rejected",
                stepState: "rejected",
                ownerId: otherReviewer.id
            },
            { id: "q04", minute: 4, stepState: "inReview", ownerId: otherReviewer.id }
        ]);
        const list = async (scope: ReviewListScope, state: ReviewListState) => {
            return listedIds(
                expectOk(await listReviews.execute(createListInput({ scope, where: { state } })))
            );
        };

        expect(await list("assignedToMe", "inReview")).toEqual(["q01"]);
        expect(await list("assignedToMe", "approved")).toEqual(["q02"]);
        expect(await list("assignedToMe", "all")).toEqual(["q02", "q01"]);
        expect(await list("teamInReview", "inReview")).toEqual(["q04"]);
        expect(await list("teamInReview", "rejected")).toEqual(["q03"]);
        expect(await list("teamInReview", "all")).toEqual(["q04", "q03"]);
    });

    it("lists finished reviews in assignedToMe for every user who owned one of their steps (B9)", async () => {
        const listReviews = await createStorageContext([
            {
                id: "o01",
                minute: 1,
                state: "approved",
                stepState: "approved",
                ownerId: otherReviewer.id,
                stepOwnerIds: [reviewer.id, otherReviewer.id]
            },
            {
                id: "o02",
                minute: 2,
                state: "rejected",
                stepState: "rejected",
                ownerId: otherReviewer.id,
                stepOwnerIds: [reviewer.id, otherReviewer.id]
            },
            {
                id: "o03",
                minute: 3,
                state: "approved",
                stepState: "approved",
                ownerId: otherReviewer.id,
                stepOwnerIds: [otherReviewer.id, otherReviewer.id]
            },
            {
                id: "o04",
                minute: 4,
                stepState: "inReview",
                ownerId: otherReviewer.id,
                stepOwnerIds: [reviewer.id, otherReviewer.id]
            }
        ]);
        const list = async (state: ReviewListState) => {
            return listedIds(
                expectOk(
                    await listReviews.execute(
                        createListInput({ scope: "assignedToMe", where: { state } })
                    )
                )
            );
        };

        expect(await list("approved")).toEqual(["o01"]);
        expect(await list("rejected")).toEqual(["o02"]);
        expect(await list("all")).toEqual(["o02", "o01"]);
        expect(await list("inReview")).toEqual([]);
    });

    it("lists only the reviews that involve the viewer in all without reassign (B7)", async () => {
        const listReviews = await createStorageContext([
            // Requested by the viewer, another team's step.
            { id: "v01", minute: 1, requester: reviewer, teamIds: [OTHER_TEAM_ID] },
            // The current step is one of the viewer's teams.
            { id: "v02", minute: 2, requester: otherReviewer },
            // The viewer owned the first step; the second is another team's.
            {
                id: "v03",
                minute: 3,
                requester: otherReviewer,
                teamIds: [OTHER_TEAM_ID],
                stepState: "inReview",
                ownerId: otherReviewer.id,
                stepOwnerIds: [reviewer.id, otherReviewer.id]
            },
            // Not involved.
            {
                id: "v04",
                minute: 4,
                requester: otherReviewer,
                teamIds: [OTHER_TEAM_ID],
                stepState: "inReview",
                ownerId: otherReviewer.id
            },
            // Involved, but not active.
            {
                id: "v05",
                minute: 5,
                requester: reviewer,
                isActive: false,
                state: "cancelled",
                stepState: null
            }
        ]);
        const list = async (viewerTeamIds: string[], viewerCanReassign: boolean) => {
            return listedIds(
                expectOk(
                    await listReviews.execute(
                        createListInput({
                            scope: "all",
                            where: { state: "all" },
                            viewerTeamIds,
                            viewerCanReassign
                        })
                    )
                )
            );
        };

        expect(await list([REVIEW_TEAM_ID], false)).toEqual(["v03", "v02", "v01"]);
        // Without teams the team condition is left out of the query.
        expect(await list([], false)).toEqual(["v03", "v01"]);
        expect(await list([REVIEW_TEAM_ID], true)).toEqual(["v04", "v03", "v02", "v01"]);
    });

    it("sorts by title both ways and pages through equal titles without a gap (B2 design 2)", async () => {
        const listReviews = await createStorageContext([
            { id: "n01", minute: 1, title: "beta" },
            { id: "n02", minute: 2, title: "  Alpha " },
            { id: "n03", minute: 3, title: "Gamma" },
            { id: "n04", minute: 4, title: "alpha" },
            { id: "n05", minute: 5, title: "ALPHA" },
            { id: "n06", minute: 6, title: "Delta" }
        ]);
        const pageThrough = async (sort: "title_ASC" | "title_DESC") => {
            const ids: string[] = [];
            let after: string | null = null;
            for (let call = 0; call < 10; call++) {
                const page: ListReviewsUseCase.Output = expectOk(
                    await listReviews.execute(createListInput({ sort, limit: 2, after }))
                );
                ids.push(...listedIds(page));
                after = page.meta.cursor;
                if (!page.meta.hasMoreItems) {
                    break;
                }
            }
            return ids;
        };

        const ascending = await pageThrough("title_ASC");
        const descending = await pageThrough("title_DESC");

        // The three "alpha" titles tie; their order among themselves is the storage's.
        expect(ascending.slice(0, 3).sort()).toEqual(["n02", "n04", "n05"]);
        expect(ascending.slice(3)).toEqual(["n01", "n06", "n03"]);
        expect(descending.slice(0, 3)).toEqual(["n03", "n06", "n01"]);
        expect(descending.slice(3).sort()).toEqual(["n02", "n04", "n05"]);
    });

    it.each(ALL_SCOPES)("filters %s by a part of the title", async scope => {
        const listReviews = await createStorageContext([
            { id: "x01", minute: 1, title: "Spring LAUNCH", ...MATCHING[scope] },
            { id: "x02", minute: 2, title: "Autumn sale", ...MATCHING[scope] }
        ]);

        const all = expectOk(
            await listReviews.execute(createListInput({ scope, where: { state: "all" } }))
        );
        const filtered = expectOk(
            await listReviews.execute(
                createListInput({ scope, where: { state: "all", titleContains: "launch" } })
            )
        );

        expect(listedIds(all).sort()).toEqual(["x01", "x02"]);
        expect(listedIds(filtered)).toEqual(["x01"]);
    });

    it("takes either sort direction (D119)", async () => {
        const listReviews = await createStorageContext([
            { id: "s01", minute: 1 },
            { id: "s02", minute: 2 },
            { id: "m01", minute: 3, requester: reviewer },
            { id: "m02", minute: 4, requester: reviewer }
        ]);

        const poolDescending = expectOk(
            await listReviews.execute(
                createListInput({ scope: "pool", sort: "lastChangedOn_DESC" })
            )
        );
        const myRequestsAscending = expectOk(
            await listReviews.execute(
                createListInput({ scope: "myRequests", sort: "lastChangedOn_ASC" })
            )
        );

        // m1 and m2 are the viewer's own requests, so the pool leaves them out.
        expect(listedIds(poolDescending)).toEqual(["s02", "s01"]);
        expect(listedIds(myRequestsAscending)).toEqual(["m01", "m02"]);
    });

    it("lists only what the read filter allows: readable models, own targets of own-only models, no denied folder (Q77)", async () => {
        const listReviews = await createStorageContext([
            { id: "rf1", minute: 1 },
            { id: "rf2", minute: 2, folderId: "folder-locked" },
            { id: "rf3", minute: 3, folderId: null },
            { id: "rf4", minute: 4, model: "wb.page", authorId: reviewer.id },
            { id: "rf5", minute: 5, model: "wb.page", authorId: otherReviewer.id },
            {
                id: "rf6",
                minute: 6,
                model: "wb.page",
                authorId: reviewer.id,
                folderId: "folder-locked"
            },
            { id: "rf7", minute: 7, model: "cms.other" }
        ]);
        const readFilter = createReadFilter({
            models: [ARTICLE_MODEL],
            ownOnlyModels: ["wb.page"],
            authorId: reviewer.id,
            deniedFolderIds: ["folder-locked"]
        });

        const mixed = expectOk(await listReviews.execute(createListInput({ readFilter })));
        const ownOnly = expectOk(
            await listReviews.execute(
                createListInput({
                    readFilter: createReadFilter({ models: [], ownOnlyModels: ["wb.page"] })
                })
            )
        );
        const deniedOnly = expectOk(
            await listReviews.execute(
                createListInput({
                    readFilter: createReadFilter({ deniedFolderIds: ["folder-1"] })
                })
            )
        );

        expect(listedIds(mixed)).toEqual(["rf1", "rf3", "rf4"]);
        expect(listedIds(ownOnly)).toEqual(["rf4", "rf6"]);
        expect(listedIds(deniedOnly)).toEqual(["rf2", "rf3"]);
    });

    it("reads storage a fixed number of times per page, whatever the number of rows (Q78)", async () => {
        const { context } = await createContextHandler({ setup: countCmsEntryReads });
        const repository = context.container.resolve(ReviewRepository);
        const listReviews = context.container.resolve(ListReviewsUseCase);
        const rows = Array.from({ length: 30 }, (_, index) => ({
            id: `row${String(index + 1).padStart(2, "0")}`,
            minute: index + 1
        }));
        await seedListedReviews(repository, rows.slice(0, 3));
        resetCmsEntryReads();
        const fewPage = expectOk(await listReviews.execute(createListInput({ limit: 50 })));
        const fewReads = { ...cmsEntryReads };
        await seedListedReviews(repository, rows.slice(3));
        resetCmsEntryReads();
        const manyPage = expectOk(await listReviews.execute(createListInput({ limit: 50 })));

        expect(fewPage.items).toHaveLength(3);
        expect(manyPage.items).toHaveLength(30);
        expect(cmsEntryReads).toEqual(fewReads);
        expect(cmsEntryReads).toEqual({
            listLatestEntries: 1,
            getEntriesByIds: 1,
            getEntryById: 0,
            getRevisionById: 0,
            getUniqueFieldValues: 0
        });
    });

    it("lists only the given namespaces", async () => {
        const listReviews = await createStorageContext([
            { id: "n01", minute: 1 },
            { id: "n02", minute: 2, model: "wb.page" },
            { id: "n03", minute: 3, model: "cms.other" }
        ]);

        const both = expectOk(
            await listReviews.execute(
                createListInput({
                    readFilter: createReadFilter({ models: [ARTICLE_MODEL, "wb.page"] })
                })
            )
        );
        const pages = expectOk(
            await listReviews.execute(
                createListInput({ readFilter: createReadFilter({ models: ["wb.page"] }) })
            )
        );

        expect(listedIds(both)).toEqual(["n01", "n02"]);
        expect(listedIds(pages)).toEqual(["n02"]);
    });
});

describe("ListReviewsUseCase input rules (R91, R92)", () => {
    it.each([
        ["pool", "failed"],
        ["pool", "approved"],
        ["pool", "rejected"],
        ["assignedToMe", "failed"],
        ["teamInReview", "failed"]
    ] as [ReviewListScope, ReviewListState][])(
        "answers %s × %s, empty by definition, without a query",
        async (scope, state) => {
            const { listReviews, calls } = await createMemoryContext(poolRows(1));

            const result = expectOk(
                await listReviews.execute(createListInput({ scope, where: { state } }))
            );

            expect(result).toEqual({ items: [], meta: { cursor: null, hasMoreItems: false } });
            expect(calls.list).toBe(0);
        }
    );

    it("fails a cursor made with another sort with a validation error and no query", async () => {
        const { listReviews, calls } = await createMemoryContext(poolRows(3));
        const first = expectOk(await listReviews.execute(createListInput({ limit: 1 })));
        const before = calls.list;

        const result = await listReviews.execute(
            createListInput({ limit: 1, sort: "title_ASC", after: first.meta.cursor })
        );

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe("Workflows/Review/Validation");
        expect(result.error.message).toBe("The list cursor was made with another sort.");
        expect(calls.list).toBe(before);
    });

    it("returns an empty page without a query for no models, or no teams in pool and teamInReview", async () => {
        const { listReviews, calls } = await createMemoryContext(poolRows(3));

        const noModels = expectOk(
            await listReviews.execute(
                createListInput({ readFilter: createReadFilter({ models: [], ownOnlyModels: [] }) })
            )
        );
        const noTeamsPool = expectOk(
            await listReviews.execute(createListInput({ scope: "pool", viewerTeamIds: [] }))
        );
        const noTeamsInReview = expectOk(
            await listReviews.execute(createListInput({ scope: "teamInReview", viewerTeamIds: [] }))
        );

        for (const result of [noModels, noTeamsPool, noTeamsInReview]) {
            expect(result).toEqual({ items: [], meta: { cursor: null, hasMoreItems: false } });
        }
        expect(calls.list).toBe(0);
    });

    it("fails an invalid cursor with a validation error and no query", async () => {
        const { listReviews, calls } = await createMemoryContext(poolRows(3));
        const malformed = Buffer.from(JSON.stringify({ after: 5, skip: 0 })).toString("base64");

        for (const after of ["not-a-cursor", malformed]) {
            const result = await listReviews.execute(createListInput({ after }));

            expect(result.error.code).toBe("Workflows/Review/Validation");
            expect(result.error.message).toBe("The list cursor is invalid.");
        }
        expect(calls.list).toBe(0);
    });

    it("returns 20 rows by default and at most 100", async () => {
        const { listReviews } = await createMemoryContext(poolRows(150));

        const byDefault = expectOk(await listReviews.execute(createListInput()));
        const clamped = expectOk(await listReviews.execute(createListInput({ limit: 500 })));

        expect(byDefault.items).toHaveLength(20);
        expect(byDefault.meta.hasMoreItems).toBe(true);
        expect(clamped.items).toHaveLength(100);
        expect(clamped.meta.hasMoreItems).toBe(true);
    });

    it("guards a non-integer limit: NaN takes the default, 2.5 rounds down", async () => {
        const { listReviews } = await createMemoryContext(poolRows(150));

        const notANumber = expectOk(await listReviews.execute(createListInput({ limit: NaN })));
        const fraction = expectOk(await listReviews.execute(createListInput({ limit: 2.5 })));
        const zero = expectOk(await listReviews.execute(createListInput({ limit: 0 })));

        expect(notANumber.items).toHaveLength(20);
        expect(listedIds(fraction)).toEqual(["pool-1", "pool-2"]);
        expect(zero.items).toHaveLength(1);
    });

    it("guards an infinite limit as the default and a negative limit as 1", async () => {
        const { listReviews } = await createMemoryContext(poolRows(150));

        const infinite = expectOk(await listReviews.execute(createListInput({ limit: Infinity })));
        const negative = expectOk(await listReviews.execute(createListInput({ limit: -5 })));

        expect(infinite.items).toHaveLength(20);
        expect(negative.items).toHaveLength(1);
    });

    it("stops at a repository page boundary with the last row's time and resumes at the next row", async () => {
        // Default page size 50: 100 rows end exactly on the second page.
        const rows = poolRows(150);
        const { listReviews } = await createMemoryContext(rows);

        const first = expectOk(await listReviews.execute(createListInput({ limit: 100 })));
        const second = expectOk(
            await listReviews.execute(createListInput({ limit: 100, after: first.meta.cursor }))
        );

        expect(listedIds(first).at(-1)).toBe("pool-100");
        expect(decodeReviewListCursor(first.meta.cursor ?? "")).toEqual({
            sort: "lastChangedOn_ASC",
            value: rows[99].lastChangedOn,
            ids: ["pool-100"]
        });
        expect(listedIds(second)[0]).toBe("pool-101");
        expect(second.items).toHaveLength(50);
        expect(second.meta).toEqual({ cursor: null, hasMoreItems: false });
    });

    it("ends the list when the repository repeats its cursor", async () => {
        const { listReviews, calls } = await createMemoryContext(poolRows(9), {
            repeatCursor: true,
            limits: { pageSize: 3, maxScan: 200 }
        });

        const result = expectOk(await listReviews.execute(createListInput()));

        // Page 1 answers cursor "3"; page 2, asked with "3", answers "3" again.
        expect(listedIds(result)).toEqual([
            "pool-1",
            "pool-2",
            "pool-3",
            "pool-4",
            "pool-5",
            "pool-6"
        ]);
        expect(result.meta).toEqual({ cursor: null, hasMoreItems: false });
        expect(calls.list).toBe(2);
    });

    it("skips a listed row whose primary row no longer matches and counts it (R18)", async () => {
        const rows = poolRows(6);
        const { listReviews, calls } = await createMemoryContext(rows, {
            primaryRows: [
                // Taken since it was listed: no longer awaiting.
                createListedReview({
                    id: "pool-2",
                    minute: 1,
                    stepState: "inReview",
                    ownerId: otherReviewer.id
                }),
                // Now the viewer's own request: the pool leaves it out.
                createListedReview({ id: "pool-3", minute: 2, requester: reviewer })
            ],
            limits: { pageSize: 3, maxScan: 3 }
        });

        const result = expectOk(await listReviews.execute(createListInput()));

        expect(listedIds(result)).toEqual(["pool-1"]);
        // Three rows examined hit the cap: pool-4 is left for the next call. One batch read
        // confirmed the one page that was read.
        expect(calls.getMany).toBe(1);
        expect(result.meta.hasMoreItems).toBe(true);
        expect(decodeReviewListCursor(result.meta.cursor ?? "")).toEqual({
            sort: "lastChangedOn_ASC",
            value: rows[2].lastChangedOn,
            ids: ["pool-3"]
        });
    });

    it("confirms each storage page with one batch read and keeps the cursor at the last row taken", async () => {
        const rows = poolRows(120);
        const { listReviews, calls } = await createMemoryContext(rows);

        const first = expectOk(await listReviews.execute(createListInput({ limit: 3 })));
        const firstCalls = { ...calls };
        const full = expectOk(await listReviews.execute(createListInput({ limit: 100 })));

        // One page of 50 rows read and confirmed; only the first three were examined.
        expect(firstCalls).toEqual({ list: 1, getMany: 1 });
        expect(decodeReviewListCursor(first.meta.cursor ?? "")).toEqual({
            sort: "lastChangedOn_ASC",
            value: rows[2].lastChangedOn,
            ids: ["pool-3"]
        });
        expect(full.items).toHaveLength(100);
        expect(calls).toEqual({ list: 3, getMany: 3 });
    });

    it("does not skip a row when an earlier row leaves the list between calls", async () => {
        const rows = poolRows(6);
        const { listReviews } = await createMemoryContext(rows);

        const first = expectOk(await listReviews.execute(createListInput({ limit: 2 })));
        // pool-2 was approved by someone in between: it is no longer in the pool.
        rows.splice(1, 1);
        const second = expectOk(
            await listReviews.execute(createListInput({ limit: 2, after: first.meta.cursor }))
        );

        expect(listedIds(first)).toEqual(["pool-1", "pool-2"]);
        expect(listedIds(second)).toEqual(["pool-3", "pool-4"]);
    });

    it("resumes after the rows already returned at the cursor's time, and before the rest", async () => {
        const sameTime = poolRows(1)[0].lastChangedOn;
        const rows = ["pool-1", "pool-2", "pool-3"].map(id => {
            return { ...createListedReview({ id, minute: 0 }), lastChangedOn: sameTime };
        });
        const { listReviews } = await createMemoryContext(rows);

        const first = expectOk(await listReviews.execute(createListInput({ limit: 2 })));
        const second = expectOk(
            await listReviews.execute(createListInput({ limit: 2, after: first.meta.cursor }))
        );

        expect(listedIds(first)).toEqual(["pool-1", "pool-2"]);
        expect(decodeReviewListCursor(first.meta.cursor ?? "")).toEqual({
            sort: "lastChangedOn_ASC",
            value: sameTime,
            ids: ["pool-1", "pool-2"]
        });
        expect(listedIds(second)).toEqual(["pool-3"]);
        expect(second.meta).toEqual({ cursor: null, hasMoreItems: false });
    });

    it("skips a listed review that is gone from primary storage (R18)", async () => {
        const { listReviews } = await createMemoryContext(poolRows(3), {
            missingIds: ["pool-2"]
        });

        const result = expectOk(await listReviews.execute(createListInput()));

        expect(listedIds(result)).toEqual(["pool-1", "pool-3"]);
    });

    it("fails with the persistence error when the list or a primary read fails", async () => {
        const listFails = await createMemoryContext(poolRows(3), { failList: true });
        const getFails = await createMemoryContext(poolRows(3), { failGetId: "pool-2" });

        const listed = await listFails.listReviews.execute(createListInput());
        const read = await getFails.listReviews.execute(createListInput());

        expect(listed.error.code).toBe("Workflows/Review/Persistence");
        expect(read.error.code).toBe("Workflows/Review/Persistence");
    });
});
