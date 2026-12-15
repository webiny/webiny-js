import { createFeature } from "@webiny/feature/admin";
import { GetPagesByEntryIdsUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { GetPagesByEntryIdsUseCase } from "./GetPagesByEntryIdsUseCase.js";
import { GetPagesByEntryIdsRepository } from "./GetPagesByEntryIdsRepository.js";
import { GetPagesByEntryIdsGateway } from "./GetPagesByEntryIdsGateway.js";

export const GetPagesByEntryIdsFeature = createFeature({
    name: "NavigationMenusWb/GetPagesByEntryIds",
    register(container) {
        container.register(GetPagesByEntryIdsUseCase);
        container.register(GetPagesByEntryIdsRepository).inSingletonScope();
        container.register(GetPagesByEntryIdsGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
