import { Result } from "@webiny/feature/api";
import { UserUploadNotFoundError } from "~/domain/userUpload/errors.js";
import { UserUploadFolder } from "~/domain/userUpload/UserUploadFolder.js";
import { FileContentsStorage } from "~/features/file/FileContentsStorage/index.js";
import { UserUploadDeliveryMetadata } from "~/features/userUpload/DeliveryMetadata/abstractions.js";
import { DeletePermanentUserUploadUseCase as Abstraction } from "./abstractions.js";

class DeletePermanentUserUploadUseCaseImpl implements Abstraction.Interface {
    constructor(
        private storage: FileContentsStorage.Interface,
        private deliveryMetadata: UserUploadDeliveryMetadata.Interface
    ) {}

    async execute(key: string): Abstraction.Return {
        const folder = UserUploadFolder.permanentFileFolder(key);
        const fileId = UserUploadFolder.permanentFileId(key);
        if (!folder || !fileId) {
            const error = new UserUploadNotFoundError(key);
            return Result.fail(error);
        }

        const stored = await this.deliveryMetadata.isStoredFor(key);
        if (stored.isFail()) {
            return Result.fail(stored.error);
        }
        if (!stored.value) {
            const error = new UserUploadNotFoundError(key);
            return Result.fail(error);
        }

        const deleted = await this.storage.deletePrefix(folder);
        if (deleted.isFail()) {
            return Result.fail(deleted.error);
        }

        // Without the file, its delivery metadata only points at nothing.
        return this.deliveryMetadata.delete(fileId);
    }
}

export const DeletePermanentUserUploadUseCaseImplementation = Abstraction.createImplementation({
    implementation: DeletePermanentUserUploadUseCaseImpl,
    dependencies: [FileContentsStorage, UserUploadDeliveryMetadata]
});
