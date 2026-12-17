import { UserAfterUpdateEventHandler } from "@webiny/api-core/features/users/UpdateUser/index.js";
import { FindUserRecordsUseCase } from "@webiny/api-core/features/users/FindUserRecords/index.js";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { UploadedAvatar } from "~/domain/userUpload/UploadedAvatar.js";
import { DeletePermanentUserUploadUseCase } from "~/features/userUpload/DeletePermanentUserUpload/index.js";

/**
 * When a user's avatar is replaced or removed, deletes the old file and its delivery metadata, if
 * it was an uploaded avatar. An avatar picked from File Manager is a File Manager file, and is left
 * alone.
 *
 * Only a file the user or the person saving uploaded is deleted. An admin who uploads an avatar for
 * someone else is its owner, and can replace it later; a key someone copied into their own avatar
 * is left alone. A file the user's record in another tenant still shows is left alone too. A failed
 * delete leaves a stray file, never a broken avatar, so it is logged and not thrown.
 */
class DeleteReplacedAvatarHandlerImpl implements UserAfterUpdateEventHandler.Interface {
    constructor(
        private identityContext: IdentityContext.Interface,
        private findUserRecords: FindUserRecordsUseCase.Interface,
        private deleteUpload: DeletePermanentUserUploadUseCase.Interface,
        private logger: Logger.Interface
    ) {}

    async handle(event: UserAfterUpdateEventHandler.Event): Promise<void> {
        const { originalUser, updatedUser } = event.payload;
        const oldAvatar = UploadedAvatar.from(originalUser.avatar);
        if (!oldAvatar || oldAvatar.key === updatedUser.avatar?.id) {
            return;
        }

        const identity = this.identityContext.getIdentity();
        const uploaders = [originalUser.id, identity.id];
        if (!oldAvatar.isUploadedByAnyOf(uploaders)) {
            return;
        }

        const records = await this.findUserRecords.execute(originalUser.id);
        if (records.isFail()) {
            this.logger.error(
                { error: records.error },
                `Could not check whether the replaced avatar "${oldAvatar.key}" of user "${updatedUser.id}" is used in another tenant. The file is kept.`
            );
            return;
        }
        if (oldAvatar.isUsedOutside(originalUser.tenant, records.value)) {
            return;
        }

        const deleted = await this.deleteUpload.execute(oldAvatar.key);
        if (deleted.isFail()) {
            this.logger.error(
                { error: deleted.error },
                `Could not delete the replaced avatar "${oldAvatar.key}" of user "${updatedUser.id}".`
            );
        }
    }
}

export const DeleteReplacedAvatarHandler = UserAfterUpdateEventHandler.createImplementation({
    implementation: DeleteReplacedAvatarHandlerImpl,
    dependencies: [
        IdentityContext,
        FindUserRecordsUseCase,
        DeletePermanentUserUploadUseCase,
        Logger
    ]
});
