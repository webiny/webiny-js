import { PublishPageUseCase } from "@webiny/api-website-builder/features/pages/PublishPage/index.js";
import { ForcePublishMarkers } from "@webiny/api-headless-cms-workflows/features/publishRule/ForcePublishMarkers/index.js";

/**
 * Opens the forced-publish marker scope around the whole page publish (force publish spec,
 * section 3), so the marker the page publish rule writes in the before-publish handler reaches
 * the page after-publish handler. The page publish runs the CMS publish nested inside; the CMS
 * decorator reuses this scope.
 */
class OpenForcePublishScopeOnPagePublishDecoratorImpl implements PublishPageUseCase.Interface {
    public constructor(
        private forcePublishMarkers: ForcePublishMarkers.Interface,
        private decoratee: PublishPageUseCase.Interface
    ) {}

    public async execute(params: PublishPageUseCase.Params): PublishPageUseCase.Return {
        return this.forcePublishMarkers.run(() => this.decoratee.execute(params));
    }
}

export const OpenForcePublishScopeOnPagePublishDecorator = PublishPageUseCase.createDecorator({
    decorator: OpenForcePublishScopeOnPagePublishDecoratorImpl,
    dependencies: [ForcePublishMarkers]
});
