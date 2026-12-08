import { type IPublishEntryUseCaseOptions } from "@webiny/api-headless-cms/features/contentEntry/PublishEntry/abstractions.js";
import { PublishEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/PublishEntry/abstractions.js";
import type { CmsEntryValues } from "@webiny/api-headless-cms/types/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import { ForcePublishMarkers } from "~/features/publishRule/ForcePublishMarkers/index.js";

/**
 * Opens the forced-publish marker scope around the whole publish (force publish spec, section 3),
 * so the marker the publish rule writes in the before-publish handler reaches the after-publish
 * handlers. An open scope (a nested publish) is reused.
 */
class OpenForcePublishScopeOnPublishDecoratorImpl implements PublishEntryUseCase.Interface {
    public constructor(
        private forcePublishMarkers: ForcePublishMarkers.Interface,
        private decoratee: PublishEntryUseCase.Interface
    ) {}

    public async execute<T extends CmsEntryValues = CmsEntryValues>(
        model: CmsModel,
        id: string,
        options?: IPublishEntryUseCaseOptions<T>
    ): PublishEntryUseCase.Return<T> {
        return this.forcePublishMarkers.run(() => this.decoratee.execute<T>(model, id, options));
    }
}

export const OpenForcePublishScopeOnPublishDecorator = PublishEntryUseCase.createDecorator({
    decorator: OpenForcePublishScopeOnPublishDecoratorImpl,
    dependencies: [ForcePublishMarkers]
});
