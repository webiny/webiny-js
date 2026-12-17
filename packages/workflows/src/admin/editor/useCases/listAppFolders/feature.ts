import { createFeature } from "@webiny/feature/admin";
import { ListAppFoldersUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ListAppFoldersUseCase } from "./ListAppFoldersUseCase.js";

export const ListAppFoldersFeature = createFeature({
    name: "Workflows/ListAppFolders",
    register(container) {
        container.register(ListAppFoldersUseCase);
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
