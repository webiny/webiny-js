import { createFeature } from "@webiny/feature/api";
import { CreatePendingUploadRepository } from "./CreatePendingUploadRepository.js";

export const CreatePendingUploadFeature = createFeature({
    name: "FileManager/CreatePendingUpload",
    register(container) {
        container.register(CreatePendingUploadRepository).inSingletonScope();
    }
});
