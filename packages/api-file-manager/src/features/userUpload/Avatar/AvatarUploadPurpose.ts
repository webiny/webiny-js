import { UserUploadPurpose } from "~/features/userUpload/UserUploadPurpose/index.js";
import { AVATAR_UPLOAD_PURPOSE } from "~/domain/userUpload/UploadedAvatar.js";

// 2 MB. An avatar is shown at 128 pixels at most.
const MAX_FILE_SIZE = 2 * 1024 * 1024;

/*
 * Raster images only. An SVG can carry a script, and avatars are delivered from the API's own
 * domain, so it is refused.
 */
const ACCEPTED_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"];

/**
 * A user's avatar, uploaded from their computer. It is permanent, so it is delivered by URL like
 * any other file, and it never shows in File Manager.
 */
class AvatarUploadPurposeImpl implements UserUploadPurpose.Interface {
    readonly name = AVATAR_UPLOAD_PURPOSE;
    readonly temporary = false;
    readonly maxFileSize = MAX_FILE_SIZE;

    accepts(type: string): boolean {
        return ACCEPTED_TYPES.includes(type);
    }
}

export const AvatarUploadPurpose = UserUploadPurpose.createImplementation({
    implementation: AvatarUploadPurposeImpl,
    dependencies: []
});
