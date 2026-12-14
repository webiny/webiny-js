import { createFeature } from "@webiny/feature/api";
import { GetPendingUploadRepository } from "./GetPendingUploadRepository.js";

export const GetPendingUploadFeature = createFeature({
    name: "FileManager/GetPendingUpload",
    register(container) {
        container.register(GetPendingUploadRepository).inSingletonScope();
    }
});
