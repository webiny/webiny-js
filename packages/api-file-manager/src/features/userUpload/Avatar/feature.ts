import { createFeature } from "@webiny/feature/api";
import { AvatarUploadPurpose } from "./AvatarUploadPurpose.js";
import { DeleteReplacedAvatarHandler } from "./DeleteReplacedAvatarHandler.js";
import { DeleteDeletedUserAvatarHandler } from "./DeleteDeletedUserAvatarHandler.js";
import { DeleteUnusedAvatarUseCaseImplementation } from "./DeleteUnusedAvatar/DeleteUnusedAvatarUseCase.js";

/**
 * Users upload their avatar from the computer. Replacing the avatar, or deleting the user, deletes
 * the uploaded file. Needs `UserUploadFeature`.
 */
export const AvatarUploadFeature = createFeature({
    name: "FileManager/AvatarUpload",
    register(container) {
        container.register(AvatarUploadPurpose);
        container.register(DeleteUnusedAvatarUseCaseImplementation);
        container.register(DeleteReplacedAvatarHandler);
        container.register(DeleteDeletedUserAvatarHandler);
    }
});
