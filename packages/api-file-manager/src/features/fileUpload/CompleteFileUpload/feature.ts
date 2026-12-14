import { createFeature } from "@webiny/feature/api";
import { CompleteFileUploadUseCase } from "./CompleteFileUploadUseCase.js";

export const CompleteFileUploadFeature = createFeature({
    name: "FileManager/CompleteFileUpload",
    register(container) {
        container.register(CompleteFileUploadUseCase);
    }
});
