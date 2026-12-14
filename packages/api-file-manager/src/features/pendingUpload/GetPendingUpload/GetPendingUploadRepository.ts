import { Result } from "@webiny/feature/api";
import { GetEntryByIdUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetEntryById/index.js";
import { FilePersistenceError } from "~/domain/file/errors.js";
import { PendingUploadNotFoundError } from "~/domain/file/errors.js";
import type { PendingUpload } from "~/domain/pendingUpload/PendingUpload.js";
import { PendingUploadModelProvider } from "../shared/abstractions.js";
import { PendingUploadEntryMapper } from "../shared/PendingUploadEntryMapper.js";
import { GetPendingUploadRepository as RepositoryAbstraction } from "./abstractions.js";

class GetPendingUploadRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private getEntryById: GetEntryByIdUseCase.Interface,
        private modelProvider: PendingUploadModelProvider.Interface
    ) {}

    async execute(id: string): Promise<Result<PendingUpload, RepositoryAbstraction.Error>> {
        const model = await this.modelProvider.get();
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        // A pending upload has one revision.
        const result = await this.getEntryById.execute(model.value, `${id}#0001`);
        if (result.isFail()) {
            if (result.error.code === "Cms/Entry/NotFound") {
                return Result.fail(new PendingUploadNotFoundError(id));
            }
            return Result.fail(new FilePersistenceError(result.error));
        }
        return Result.ok(PendingUploadEntryMapper.toPendingUpload(result.value));
    }
}

export const GetPendingUploadRepository = RepositoryAbstraction.createImplementation({
    implementation: GetPendingUploadRepositoryImpl,
    dependencies: [GetEntryByIdUseCase, PendingUploadModelProvider]
});
