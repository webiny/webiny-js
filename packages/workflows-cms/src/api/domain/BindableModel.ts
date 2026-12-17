import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import { CMS_MODEL_PUBLISHING_DISABLED_TAG } from "@webiny/api-headless-cms/exports/api/cms/model.js";
import { isSingletonModel } from "@webiny/api-headless-cms/exports/api/cms/model.js";

export type BindableModelProblem = "private" | "singleton" | "unpublishable";

export class BindableModel {
    private constructor(private readonly model: Pick<CmsModel, "isPrivate" | "tags">) {}

    static from(model: Pick<CmsModel, "isPrivate" | "tags">): BindableModel {
        return new BindableModel(model);
    }

    problem(): BindableModelProblem | null {
        if (this.model.isPrivate) {
            return "private";
        }
        if (isSingletonModel(this.model)) {
            return "singleton";
        }
        const tags = this.model.tags ?? [];
        if (tags.includes(CMS_MODEL_PUBLISHING_DISABLED_TAG)) {
            return "unpublishable";
        }
        return null;
    }

    isBindable(): boolean {
        return this.problem() === null;
    }
}
