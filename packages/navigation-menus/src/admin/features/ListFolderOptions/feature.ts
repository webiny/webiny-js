import { createFeature } from "@webiny/feature/admin";
import { ListFolderOptionsUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { ListFolderOptionsUseCase } from "./ListFolderOptionsUseCase.js";
import { ListFolderOptionsGateway } from "./ListFolderOptionsGateway.js";

/**
 * The repository (the cache) is not registered here: `MenuEditorPresenterFeature` registers it in
 * the editor's child container, so the cache lasts one editor visit. Resolve the use case through
 * that container only.
 */
export const ListFolderOptionsFeature = createFeature({
    name: "NavigationMenus/ListFolderOptions",
    register(container) {
        container.register(ListFolderOptionsUseCase);
        container.register(ListFolderOptionsGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
