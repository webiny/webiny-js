import { createFeature } from "@webiny/feature/api";
import { CreateSigningKeyRepository } from "./CreateSigningKeyRepository.js";
import { CreateSigningKeyUseCase } from "./CreateSigningKeyUseCase.js";

export const CreateSigningKeyFeature = createFeature({
    name: "OAuth/CreateSigningKey",
    register(container) {
        container.register(CreateSigningKeyUseCase);
        container.register(CreateSigningKeyRepository).inSingletonScope();
    }
});
