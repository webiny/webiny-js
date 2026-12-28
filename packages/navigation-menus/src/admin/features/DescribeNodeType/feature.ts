import { createFeature } from "@webiny/feature/admin";
import { DescribeNodeTypeUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { DescribeNodeTypeUseCase } from "./DescribeNodeTypeUseCase.js";
import { DescribeNodeTypeGateway } from "./DescribeNodeTypeGateway.js";

/*
 * The repository (cache) is registered by `MenuEditorPresenterFeature` in the editor's child
 * container, so it lasts one visit. Resolve the use case only there.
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
