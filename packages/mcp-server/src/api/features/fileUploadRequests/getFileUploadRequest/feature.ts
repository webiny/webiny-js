import { createFeature } from "@webiny/feature/api";
import { GetFileUploadRequestRepository } from "./GetFileUploadRequestRepository.js";
import { GetFileUploadRequestUseCase } from "./GetFileUploadRequestUseCase.js";

export const GetFileUploadRequestFeature = createFeature({
    name: "Mcp/GetFileUploadRequest",
    register(container) {
        container.register(GetFileUploadRequestUseCase);
        container.register(GetFileUploadRequestRepository).inSingletonScope();
    }
});
