import { UploadedAvatar } from "~/domain/userUpload/UploadedAvatar.js";
import { MakeUserUploadPermanentUseCase } from "~/features/userUpload/MakeUserUploadPermanent/index.js";
import { UploadedAvatarKeeper as Abstraction } from "./abstractions.js";
import type { KeptAvatarValue } from "./abstractions.js";

class UploadedAvatarKeeperImpl implements Abstraction.Interface {
    constructor(private makePermanent: MakeUserUploadPermanentUseCase.Interface) {}

    async keep<TAvatar extends KeptAvatarValue>(avatar: TAvatar): Promise<TAvatar> {
        const key = UploadedAvatar.pendingKey(avatar);
        if (!key) {
            return avatar;
        }

        const result = await this.makePermanent.execute({ key, purpose: UploadedAvatar.PURPOSE });
        if (result.isFail()) {
            throw result.error;
        }

        // `src` was only a preview in the browser.
        const { key: permanentKey, url } = result.value;
        const kept = { ...avatar, id: permanentKey, src: url };
        return kept as TAvatar;
    }
}

export const UploadedAvatarKeeperImplementation = Abstraction.createImplementation({
    implementation: UploadedAvatarKeeperImpl,
    dependencies: [MakeUserUploadPermanentUseCase]
});
