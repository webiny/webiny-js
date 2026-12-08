import { Result } from "@webiny/feature/api";
import { CreateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/index.js";
import { FilePersistenceError } from "~/domain/file/errors.js";
import type { PendingUpload } from "~/domain/pendingUpload/PendingUpload.js";
import { PendingUploadModelProvider } from "../shared/abstractions.js";
import { PendingUploadEntryMapper } from "../shared/PendingUploadEntryMapper.js";
import { CreatePendingUploadRepository as RepositoryAbstraction } from "./abstractions.js";

class CreatePendingUploadRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private createEntry: CreateEntryUseCase.Interface,
        private modelProvider: PendingUploadModelProvider.Interface
    ) {}

    async execute(upload: PendingUpload): Promise<Result<void, RepositoryAbstraction.Error>> {
        const model = await this.modelProvider.get();
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        // Kept past its expiry, so the user's next upload can delete the bytes it left behind.
        const result = await this.createEntry.execute(model.value, {
            id: upload.id,
            values: PendingUploadEntryMapper.toValues(upload),
            expiresAt: new Date(upload.retainUntil)
        });
        if (result.isFail()) {
            return Result.fail(new FilePersistenceError(result.error));
        }
        return Result.ok();
    }
}

export const CreatePendingUploadRepository = RepositoryAbstraction.createImplementation({
    implementation: CreatePendingUploadRepositoryImpl,
    dependencies: [CreateEntryUseCase, PendingUploadModelProvider]
});
