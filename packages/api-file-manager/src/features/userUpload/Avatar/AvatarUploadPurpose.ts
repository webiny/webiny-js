import { UserUploadPurpose } from "~/features/userUpload/UserUploadPurpose/index.js";
import { UploadedAvatar } from "~/domain/userUpload/UploadedAvatar.js";

// 2 MB. An avatar is shown at 128 pixels at most.
const MAX_FILE_SIZE = 2 * 1024 * 1024;

/*
 * Raster images only. An SVG can carry a script, and avatars are delivered from the API's own
 * domain, so it is refused.
 */
const ACCEPTED_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"];

/*
 * Temporary until the user is saved, so an avatar nobody saves is deleted with the other temporary
 * uploads. One gap stays: the file is kept before the user is stored, so a user write that fails
 * after that leaves the kept file behind. Saving again reuses it.
 */
class AvatarUploadPurposeImpl implements UserUploadPurpose.Interface {
    readonly name = UploadedAvatar.PURPOSE;
    readonly temporary = true;
    readonly maxFileSize = MAX_FILE_SIZE;

    accepts(type: string): boolean {
        return ACCEPTED_TYPES.includes(type);
    }
}

export const AvatarUploadPurpose = UserUploadPurpose.createImplementation({
    implementation: AvatarUploadPurposeImpl,
    dependencies: []
});
