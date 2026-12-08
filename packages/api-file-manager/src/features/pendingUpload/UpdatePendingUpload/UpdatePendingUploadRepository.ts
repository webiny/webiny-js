import { Result } from "@webiny/feature/api";
import { UpdateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import { FilePersistenceError } from "~/domain/file/errors.js";
import type { PendingUpload } from "~/domain/pendingUpload/PendingUpload.js";
import { PendingUploadModelProvider } from "../shared/abstractions.js";
import { PendingUploadEntryMapper } from "../shared/PendingUploadEntryMapper.js";
import { UpdatePendingUploadRepository as RepositoryAbstraction } from "./abstractions.js";

class UpdatePendingUploadRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private updateEntry: UpdateEntryUseCase.Interface,
        private modelProvider: PendingUploadModelProvider.Interface
    ) {}

    async execute(upload: PendingUpload): Promise<Result<void, RepositoryAbstraction.Error>> {
        const model = await this.modelProvider.get();
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        // A pending upload has one revision. Leaving `expiresAt` out keeps the stored one.
        const result = await this.updateEntry.execute(model.value, `${upload.id}#0001`, {
            values: PendingUploadEntryMapper.toValues(upload)
        });
        if (result.isFail()) {
            return Result.fail(new FilePersistenceError(result.error));
        }
        return Result.ok();
    }
}

export const UpdatePendingUploadRepository = RepositoryAbstraction.createImplementation({
    implementation: UpdatePendingUploadRepositoryImpl,
    dependencies: [UpdateEntryUseCase, PendingUploadModelProvider]
});
