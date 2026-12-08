import { Result } from "@webiny/feature/api";
import { CreateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/index.js";
import { FileUploadRequestPersistenceError } from "~/api/domain/errors.js";
import type { FileUploadRequest } from "~/api/domain/FileUploadRequest.js";
import { FileUploadRequestModelProvider } from "../shared/abstractions.js";
import { FileUploadRequestEntryMapper } from "../shared/FileUploadRequestEntryMapper.js";
import { CreateFileUploadRequestRepository as RepositoryAbstraction } from "./abstractions.js";

class CreateFileUploadRequestRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private createEntry: CreateEntryUseCase.Interface,
        private modelProvider: FileUploadRequestModelProvider.Interface
    ) {}

    async execute(request: FileUploadRequest): Promise<Result<void, RepositoryAbstraction.Error>> {
        const model = await this.modelProvider.get();
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        // Given to the CMS as the entry's `expiresAt`: DynamoDB's TTL deletes it on its own.
        const expiresAt = new Date(request.expiresAt);
        const result = await this.createEntry.execute(model.value, {
            id: request.id,
            values: FileUploadRequestEntryMapper.toValues(request),
            expiresAt
        });
        if (result.isFail()) {
            return Result.fail(FileUploadRequestPersistenceError.from(result.error));
        }
        return Result.ok();
    }
}

export const CreateFileUploadRequestRepository = RepositoryAbstraction.createImplementation({
    implementation: CreateFileUploadRequestRepositoryImpl,
    dependencies: [CreateEntryUseCase, FileUploadRequestModelProvider]
});
