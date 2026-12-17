import { UserAfterUpdateEventHandler } from "@webiny/api-core/features/users/UpdateUser/index.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { UploadedAvatar } from "~/domain/userUpload/UploadedAvatar.js";
import { DeleteUnusedAvatarUseCase } from "./DeleteUnusedAvatar/index.js";

// A failed delete leaves a stray file, never a broken avatar, so it is logged and not thrown.
class DeleteReplacedAvatarHandlerImpl implements UserAfterUpdateEventHandler.Interface {
    constructor(
        private deleteUnusedAvatar: DeleteUnusedAvatarUseCase.Interface,
        private logger: Logger.Interface
    ) {}

    async handle(event: UserAfterUpdateEventHandler.Event): Promise<void> {
        const { originalUser, updatedUser } = event.payload;
        const oldAvatar = UploadedAvatar.from(originalUser.avatar);
        if (!oldAvatar || oldAvatar.key === updatedUser.avatar?.id) {
            return;
        }

        const deleted = await this.deleteUnusedAvatar.execute({
            user: originalUser,
            avatar: oldAvatar
        });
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
    dependencies: [DeleteUnusedAvatarUseCase, Logger]
});
