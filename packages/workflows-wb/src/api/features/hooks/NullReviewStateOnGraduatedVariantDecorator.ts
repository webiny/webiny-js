import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { UpdateEntrySystemUseCase } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntrySystem/index.js";
import { PageModelProvider } from "@webiny/api-website-builder/domain/page/abstractions.js";
import { GraduateVariantUseCase } from "@webiny/api-website-builder/features/experiments/GraduateVariant/index.js";

interface PageSystemWithWorkflow {
    workflow?: unknown;
}

class NullReviewStateOnGraduatedVariantDecoratorImpl implements GraduateVariantUseCase.Interface {
    public constructor(
        private identityContext: IdentityContext.Interface,
        private pageModelProvider: PageModelProvider.Interface,
        private updateEntrySystem: UpdateEntrySystemUseCase.Interface,
        private logger: Logger.Interface,
        private decoratee: GraduateVariantUseCase.Interface
    ) {}

    public async execute(params: GraduateVariantUseCase.Params): GraduateVariantUseCase.Return {
        const result = await this.decoratee.execute(params);
        if (result.isFail()) {
            return result;
        }
        const page = result.value;
        const system: PageSystemWithWorkflow | undefined = page.system;
        if (!system?.workflow) {
            return result;
        }

        const model = await this.pageModelProvider.get();
        const updated = await this.identityContext.withoutAuthorization(() => {
            return this.updateEntrySystem.execute(model, page.id, { workflow: null });
        });
        if (updated.isFail()) {
            this.logger.error(
                { err: updated.error, pageId: page.id },
                "Could not clear the review state of a graduated variant revision; it keeps the copied state."
            );
            return result;
        }
        const cleared = { ...page.system, workflow: null };
        return Result.ok({ ...page, system: cleared });
    }
}

export const NullReviewStateOnGraduatedVariantDecorator = GraduateVariantUseCase.createDecorator({
    decorator: NullReviewStateOnGraduatedVariantDecoratorImpl,
    dependencies: [IdentityContext, PageModelProvider, UpdateEntrySystemUseCase, Logger]
});
