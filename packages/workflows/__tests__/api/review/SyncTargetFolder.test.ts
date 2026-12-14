import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createContextHandler } from "~tests/api/__helpers/handler.js";
import { RecordingEventPublisher } from "~tests/api/__helpers/RecordingEventPublisher.js";
import { resetRecordedEvents } from "~tests/api/__helpers/RecordingEventPublisher.js";
import { workflowEventTypes } from "~tests/api/__helpers/RecordingEventPublisher.js";
import { RecordingReviewTargetSync } from "~tests/api/__helpers/RecordingReviewTargetSync.js";
import { recordedSyncs } from "~tests/api/__helpers/RecordingReviewTargetSync.js";
import { resetRecordedSyncs } from "~tests/api/__helpers/RecordingReviewTargetSync.js";
import { ARTICLE_MODEL } from "~tests/api/__helpers/fixtures.js";
import { NOW } from "~tests/api/__helpers/fixtures.js";
import { REVIEW_TEAM_ID } from "~tests/api/__helpers/fixtures.js";
import { createRequestedReview } from "~tests/api/__helpers/fixtures.js";
import { createReviewStep } from "~tests/api/__helpers/fixtures.js";
import { createStartedReview } from "~tests/api/__helpers/fixtures.js";
import { createWorkflow } from "~tests/api/__helpers/fixtures.js";
import { expectOk } from "~tests/api/__helpers/fixtures.js";
import { requester } from "~tests/api/__helpers/fixtures.js";
import { reviewer } from "~tests/api/__helpers/fixtures.js";
import { toSaveData } from "~tests/api/__helpers/fixtures.js";
import { ReviewRepository } from "~/api/domain/review/abstractions/ReviewRepository.js";
import { SyncTargetFolderUseCase } from "~/api/features/review/SyncTargetFolder/index.js";

const LATER = "2026-10-09T12:00:00.000Z";

/**
 * article-1#0001: review-1, approved; article-1#0002: review-2, in progress; article-1#0003:
 * review-3, cancelled; article-2#0001: review-4, in progress. All in "folder-1".
 */
const setup = async () => {
    const { context } = await createContextHandler({
        setup: container => {
            container.registerDecorator(RecordingEventPublisher);
            container.register(RecordingReviewTargetSync);
        }
    });
    const reviews = context.container.resolve(ReviewRepository);

    // A one-step workflow, so approving the step approves the review.
    const approved = createStartedReview({
        id: "review-1",
        workflow: createWorkflow({
            steps: [createReviewStep({ id: "legal", title: "Legal review" })]
        })
    });
    expectOk(
        approved.approve({
            stepId: "legal",
            actor: reviewer,
            actorTeamIds: [REVIEW_TEAM_ID],
            comment: null,
            now: LATER
        })
    );
    expectOk(await reviews.create(toSaveData(approved)));
    expectOk(
        await reviews.create(
            toSaveData(
                createRequestedReview({ id: "review-2", targetRevisionId: "article-1#0002" })
            )
        )
    );
    const cancelled = createRequestedReview({
        id: "review-3",
        targetRevisionId: "article-1#0003"
    });
    expectOk(cancelled.cancel({ actor: requester, now: NOW }));
    expectOk(await reviews.create(toSaveData(cancelled)));
    expectOk(
        await reviews.create(
            toSaveData(
                createRequestedReview({ id: "review-4", targetRevisionId: "article-2#0001" })
            )
        )
    );
    resetRecordedEvents();
    resetRecordedSyncs();

    return { reviews, syncTargetFolder: context.container.resolve(SyncTargetFolderUseCase) };
};

describe("SyncTargetFolderUseCase", () => {
    beforeEach(() => {
        resetRecordedEvents();
        resetRecordedSyncs();
    });

    it("writes the new folder into the target's active reviews only", async () => {
        const { reviews, syncTargetFolder } = await setup();
        const before = expectOk(await reviews.get("review-1"));
        expect(before.isActive).toBe(true);
        expect(before.state).toBe("approved");

        const result = expectOk(
            await syncTargetFolder.execute({
                model: ARTICLE_MODEL,
                targetId: "article-1",
                folder: "folder-2",
                folderType: "cms:article"
            })
        );

        expect([...result.updatedReviewIds].sort()).toEqual(["review-1", "review-2"]);
        const approved = expectOk(await reviews.get("review-1"));
        expect(approved.targetContext.folder).toEqual({ id: "folder-2", type: "cms:article" });
        expect(approved.lastChangedOn).toBe(before.lastChangedOn);
        expect(approved.state).toBe("approved");
        const inProgress = expectOk(await reviews.get("review-2"));
        expect(inProgress.targetContext.folder).toEqual({ id: "folder-2", type: "cms:article" });

        // The cancelled review and another target's review keep their folder.
        const cancelled = expectOk(await reviews.get("review-3"));
        expect(cancelled.isActive).toBe(false);
        expect(cancelled.targetContext.folder?.id).toBe("folder-1");
        expect(expectOk(await reviews.get("review-4")).targetContext.folder?.id).toBe("folder-1");

        // Not a review save: no workflows event and no target write.
        expect(workflowEventTypes()).toEqual([]);
        expect(recordedSyncs).toEqual([]);
    });

    it("clears the folder when the target moves to the root", async () => {
        const { reviews, syncTargetFolder } = await setup();

        const result = expectOk(
            await syncTargetFolder.execute({
                model: ARTICLE_MODEL,
                targetId: "article-1",
                folder: null,
                folderType: "cms:article"
            })
        );

        expect([...result.updatedReviewIds].sort()).toEqual(["review-1", "review-2"]);
        expect(expectOk(await reviews.get("review-1")).targetContext.folder).toBeNull();
        expect(expectOk(await reviews.get("review-2")).targetContext.folder).toBeNull();
        expect(expectOk(await reviews.get("review-3")).targetContext.folder?.id).toBe("folder-1");
    });

    it("writes nothing when the folder is unchanged", async () => {
        const { syncTargetFolder } = await setup();

        const result = expectOk(
            await syncTargetFolder.execute({
                model: ARTICLE_MODEL,
                targetId: "article-1",
                folder: "folder-1",
                folderType: "cms:article"
            })
        );

        expect(result.updatedReviewIds).toEqual([]);
    });

    it("finds nothing for a target without reviews", async () => {
        const { syncTargetFolder } = await setup();

        const result = expectOk(
            await syncTargetFolder.execute({
                model: ARTICLE_MODEL,
                targetId: "article-9",
                folder: "folder-2",
                folderType: "cms:article"
            })
        );

        expect(result.updatedReviewIds).toEqual([]);
    });
});
