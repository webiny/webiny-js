import { UserBeforeUpdateEventHandler } from "@webiny/api-core/features/users/UpdateUser/index.js";
import { MakeUserUploadPermanentUseCase } from "~/features/userUpload/MakeUserUploadPermanent/index.js";
import { keepUploadedAvatar } from "./keepUploadedAvatar.js";

/*
 * Makes a newly uploaded avatar permanent, before the user is stored. The avatar it replaces is
 * deleted after the update, by `DeleteReplacedAvatarHandler`.
 */
class KeepAvatarOnUserUpdateHandlerImpl implements UserBeforeUpdateEventHandler.Interface {
    constructor(private makePermanent: MakeUserUploadPermanentUseCase.Interface) {}

    async handle(event: UserBeforeUpdateEventHandler.Event): Promise<void> {
        const { updateData } = event.payload;
        if (!("avatar" in updateData)) {
            return;
        }
        updateData.avatar = await keepUploadedAvatar(updateData.avatar, this.makePermanent);
    }
}

export const KeepAvatarOnUserUpdateHandler = UserBeforeUpdateEventHandler.createImplementation({
    implementation: KeepAvatarOnUserUpdateHandlerImpl,
    dependencies: [MakeUserUploadPermanentUseCase]
});
