import type { CmsContentEntry } from "@webiny/app-headless-cms-common/types/index.js";
import type { CmsModel } from "@webiny/app-headless-cms-common/types/index.js";
import type { IReviewContentReloader } from "@webiny/workflows/admin/review/content/IReviewContentReloader.js";
import type { IReviewUnsavedChanges } from "@webiny/workflows/admin/review/content/IReviewUnsavedChanges.js";
import type { TargetReviewInitParams } from "@webiny/workflows/admin/review/presentation/targetReview/abstractions.js";
import type { TargetReviewContext } from "@webiny/workflows/admin/review/presentation/targetReview/abstractions.js";
import type { ICmsEntryMetaWithReview } from "~/admin/types.js";
import { CmsNamespace } from "~/shared/CmsNamespace.js";

export interface CmsEntryReviewInitInput {
    model: CmsModel;
    entry: CmsContentEntry;
    canRequest: boolean;
    contentReloader: IReviewContentReloader;
    unsavedChanges: IReviewUnsavedChanges;
}

export class CmsEntryReviewContext {
    static initParams(input: CmsEntryReviewInitInput): TargetReviewInitParams {
        const { model, entry, canRequest, contentReloader, unsavedChanges } = input;
        const context = CmsEntryReviewContext.of(model, entry, canRequest);

        const params: TargetReviewInitParams = {
            ...context,
            target: {
                namespace: CmsNamespace.fromModelId(model.modelId).toString(),
                targetRevisionId: entry.id
            },
            contentReloader,
            unsavedChanges
        };

        // Not selected leaves it unset; a selected entry with no stored review reads as `null`.
        const meta: ICmsEntryMetaWithReview = entry.meta;
        if (meta.system !== undefined) {
            params.storedWorkflow = meta.system?.workflow ?? null;
        }

        return params;
    }

    static of(model: CmsModel, entry: CmsContentEntry, canRequest: boolean): TargetReviewContext {
        return {
            canRequest,
            isPublished: entry.meta?.status === "published",
            // A revision published before and not published now (R226): it was reviewed before.
            isUnpublished: entry.meta?.status === "unpublished"
        };
    }
}
