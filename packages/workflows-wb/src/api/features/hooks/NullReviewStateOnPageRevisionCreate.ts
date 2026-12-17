import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { UpdateEntrySystemUseCase } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntrySystem/index.js";
import { PageModelProvider } from "@webiny/api-website-builder/domain/page/abstractions.js";
import { PageAfterCreateRevisionFromEventHandler } from "@webiny/api-website-builder/features/pages/CreatePageRevisionFrom/index.js";

interface PageSystemWithWorkflow {
    workflow?: unknown;
}

class NullReviewStateOnPageRevisionCreateImpl
    implements PageAfterCreateRevisionFromEventHandler.Interface
{
    public constructor(
        private identityContext: IdentityContext.Interface,
        private pageModelProvider: PageModelProvider.Interface,
        private updateEntrySystem: UpdateEntrySystemUseCase.Interface,
        private logger: Logger.Interface
    ) {}

    public async handle(event: PageAfterCreateRevisionFromEventHandler.Event): Promise<void> {
        const { page } = event.payload;
        const system: PageSystemWithWorkflow | undefined = page.system;
        if (!system?.workflow) {
            return;
        }

        const model = await this.pageModelProvider.get();
        const updated = await this.identityContext.withoutAuthorization(() => {
            return this.updateEntrySystem.execute(model, page.id, { workflow: null });
        });
        if (updated.isFail()) {
            this.logger.error(
                { err: updated.error, pageId: page.id },
                "Could not clear the review state of a new page revision; it keeps the copied state."
            );
            return;
        }
        const cleared = { ...page.system, workflow: null };
        page.system = cleared;
    }
}

export const NullReviewStateOnPageRevisionCreate =
    PageAfterCreateRevisionFromEventHandler.createImplementation({
        implementation: NullReviewStateOnPageRevisionCreateImpl,
        dependencies: [IdentityContext, PageModelProvider, UpdateEntrySystemUseCase, Logger]
    });
