import { createFeature } from "@webiny/feature/api";
import { GetUserUploadPayloadUseCaseImplementation } from "./GetUserUploadPayload/GetUserUploadPayloadUseCase.js";
import { GetUserUploadContentsUseCaseImplementation } from "./GetUserUploadContents/GetUserUploadContentsUseCase.js";
import { DeleteTemporaryUploadsTaskDefinition } from "./DeleteTemporaryUploads/DeleteTemporaryUploadsTask.js";
import { UserUploadDeliveryMetadataImplementation } from "./DeliveryMetadata/UserUploadDeliveryMetadata.js";
import { DeletePermanentUserUploadUseCaseImplementation } from "./DeletePermanentUserUpload/DeletePermanentUserUploadUseCase.js";
import { MakeUserUploadPermanentUseCaseImplementation } from "./MakeUserUploadPermanent/MakeUserUploadPermanentUseCase.js";
import { CopyUserUploadFromTenantUseCaseImplementation } from "./CopyUserUploadFromTenant/CopyUserUploadFromTenantUseCase.js";
import { UserUploadGraphQLSchema } from "~/graphql/UserUploadGraphQLSchema.js";

/**
 * Uploads without File Manager, for the registered `UserUploadPurpose`s. With no purpose
 * registered, every request is refused; features register their own, such as avatars and the AI
 * chat's attachments. The task that deletes old temporary files is registered here; each host
 * starts it once a day.
 */
export const UserUploadFeature = createFeature({
    name: "FileManager/UserUpload",
    register(container) {
        container.register(GetUserUploadPayloadUseCaseImplementation);
        container.register(UserUploadDeliveryMetadataImplementation);
        container.register(GetUserUploadContentsUseCaseImplementation);
        container.register(UserUploadGraphQLSchema);
        container.register(DeletePermanentUserUploadUseCaseImplementation);
        container.register(MakeUserUploadPermanentUseCaseImplementation);
        container.register(CopyUserUploadFromTenantUseCaseImplementation);
        container.register(DeleteTemporaryUploadsTaskDefinition);
    }
});
