import { createFeature } from "@webiny/feature/api";
import { CreateClientRepository } from "./CreateClientRepository.js";
import { CreateClientUseCase } from "./CreateClientUseCase.js";

export const CreateClientFeature = createFeature({
    name: "OAuth/CreateClient",
    register(container) {
        container.register(CreateClientUseCase);
        container.register(CreateClientRepository).inSingletonScope();
    }
});
