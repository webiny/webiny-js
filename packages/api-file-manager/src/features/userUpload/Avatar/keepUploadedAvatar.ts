import { UserUploadFolder } from "~/domain/userUpload/UserUploadFolder.js";
import { UploadedAvatar } from "~/domain/userUpload/UploadedAvatar.js";
import type { MakeUserUploadPermanentUseCase } from "~/features/userUpload/MakeUserUploadPermanent/index.js";

type AvatarValue = { id?: string; src?: string } | null | undefined;

/*
 * The avatar a user is saved with. An avatar uploaded since the last save is a temporary file, and
 * its `src` is only a preview in the browser. It is made permanent here, and the value points at
 * the permanent file. Any other avatar is returned as it is.
 *
 * A failure is thrown, so the user is not saved with an avatar that points at nothing.
 */
export const keepUploadedAvatar = async <TAvatar extends AvatarValue>(
    avatar: TAvatar,
    makePermanent: MakeUserUploadPermanentUseCase.Interface
): Promise<TAvatar> => {
    const key = avatar?.id;
    if (typeof key !== "string" || !UserUploadFolder.isTemporaryKey(key)) {
        return avatar;
    }

    const result = await makePermanent.execute({ key, purpose: UploadedAvatar.PURPOSE });
    if (result.isFail()) {
        throw result.error;
    }

    const { key: permanentKey, url } = result.value;
    const kept = { ...avatar, id: permanentKey, src: url };
    return kept as TAvatar;
};
