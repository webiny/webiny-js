import type { Result } from "@webiny/feature/api";
import type { NavigationCmsEntry } from "~/api/domain/NavigationCmsEntry.js";
import { GetPreviewCmsEntryRepository } from "./abstractions/index.js";
import { GetPreviewCmsEntryUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import type { GetPreviewCmsEntryParams } from "./abstractions/index.js";

class GetPreviewCmsEntryUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: GetPreviewCmsEntryRepository.Interface) {}

    async execute(
        params: GetPreviewCmsEntryParams
    ): Promise<Result<NavigationCmsEntry | null, UseCaseAbstraction.Error>> {
        return this.repository.execute(params);
    }
}

export const GetPreviewCmsEntryUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetPreviewCmsEntryUseCaseImpl,
    dependencies: [GetPreviewCmsEntryRepository]
});
