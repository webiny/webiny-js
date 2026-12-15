import { createFeature } from "@webiny/feature/admin";
import { GetCodeChangesUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { GetCodeChangesUseCase } from "./GetCodeChangesUseCase.js";
import { GetCodeChangesRepository } from "./GetCodeChangesRepository.js";
import { GetCodeChangesGateway } from "./GetCodeChangesGateway.js";

export const GetCodeChangesFeature = createFeature({
    name: "NavigationMenus/GetCodeChanges",
    register(container) {
        container.register(GetCodeChangesUseCase);
        container.register(GetCodeChangesRepository).inSingletonScope();
        container.register(GetCodeChangesGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
