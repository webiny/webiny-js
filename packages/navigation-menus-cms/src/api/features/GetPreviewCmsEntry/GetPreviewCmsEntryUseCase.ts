import type { Result } from "@webiny/feature/api";
import type { NavigationCmsEntry } from "~/api/domain/NavigationCmsEntry.js";
import { GetPreviewCmsEntryRepository } from "./abstractions.js";
import { GetPreviewCmsEntryUseCase as UseCaseAbstraction } from "./abstractions.js";
import type { GetPreviewCmsEntryParams } from "./abstractions.js";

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
