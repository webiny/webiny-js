import { createFeature } from "@webiny/feature/api";
import { AvatarUploadPurpose } from "./AvatarUploadPurpose.js";
import { DeleteReplacedAvatarHandler } from "./DeleteReplacedAvatarHandler.js";
import { DeleteDeletedUserAvatarHandler } from "./DeleteDeletedUserAvatarHandler.js";
import { KeepAvatarOnUserCreateHandler } from "./KeepAvatarOnUserCreateHandler.js";
import { KeepAvatarOnUserUpdateHandler } from "./KeepAvatarOnUserUpdateHandler.js";

/**
 * Users upload their avatar from the computer. Saving the user makes the uploaded file permanent.
 * Replacing the avatar, or deleting the user, deletes it. Needs `UserUploadFeature`.
 */
export const AvatarUploadFeature = createFeature({
    name: "FileManager/AvatarUpload",
    register(container) {
        container.register(AvatarUploadPurpose);
        container.register(KeepAvatarOnUserCreateHandler);
        container.register(KeepAvatarOnUserUpdateHandler);
        container.register(DeleteReplacedAvatarHandler);
        container.register(DeleteDeletedUserAvatarHandler);
    }
});
