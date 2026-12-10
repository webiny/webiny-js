import { createFeature } from "@webiny/feature/api";
import { ApproveClientRepository } from "./ApproveClientRepository.js";
import { ApproveClientUseCase } from "./ApproveClientUseCase.js";

export const ApproveClientFeature = createFeature({
    name: "OAuth/ApproveClient",
    register(container) {
        container.register(ApproveClientUseCase);
        container.register(ApproveClientRepository).inSingletonScope();
    }
});
