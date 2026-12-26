import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { UpdateEntrySystemUseCase } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntrySystem/index.js";
import { ReviewTargetSync } from "@webiny/workflows/api/features/review/ReviewTargetSync/index.js";
import { CmsNamespace } from "~/shared/CmsNamespace.js";

class CmsEntryReviewTargetSyncImpl implements ReviewTargetSync.Interface {
    public constructor(
        private identityContext: IdentityContext.Interface,
        private getModel: GetModelUseCase.Interface,
        private updateEntrySystem: UpdateEntrySystemUseCase.Interface
    ) {}

    public canSync(model: string): boolean {
        return CmsNamespace.parse(model) !== null;
    }

    public async sync(params: ReviewTargetSync.Params): ReviewTargetSync.Return {
        const modelId = CmsNamespace.parse(params.review.model)?.modelId ?? null;
        if (!modelId) {
            return Result.fail(
                new Error(`"${params.review.model}" is not a CMS review namespace.`)
            );
        }

        try {
            const model = await this.getModel.execute(modelId);
            if (model.isFail()) {
                return Result.fail(model.error);
            }

            const updated = await this.identityContext.withoutAuthorization(() => {
                return this.updateEntrySystem.execute(model.value, params.review.targetRevisionId, {
                    workflow: params.systemWorkflow
                });
            });
            if (updated.isFail()) {
                return Result.fail(updated.error);
            }
            return Result.ok();
        } catch (error) {
            return Result.fail(error instanceof Error ? error : new Error(String(error)));
        }
    }
}

export const CmsEntryReviewTargetSync = ReviewTargetSync.createImplementation({
    implementation: CmsEntryReviewTargetSyncImpl,
    dependencies: [IdentityContext, GetModelUseCase, UpdateEntrySystemUseCase]
});
