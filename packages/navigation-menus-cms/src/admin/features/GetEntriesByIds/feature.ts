import { createFeature } from "@webiny/feature/admin";
import { GetEntriesByIdsUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { GetEntriesByIdsUseCase } from "./GetEntriesByIdsUseCase.js";
import { GetEntriesByIdsRepository } from "./GetEntriesByIdsRepository.js";
import { GetEntriesByIdsGateway } from "./GetEntriesByIdsGateway.js";

export const GetEntriesByIdsFeature = createFeature({
    name: "NavigationMenusCms/GetEntriesByIds",
    register(container) {
        container.register(GetEntriesByIdsUseCase);
        container.register(GetEntriesByIdsRepository).inSingletonScope();
        container.register(GetEntriesByIdsGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
