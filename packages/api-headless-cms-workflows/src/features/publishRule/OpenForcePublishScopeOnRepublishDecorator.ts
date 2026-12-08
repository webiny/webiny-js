import { RepublishEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/RepublishEntry/index.js";
import type { CmsEntryValues } from "@webiny/api-headless-cms/types/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import { ForcePublishMarkers } from "~/features/publishRule/ForcePublishMarkers/index.js";

/**
 * Opens the forced-publish marker scope around the whole republish (force publish spec, section 3),
 * so the marker the publish rule writes in the before-republish handler reaches the after-republish
 * handlers. An open scope is reused.
 */
class OpenForcePublishScopeOnRepublishDecoratorImpl implements RepublishEntryUseCase.Interface {
    public constructor(
        private forcePublishMarkers: ForcePublishMarkers.Interface,
        private decoratee: RepublishEntryUseCase.Interface
    ) {}

    public async execute<T extends CmsEntryValues = CmsEntryValues>(
        model: CmsModel,
        id: string
    ): RepublishEntryUseCase.Return<T> {
        return this.forcePublishMarkers.run(() => this.decoratee.execute<T>(model, id));
    }
}

export const OpenForcePublishScopeOnRepublishDecorator = RepublishEntryUseCase.createDecorator({
    decorator: OpenForcePublishScopeOnRepublishDecoratorImpl,
    dependencies: [ForcePublishMarkers]
});
