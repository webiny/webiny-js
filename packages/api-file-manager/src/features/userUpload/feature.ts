import { createFeature } from "@webiny/feature/api";
import { GetUserUploadPayloadUseCaseImplementation } from "./GetUserUploadPayload/GetUserUploadPayloadUseCase.js";
import { UserUploadGraphQLSchema } from "./UserUploadGraphQLSchema.js";

/**
 * Uploads without File Manager, for the registered `UserUploadPurpose`s. With no purpose
 * registered, every request is refused.
 */
export const UserUploadFeature = createFeature({
    name: "FileManager/UserUpload",
    register(container) {
        container.register(GetUserUploadPayloadUseCaseImplementation);
        container.register(UserUploadGraphQLSchema);
    }
});
