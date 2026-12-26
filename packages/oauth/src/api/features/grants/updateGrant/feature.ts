import { createFeature } from "@webiny/feature/api";
import { UpdateGrantRepository } from "./UpdateGrantRepository.js";
import { UpdateGrantUseCase } from "./UpdateGrantUseCase.js";

export const UpdateGrantFeature = createFeature({
    name: "OAuth/UpdateGrant",
    register(container) {
        container.register(UpdateGrantUseCase);
        container.register(UpdateGrantRepository).inSingletonScope();
    }
});
