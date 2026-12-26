import { createFeature } from "@webiny/feature/api";
import { CreateFileUploadRequestRepository } from "./CreateFileUploadRequestRepository.js";
import { CreateFileUploadRequestUseCase } from "./CreateFileUploadRequestUseCase.js";

export const CreateFileUploadRequestFeature = createFeature({
    name: "Mcp/CreateFileUploadRequest",
    register(container) {
        container.register(CreateFileUploadRequestUseCase);
        container.register(CreateFileUploadRequestRepository).inSingletonScope();
    }
});
