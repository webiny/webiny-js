import type { CmsModel } from "@webiny/app-headless-cms-common/types/index.js";
import { GetFileModelRepository } from "./abstractions.js";
import { FileModelProvider as Provider } from "./abstractions.js";

class FileModelProviderImpl implements Provider.Interface {
    constructor(private repository: GetFileModelRepository.Interface) {}

    async getModel(): Promise<CmsModel> {
        const result = await this.repository.load();

        // A provider, not a use case: its callers expect a model or a rejection.
        if (result.isFail()) {
            throw result.error;
        }

        return result.value;
    }
}

export const FileModelProvider = Provider.createImplementation({
    implementation: FileModelProviderImpl,
    dependencies: [GetFileModelRepository]
});
