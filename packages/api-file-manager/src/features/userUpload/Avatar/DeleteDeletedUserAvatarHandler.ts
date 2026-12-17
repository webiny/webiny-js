import { UserAfterDeleteEventHandler } from "@webiny/api-core/features/users/DeleteUser/index.js";
import { FindUserRecordsUseCase } from "@webiny/api-core/features/users/FindUserRecords/index.js";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { UploadedAvatar } from "~/domain/userUpload/UploadedAvatar.js";
import { DeletePermanentUserUploadUseCase } from "~/features/userUpload/DeletePermanentUserUpload/index.js";

/**
 * When a user is deleted, deletes their uploaded avatar, by the same rule as a replaced one: only a
 * file the user or the person deleting them uploaded, and only when the user's record in another
 * tenant does not still show it.
 */
class DeleteDeletedUserAvatarHandlerImpl implements UserAfterDeleteEventHandler.Interface {
    constructor(
        private identityContext: IdentityContext.Interface,
        private findUserRecords: FindUserRecordsUseCase.Interface,
        private deleteUpload: DeletePermanentUserUploadUseCase.Interface,
        private logger: Logger.Interface
    ) {}

    async handle(event: UserAfterDeleteEventHandler.Event): Promise<void> {
        const { user } = event.payload;
        const avatar = UploadedAvatar.from(user.avatar);
        if (!avatar) {
            return;
        }

        const identity = this.identityContext.getIdentity();
        const uploaders = [user.id, identity.id];
        if (!avatar.isUploadedByAnyOf(uploaders)) {
            return;
        }

        const records = await this.findUserRecords.execute(user.id);
        if (records.isFail()) {
            this.logger.error(
                { error: records.error },
                `Could not check whether the avatar "${avatar.key}" of the deleted user "${user.id}" is used in another tenant. The file is kept.`
            );
            return;
        }
        if (avatar.isUsedOutside(user.tenant, records.value)) {
            return;
        }

        const deleted = await this.deleteUpload.execute(avatar.key);
        if (deleted.isFail()) {
            this.logger.error(
                { error: deleted.error },
                `Could not delete the avatar "${avatar.key}" of the deleted user "${user.id}".`
            );
        }
    }
}

export const DeleteDeletedUserAvatarHandler = UserAfterDeleteEventHandler.createImplementation({
    implementation: DeleteDeletedUserAvatarHandlerImpl,
    dependencies: [
        IdentityContext,
        FindUserRecordsUseCase,
        DeletePermanentUserUploadUseCase,
        Logger
    ]
});
