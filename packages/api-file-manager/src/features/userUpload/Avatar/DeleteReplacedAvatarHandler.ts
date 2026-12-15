import { UserAfterUpdateEventHandler } from "@webiny/api-core/features/users/UpdateUser/index.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { FileContentsStorage } from "~/features/file/FileContentsStorage/index.js";
import { UserUploadFolder } from "~/domain/userUpload/UserUploadFolder.js";
import { UserUploadDeliveryMetadata } from "~/features/userUpload/DeliveryMetadata/abstractions.js";
import { AVATAR_UPLOAD_PURPOSE } from "./AvatarUploadPurpose.js";

const avatarKeyOf = (avatar: { id?: string } | null | undefined): string | null => {
    const key = avatar?.id;
    if (!key || !UserUploadFolder.isPermanentKeyFor(key, AVATAR_UPLOAD_PURPOSE)) {
        return null;
    }
    return key;
};

/**
 * When a user's avatar is replaced or removed, deletes the old file and its delivery metadata, if
 * it was an uploaded avatar. An avatar picked from File Manager is a File Manager file, and is left
 * alone.
 *
 * An uploaded avatar's id is its key, and nothing else points to that key, so deleting it is safe.
 * A failed delete leaves a stray file, never a broken avatar, so it is logged and not thrown.
 */
class DeleteReplacedAvatarHandlerImpl implements UserAfterUpdateEventHandler.Interface {
    constructor(
        private storage: FileContentsStorage.Interface,
        private deliveryMetadata: UserUploadDeliveryMetadata.Interface,
        private logger: Logger.Interface
    ) {}

    async handle(event: UserAfterUpdateEventHandler.Event): Promise<void> {
        const { originalUser, updatedUser } = event.payload;
        const oldKey = avatarKeyOf(originalUser.avatar);
        if (!oldKey || oldKey === updatedUser.avatar?.id) {
            return;
        }

        const folder = UserUploadFolder.permanentFileFolder(oldKey);
        const fileId = UserUploadFolder.permanentFileId(oldKey);
        if (!folder || !fileId) {
            return;
        }

        // The whole folder: asset delivery keeps resized copies of the image beside the file.
        const deleted = await this.storage.deletePrefix(folder);
        if (deleted.isFail()) {
            this.logger.error(
                { error: deleted.error },
                `Could not delete the replaced avatar "${oldKey}" of user "${updatedUser.id}".`
            );
            return;
        }

        // Without the file, its delivery metadata only points at nothing.
        const unregistered = await this.deliveryMetadata.delete(fileId);
        if (unregistered.isFail()) {
            this.logger.error(
                { error: unregistered.error },
                `Could not delete the delivery metadata of the replaced avatar "${oldKey}".`
            );
        }
    }
}

export const DeleteReplacedAvatarHandler = UserAfterUpdateEventHandler.createImplementation({
    implementation: DeleteReplacedAvatarHandlerImpl,
    dependencies: [FileContentsStorage, UserUploadDeliveryMetadata, Logger]
});
