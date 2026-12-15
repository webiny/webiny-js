import { createFeature } from "@webiny/feature/api";
import { GetUserUploadPayloadUseCaseImplementation } from "./GetUserUploadPayload/GetUserUploadPayloadUseCase.js";
import { GetUserUploadContentsUseCaseImplementation } from "./GetUserUploadContents/GetUserUploadContentsUseCase.js";
import { DeleteTemporaryUploadsTaskDefinition } from "./DeleteTemporaryUploads/DeleteTemporaryUploadsTask.js";
import { UserUploadDeliveryMetadataImplementation } from "./DeliveryMetadata/UserUploadDeliveryMetadata.js";
import { AvatarUploadPurpose } from "./Avatar/AvatarUploadPurpose.js";
import { DeleteReplacedAvatarHandler } from "./Avatar/DeleteReplacedAvatarHandler.js";
import { UserUploadGraphQLSchema } from "~/graphql/UserUploadGraphQLSchema.js";

/**
 * Uploads without File Manager, for the registered `UserUploadPurpose`s. The avatar purpose is
 * registered here; other features register their own, such as the AI chat's attachments. The task that deletes old temporary files is registered
 * here; each host starts it once a day.
 */
export const UserUploadFeature = createFeature({
    name: "FileManager/UserUpload",
    register(container) {
        container.register(GetUserUploadPayloadUseCaseImplementation);
        container.register(UserUploadDeliveryMetadataImplementation);
        container.register(GetUserUploadContentsUseCaseImplementation);
        container.register(UserUploadGraphQLSchema);
        container.register(DeleteTemporaryUploadsTaskDefinition);
        // Users upload their avatar from the computer; replacing one deletes the old file.
        container.register(AvatarUploadPurpose);
        container.register(DeleteReplacedAvatarHandler);
    }
});
