import { createFeature } from "@webiny/feature/api";
import { ListFileUploadRequestsRepository } from "./ListFileUploadRequestsRepository.js";
import { ListFileUploadRequestsUseCase } from "./ListFileUploadRequestsUseCase.js";

export const ListFileUploadRequestsFeature = createFeature({
    name: "Mcp/ListFileUploadRequests",
    register(container) {
        container.register(ListFileUploadRequestsUseCase);
        container.register(ListFileUploadRequestsRepository).inSingletonScope();
    }
});
