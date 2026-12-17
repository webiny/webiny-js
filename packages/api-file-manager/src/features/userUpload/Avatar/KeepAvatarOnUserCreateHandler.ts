import { UserBeforeCreateEventHandler } from "@webiny/api-core/features/users/CreateUser/index.js";
import { MakeUserUploadPermanentUseCase } from "~/features/userUpload/MakeUserUploadPermanent/index.js";
import { keepUploadedAvatar } from "./keepUploadedAvatar.js";

// Makes an avatar uploaded for a new user permanent, before the user is stored.
class KeepAvatarOnUserCreateHandlerImpl implements UserBeforeCreateEventHandler.Interface {
    constructor(private makePermanent: MakeUserUploadPermanentUseCase.Interface) {}

    async handle(event: UserBeforeCreateEventHandler.Event): Promise<void> {
        const { user } = event.payload;
        user.avatar = await keepUploadedAvatar(user.avatar, this.makePermanent);
    }
}

export const KeepAvatarOnUserCreateHandler = UserBeforeCreateEventHandler.createImplementation({
    implementation: KeepAvatarOnUserCreateHandlerImpl,
    dependencies: [MakeUserUploadPermanentUseCase]
});
