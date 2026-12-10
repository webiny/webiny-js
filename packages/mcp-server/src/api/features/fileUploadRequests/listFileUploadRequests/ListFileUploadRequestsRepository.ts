import { Result } from "@webiny/feature/api";
import { ListLatestEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import { FileUploadRequestPersistenceError } from "~/api/domain/errors.js";
import type { FileUploadRequest } from "~/api/domain/FileUploadRequest.js";
import { FileUploadRequestModelProvider } from "../shared/abstractions.js";
import { FileUploadRequestEntryMapper } from "../shared/FileUploadRequestEntryMapper.js";
import { ListFileUploadRequestsRepository as RepositoryAbstraction } from "./abstractions.js";

// Open requests are capped well below this, so one page holds every one that counts.
const LIST_LIMIT = 100;

class ListFileUploadRequestsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private listLatestEntries: ListLatestEntriesUseCase.Interface,
        private modelProvider: FileUploadRequestModelProvider.Interface
    ) {}

    async execute(
        identityId: string
    ): Promise<Result<FileUploadRequest[], RepositoryAbstraction.Error>> {
        const model = await this.modelProvider.get();
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        const result = await this.listLatestEntries.execute(model.value, {
            where: { values: { identityId } },
            limit: LIST_LIMIT
        });
        if (result.isFail()) {
            return Result.fail(FileUploadRequestPersistenceError.from(result.error));
        }

        const requests: FileUploadRequest[] = [];
        for (const entry of result.value.entries) {
            requests.push(FileUploadRequestEntryMapper.toFileUploadRequest(entry));
        }
        return Result.ok(requests);
    }
}

export const ListFileUploadRequestsRepository = RepositoryAbstraction.createImplementation({
    implementation: ListFileUploadRequestsRepositoryImpl,
    dependencies: [ListLatestEntriesUseCase, FileUploadRequestModelProvider]
});
