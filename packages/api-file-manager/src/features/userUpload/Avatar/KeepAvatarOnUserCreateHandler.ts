import { UserBeforeCreateEventHandler } from "@webiny/api-core/features/users/CreateUser/index.js";
import { UploadedAvatarKeeper } from "./UploadedAvatarKeeper/abstractions.js";

class KeepAvatarOnUserCreateHandlerImpl implements UserBeforeCreateEventHandler.Interface {
    constructor(private keeper: UploadedAvatarKeeper.Interface) {}

    async handle(event: UserBeforeCreateEventHandler.Event): Promise<void> {
        const { user } = event.payload;
        user.avatar = await this.keeper.keep(user.avatar, user.id);
    }
}

export const KeepAvatarOnUserCreateHandler = UserBeforeCreateEventHandler.createImplementation({
    implementation: KeepAvatarOnUserCreateHandlerImpl,
    dependencies: [UploadedAvatarKeeper]
});
