import { UserBeforeUpdateEventHandler } from "@webiny/api-core/features/users/UpdateUser/index.js";
import { UploadedAvatarKeeper } from "./UploadedAvatarKeeper/abstractions.js";

class KeepAvatarOnUserUpdateHandlerImpl implements UserBeforeUpdateEventHandler.Interface {
    constructor(private keeper: UploadedAvatarKeeper.Interface) {}

    async handle(event: UserBeforeUpdateEventHandler.Event): Promise<void> {
        const { user, updateData } = event.payload;
        if (!("avatar" in updateData)) {
            return;
        }
        updateData.avatar = await this.keeper.keep(updateData.avatar, user.id);
    }
}

export const KeepAvatarOnUserUpdateHandler = UserBeforeUpdateEventHandler.createImplementation({
    implementation: KeepAvatarOnUserUpdateHandlerImpl,
    dependencies: [UploadedAvatarKeeper]
});
