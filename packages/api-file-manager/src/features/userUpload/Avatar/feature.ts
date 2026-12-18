import { createFeature } from "@webiny/feature/api";
import { AvatarUploadPurpose } from "./AvatarUploadPurpose.js";
import { DeleteReplacedAvatarHandler } from "./DeleteReplacedAvatarHandler.js";
import { DeleteDeletedUserAvatarHandler } from "./DeleteDeletedUserAvatarHandler.js";
import { DeleteUnusedAvatarUseCaseImplementation } from "./DeleteUnusedAvatar/DeleteUnusedAvatarUseCase.js";
import { KeepAvatarOnUserCreateHandler } from "./KeepAvatarOnUserCreateHandler.js";
import { KeepAvatarOnUserUpdateHandler } from "./KeepAvatarOnUserUpdateHandler.js";
import { UploadedAvatarKeeperImplementation } from "./UploadedAvatarKeeper/UploadedAvatarKeeper.js";

// Needs `UserUploadFeature`.
export const AvatarUploadFeature = createFeature({
    name: "FileManager/AvatarUpload",
    register(container) {
        container.register(AvatarUploadPurpose);
        container.register(UploadedAvatarKeeperImplementation);
        container.register(KeepAvatarOnUserCreateHandler);
        container.register(KeepAvatarOnUserUpdateHandler);
        container.register(DeleteUnusedAvatarUseCaseImplementation);
        container.register(DeleteReplacedAvatarHandler);
        container.register(DeleteDeletedUserAvatarHandler);
    }
});
