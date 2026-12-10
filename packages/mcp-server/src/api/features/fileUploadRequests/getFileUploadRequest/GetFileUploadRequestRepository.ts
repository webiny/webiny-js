import { Result } from "@webiny/feature/api";
import { GetEntryByIdUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetEntryById/index.js";
import { FileUploadRequestNotFoundError } from "~/api/domain/errors.js";
import { FileUploadRequestPersistenceError } from "~/api/domain/errors.js";
import type { FileUploadRequest } from "~/api/domain/FileUploadRequest.js";
import { FileUploadRequestModelProvider } from "../shared/abstractions.js";
import { FileUploadRequestEntryMapper } from "../shared/FileUploadRequestEntryMapper.js";
import { GetFileUploadRequestRepository as RepositoryAbstraction } from "./abstractions.js";

class GetFileUploadRequestRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private getEntryById: GetEntryByIdUseCase.Interface,
        private modelProvider: FileUploadRequestModelProvider.Interface
    ) {}

    async execute(id: string): Promise<Result<FileUploadRequest, RepositoryAbstraction.Error>> {
        const model = await this.modelProvider.get();
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        // An upload request has one revision.
        const result = await this.getEntryById.execute(model.value, `${id}#0001`);
        if (result.isFail()) {
            if (result.error.code === "Cms/Entry/NotFound") {
                return Result.fail(new FileUploadRequestNotFoundError(id));
            }
            return Result.fail(FileUploadRequestPersistenceError.from(result.error));
        }
        return Result.ok(FileUploadRequestEntryMapper.toFileUploadRequest(result.value));
    }
}

export const GetFileUploadRequestRepository = RepositoryAbstraction.createImplementation({
    implementation: GetFileUploadRequestRepositoryImpl,
    dependencies: [GetEntryByIdUseCase, FileUploadRequestModelProvider]
});
