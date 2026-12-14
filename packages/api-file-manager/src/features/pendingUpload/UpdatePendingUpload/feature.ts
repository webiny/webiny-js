import { createFeature } from "@webiny/feature/api";
import { UpdatePendingUploadRepository } from "./UpdatePendingUploadRepository.js";

export const UpdatePendingUploadFeature = createFeature({
    name: "FileManager/UpdatePendingUpload",
    register(container) {
        container.register(UpdatePendingUploadRepository).inSingletonScope();
    }
});
