import { createFeature } from "@webiny/feature/admin";
import { SearchEntriesUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { SearchEntriesUseCase } from "./SearchEntriesUseCase.js";
import { SearchEntriesRepository } from "./SearchEntriesRepository.js";
import { SearchEntriesGateway } from "./SearchEntriesGateway.js";

export const SearchEntriesFeature = createFeature({
    name: "NavigationMenusCms/SearchEntries",
    register(container) {
        container.register(SearchEntriesUseCase);
        container.register(SearchEntriesRepository).inSingletonScope();
        container.register(SearchEntriesGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
