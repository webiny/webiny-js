import { CMS_MODEL_PUBLISHING_DISABLED_TAG } from "@webiny/app-headless-cms-common";
import { isSingletonModel } from "@webiny/app-headless-cms-common";
import type { CmsModel } from "@webiny/app-headless-cms-common/types/index.js";

export class ReviewableModel {
    private constructor(private readonly tags: string[]) {}

    static from(model: Partial<Pick<CmsModel, "tags">>): ReviewableModel {
        return new ReviewableModel(model.tags ?? []);
    }

    isReviewable(): boolean {
        if (isSingletonModel({ tags: this.tags })) {
            return false;
        }
        return !this.tags.includes(CMS_MODEL_PUBLISHING_DISABLED_TAG);
    }
}
