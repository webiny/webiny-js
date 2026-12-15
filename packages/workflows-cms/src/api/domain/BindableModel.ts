import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import {
    CMS_MODEL_PUBLISHING_DISABLED_TAG,
    isSingletonModel
} from "@webiny/api-headless-cms/exports/api/cms/model.js";

export type BindableModelProblem = "private" | "singleton" | "unpublishable";

/*
 * A model a workflow can be bound to: public, not a singleton, and publishable. Readability comes from
 * `ListModelsUseCase`, which returns only models the identity can read.
 */
export class BindableModel {
    private constructor(private readonly model: Pick<CmsModel, "isPrivate" | "tags">) {}

    static from(model: Pick<CmsModel, "isPrivate" | "tags">): BindableModel {
        return new BindableModel(model);
    }

    // The first failed condition, in the order the binding check reports them.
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
