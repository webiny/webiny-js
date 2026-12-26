import { Result } from "@webiny/feature/api";
import { UpdateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import { FileUploadRequestPersistenceError } from "~/api/domain/errors.js";
import type { FileUploadRequest } from "~/api/domain/FileUploadRequest.js";
import { FileUploadRequestModelProvider } from "../shared/abstractions.js";
import { FileUploadRequestEntryMapper } from "../shared/FileUploadRequestEntryMapper.js";
import { UpdateFileUploadRequestRepository as RepositoryAbstraction } from "./abstractions.js";

class UpdateFileUploadRequestRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private updateEntry: UpdateEntryUseCase.Interface,
        private modelProvider: FileUploadRequestModelProvider.Interface
    ) {}

    async execute(request: FileUploadRequest): Promise<Result<void, RepositoryAbstraction.Error>> {
        const model = await this.modelProvider.get();
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        const result = await this.updateEntry.execute(model.value, `${request.id}#0001`, {
            values: FileUploadRequestEntryMapper.toValues(request)
        });
        if (result.isFail()) {
            return Result.fail(FileUploadRequestPersistenceError.from(result.error));
        }
        return Result.ok();
    }
}

export const UpdateFileUploadRequestRepository = RepositoryAbstraction.createImplementation({
    implementation: UpdateFileUploadRequestRepositoryImpl,
    dependencies: [UpdateEntryUseCase, FileUploadRequestModelProvider]
});
