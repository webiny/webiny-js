import type { CmsTestHandlerParams } from "@webiny/api-headless-cms-testing";
import { StoreWorkflowUseCase } from "~/api/features/workflow/StoreWorkflow/index.js";
import type { RequestReviewUseCase } from "~/api/features/review/RequestReview/index.js";
import { createContextHandler } from "./handler.js";
import { FakeReviewTargetLoader } from "./FakeReviewTargetLoader.js";
import { RecordingReviewTargetSync } from "./RecordingReviewTargetSync.js";
import { recordedSyncs } from "./RecordingReviewTargetSync.js";
import { RecordingEventPublisher } from "./RecordingEventPublisher.js";
import { recordedEvents } from "./RecordingEventPublisher.js";
import { callLog } from "./callLog.js";
import { ARTICLE_MODEL } from "./fixtures.js";
import { createWorkflowValues } from "./fixtures.js";
import { editor } from "./fixtures.js";
import { requester } from "./fixtures.js";

export const createReviewContext = async (params: CmsTestHandlerParams = {}) => {
    const { context } = await createContextHandler({
        ...params,
        setup: async container => {
            container.register(FakeReviewTargetLoader);
            container.register(RecordingReviewTargetSync);
            container.registerDecorator(RecordingEventPublisher);
            await params.setup?.(container);
        }
    });

    const stored = await context.container
        .resolve(StoreWorkflowUseCase)
        .execute({ workflow: createWorkflowValues(), actor: editor });
    if (stored.isFail()) {
        throw stored.error;
    }

    recordedSyncs.length = 0;
    recordedEvents.length = 0;
    callLog.length = 0;

    return {
        context,
        workflow: stored.value
    };
};

export const createRequestInput = (
    overrides: Partial<RequestReviewUseCase.Input> = {}
): RequestReviewUseCase.Input => {
    return {
        model: ARTICLE_MODEL,
        targetId: "article-1",
        targetRevisionId: "article-1#0001",
        picks: [],
        actor: requester,
        ...overrides
    };
};
