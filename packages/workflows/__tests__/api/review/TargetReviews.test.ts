import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { createContextHandler } from "~tests/api/__helpers/handler.js";
import { ARTICLE_MODEL } from "~tests/api/__helpers/fixtures.js";
import { createRequestedReview } from "~tests/api/__helpers/fixtures.js";
import { createWorkflowValues } from "~tests/api/__helpers/fixtures.js";
import { editor } from "~tests/api/__helpers/fixtures.js";
import { expectOk } from "~tests/api/__helpers/fixtures.js";
import { requester } from "~tests/api/__helpers/fixtures.js";
import { toSaveData } from "~tests/api/__helpers/fixtures.js";
import { ReviewRepository } from "~/api/domain/review/abstractions/ReviewRepository.js";
import { GetTargetReviewUseCase } from "~/api/features/review/GetTargetReview/index.js";
import { ListTargetReviewsUseCase } from "~/api/features/review/ListTargetReviews/index.js";
import { ListReviewsByTargetsUseCase } from "~/api/features/review/ListReviewsByTargets/index.js";
import { StoreWorkflowUseCase } from "~/api/features/workflow/StoreWorkflow/index.js";
import { ListLatestEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import { DeleteWorkflowUseCase } from "~/api/features/workflow/DeleteWorkflow/index.js";
import { WORKFLOW_MODEL_ID } from "~/api/constants.js";
import { GetBoundWorkflowUseCase } from "~/api/features/workflow/GetBoundWorkflow/index.js";

const LATER = "2026-10-09T11:00:00.000Z";

const createTargetReviews = async () => {
    const { context } = await createContextHandler();
    const repository = context.container.resolve(ReviewRepository);

    expectOk(await repository.create(toSaveData(createRequestedReview({ id: "review-1" }))));
    const cancelled = createRequestedReview({
        id: "review-2",
        targetRevisionId: "article-1#0002"
    });
    expectOk(cancelled.cancel({ actor: requester, now: LATER }));
    expectOk(await repository.create(toSaveData(cancelled)));
    expectOk(
        await repository.create(
            toSaveData(
                createRequestedReview({ id: "review-3", targetRevisionId: "article-2#0001" })
            )
        )
    );

    return {
        getTargetReview: context.container.resolve(GetTargetReviewUseCase),
        listTargetReviews: context.container.resolve(ListTargetReviewsUseCase),
        listReviewsByTargets: context.container.resolve(ListReviewsByTargetsUseCase)
    };
};

describe("Target review queries", () => {
    it("gets the active review of a revision", async () => {
        const { getTargetReview } = await createTargetReviews();

        const active = expectOk(
            await getTargetReview.execute({
                model: ARTICLE_MODEL,
                targetRevisionId: "article-1#0001"
            })
        );

        expect(active?.id).toBe("review-1");
    });

    it("returns null for a revision whose review was cancelled or that has none", async () => {
        const { getTargetReview } = await createTargetReviews();

        const cancelled = expectOk(
            await getTargetReview.execute({
                model: ARTICLE_MODEL,
                targetRevisionId: "article-1#0002"
            })
        );
        const none = expectOk(
            await getTargetReview.execute({
                model: ARTICLE_MODEL,
                targetRevisionId: "article-9#0001"
            })
        );
        const otherModel = expectOk(
            await getTargetReview.execute({ model: "wb.page", targetRevisionId: "article-1#0001" })
        );

        expect(cancelled).toBeNull();
        expect(none).toBeNull();
        expect(otherModel).toBeNull();
    });

    it("lists every review of a target across its revisions, active or not", async () => {
        const { listTargetReviews } = await createTargetReviews();

        const reviews = expectOk(
            await listTargetReviews.execute({ model: ARTICLE_MODEL, targetId: "article-1" })
        );

        expect(reviews.map(review => review.id).sort()).toEqual(["review-1", "review-2"]);
        expect(reviews.find(review => review.id === "review-2")?.isActive).toBe(false);
    });

    it("lists only the reviews of a target in the given state", async () => {
        const { listTargetReviews } = await createTargetReviews();

        const inProgress = expectOk(
            await listTargetReviews.execute({
                model: ARTICLE_MODEL,
                targetId: "article-1",
                state: "inProgress"
            })
        );
        const cancelled = expectOk(
            await listTargetReviews.execute({
                model: ARTICLE_MODEL,
                targetId: "article-1",
                state: "cancelled"
            })
        );

        expect(inProgress.map(review => review.id)).toEqual(["review-1"]);
        expect(cancelled.map(review => review.id)).toEqual(["review-2"]);
    });

    it("lists only the reviews of the given revision of a target", async () => {
        const { listTargetReviews } = await createTargetReviews();

        const revision = expectOk(
            await listTargetReviews.execute({
                model: ARTICLE_MODEL,
                targetId: "article-1",
                targetRevisionId: "article-1#0002"
            })
        );
        const inProgressRevision = expectOk(
            await listTargetReviews.execute({
                model: ARTICLE_MODEL,
                targetId: "article-1",
                targetRevisionId: "article-1#0002",
                state: "inProgress"
            })
        );

        expect(revision.map(review => review.id)).toEqual(["review-2"]);
        expect(inProgressRevision).toEqual([]);
    });

    it("lists the reviews of several targets, every state or only the given one", async () => {
        const { listReviewsByTargets } = await createTargetReviews();
        const targetIds = ["article-1", "article-2"];

        const all = expectOk(
            await listReviewsByTargets.execute({ model: ARTICLE_MODEL, targetIds })
        );
        const inProgress = expectOk(
            await listReviewsByTargets.execute({
                model: ARTICLE_MODEL,
                targetIds,
                state: "inProgress"
            })
        );

        expect(all.map(review => review.id).sort()).toEqual(["review-1", "review-2", "review-3"]);
        expect(inProgress.map(review => review.id).sort()).toEqual(["review-1", "review-3"]);
    });

    it("lists nothing for another model or an unknown target", async () => {
        const { listTargetReviews } = await createTargetReviews();

        const otherModel = expectOk(
            await listTargetReviews.execute({ model: "wb.page", targetId: "article-1" })
        );
        const unknown = expectOk(
            await listTargetReviews.execute({ model: ARTICLE_MODEL, targetId: "article-9" })
        );

        expect(otherModel).toEqual([]);
        expect(unknown).toEqual([]);
    });
});

describe("Bound workflow query", () => {
    it("gets the workflow bound to a namespace, or null", async () => {
        const { context } = await createContextHandler();
        const stored = expectOk(
            await context.container
                .resolve(StoreWorkflowUseCase)
                .execute({ workflow: createWorkflowValues(), actor: editor })
        );
        const getBoundWorkflow = context.container.resolve(GetBoundWorkflowUseCase);

        const bound = expectOk(await getBoundWorkflow.execute({ model: ARTICLE_MODEL }));
        const unbound = expectOk(await getBoundWorkflow.execute({ model: "wb.page" }));

        expect(bound?.id).toBe(stored.id);
        expect(unbound).toBeNull();
    });

    it("reads the workflows once per request, and again after a write or after 5 seconds", async () => {
        let workflowListCalls = 0;
        const { context } = await createContextHandler({
            setup: container => {
                container.registerDecorator(
                    ListLatestEntriesUseCase.createDecorator({
                        decorator: class {
                            constructor(private decoratee: ListLatestEntriesUseCase.Interface) {}
                            async execute(
                                ...args: Parameters<ListLatestEntriesUseCase.Interface["execute"]>
                            ) {
                                if (args[0].modelId === WORKFLOW_MODEL_ID) {
                                    workflowListCalls++;
                                }
                                return this.decoratee.execute(...args);
                            }
                        },
                        dependencies: []
                    })
                );
            }
        });
        const storeWorkflow = context.container.resolve(StoreWorkflowUseCase);
        const deleteWorkflow = context.container.resolve(DeleteWorkflowUseCase);
        const getBoundWorkflow = context.container.resolve(GetBoundWorkflowUseCase);
        expectOk(await storeWorkflow.execute({ workflow: createWorkflowValues(), actor: editor }));
        workflowListCalls = 0;

        await getBoundWorkflow.execute({ model: ARTICLE_MODEL });
        await getBoundWorkflow.execute({ model: "wb.page" });
        await getBoundWorkflow.execute({ model: ARTICLE_MODEL });
        expect(workflowListCalls).toBe(1);

        const pageWorkflow = expectOk(
            await storeWorkflow.execute({
                workflow: createWorkflowValues({ id: "workflow-2", models: ["wb.page"] }),
                actor: editor
            })
        );
        workflowListCalls = 0;
        const afterStore = expectOk(await getBoundWorkflow.execute({ model: "wb.page" }));
        expect(workflowListCalls).toBe(1);
        expect(afterStore?.id).toBe(pageWorkflow.id);

        expectOk(await deleteWorkflow.execute({ id: pageWorkflow.id, actor: editor }));
        const afterDelete = expectOk(await getBoundWorkflow.execute({ model: "wb.page" }));
        expect(afterDelete).toBeNull();

        workflowListCalls = 0;
        const now = Date.now();
        const clock = vi.spyOn(Date, "now").mockReturnValue(now + 6_000);
        await getBoundWorkflow.execute({ model: ARTICLE_MODEL });
        clock.mockRestore();
        expect(workflowListCalls).toBe(1);
    });
});
