import { createFeature } from "@webiny/feature/api";
import { UpdateFileUploadRequestRepository } from "./UpdateFileUploadRequestRepository.js";
import { UpdateFileUploadRequestUseCase } from "./UpdateFileUploadRequestUseCase.js";

export const UpdateFileUploadRequestFeature = createFeature({
    name: "Mcp/UpdateFileUploadRequest",
    register(container) {
        container.register(UpdateFileUploadRequestUseCase);
        container.register(UpdateFileUploadRequestRepository).inSingletonScope();
    }
});
