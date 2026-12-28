import { createFeature } from "@webiny/feature/admin";
import { SearchPagesUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { SearchPagesUseCase } from "./SearchPagesUseCase.js";
import { SearchPagesRepository } from "./SearchPagesRepository.js";
import { SearchPagesGateway } from "./SearchPagesGateway.js";

export const SearchPagesFeature = createFeature({
    name: "NavigationMenusWb/SearchPages",
    register(container) {
        container.register(SearchPagesUseCase);
        container.register(SearchPagesRepository).inSingletonScope();
        container.register(SearchPagesGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
