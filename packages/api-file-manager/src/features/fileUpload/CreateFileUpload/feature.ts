import { createFeature } from "@webiny/feature/api";
import { CreateFileUploadUseCase } from "./CreateFileUploadUseCase.js";

export const CreateFileUploadFeature = createFeature({
    name: "FileManager/CreateFileUpload",
    register(container) {
        container.register(CreateFileUploadUseCase);
    }
});
