import { PublishPageUseCase } from "@webiny/api-website-builder/features/pages/PublishPage/index.js";
import { ForcePublishMarkers } from "@webiny/workflows/api/features/publishRule/ForcePublishMarkers/index.js";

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
