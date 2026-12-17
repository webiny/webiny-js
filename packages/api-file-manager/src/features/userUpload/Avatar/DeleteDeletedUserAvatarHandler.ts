import { UserAfterDeleteEventHandler } from "@webiny/api-core/features/users/DeleteUser/index.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { UploadedAvatar } from "~/domain/userUpload/UploadedAvatar.js";
import { DeleteUnusedAvatarUseCase } from "./DeleteUnusedAvatar/index.js";

class DeleteDeletedUserAvatarHandlerImpl implements UserAfterDeleteEventHandler.Interface {
    constructor(
        private deleteUnusedAvatar: DeleteUnusedAvatarUseCase.Interface,
        private logger: Logger.Interface
    ) {}

    async handle(event: UserAfterDeleteEventHandler.Event): Promise<void> {
        const { user } = event.payload;
        const avatar = UploadedAvatar.from(user.avatar);
        if (!avatar) {
            return;
        }

        const deleted = await this.deleteUnusedAvatar.execute({ user, avatar });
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
    dependencies: [DeleteUnusedAvatarUseCase, Logger]
});
