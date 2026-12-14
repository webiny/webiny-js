import { createFeature } from "@webiny/feature/api";
import { DeletePendingUploadRepository } from "./DeletePendingUploadRepository.js";

export const DeletePendingUploadFeature = createFeature({
    name: "FileManager/DeletePendingUpload",
    register(container) {
        container.register(DeletePendingUploadRepository).inSingletonScope();
    }
});
