import { createFeature } from "@webiny/feature/admin";
import { GetRevisionUseCase as UseCase } from "./abstractions.js";
import { GetRevisionUseCase } from "./GetRevisionUseCase.js";
import { GetRevisionRepository } from "./GetRevisionRepository.js";

/** Needs `GetEntryFeature`, whose gateway it reads through. */
export const GetRevisionFeature = createFeature({
    name: "CmsContentEntry/GetRevision",
    register(container) {
        container.register(GetRevisionUseCase);
        container.register(GetRevisionRepository).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCase)
        };
    }
});
