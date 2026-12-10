import { createFeature } from "@webiny/feature/api";
import { CreateGrantRepository } from "./CreateGrantRepository.js";
import { CreateGrantUseCase } from "./CreateGrantUseCase.js";

export const CreateGrantFeature = createFeature({
    name: "OAuth/CreateGrant",
    register(container) {
        container.register(CreateGrantUseCase);
        container.register(CreateGrantRepository).inSingletonScope();
    }
});
