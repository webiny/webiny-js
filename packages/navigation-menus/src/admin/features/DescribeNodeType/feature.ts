import { createFeature } from "@webiny/feature/admin";
import { DescribeNodeTypeUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { DescribeNodeTypeUseCase } from "./DescribeNodeTypeUseCase.js";
import { DescribeNodeTypeGateway } from "./DescribeNodeTypeGateway.js";

/**
 * The repository (the cache) is not registered here: `MenuEditorPresenterFeature` registers it in
 * the editor's child container, so the cache lasts one editor visit. Resolve the use case through
 * that container only.
 */
export const DescribeNodeTypeFeature = createFeature({
    name: "NavigationMenus/DescribeNodeType",
    register(container) {
        container.register(DescribeNodeTypeUseCase);
        container.register(DescribeNodeTypeGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
