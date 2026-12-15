import { createFeature } from "@webiny/feature/admin";
import { PreviewListNodesUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { PreviewListNodesUseCase } from "./PreviewListNodesUseCase.js";
import { PreviewListNodesRepository } from "./PreviewListNodesRepository.js";
import { PreviewListNodesGateway } from "./PreviewListNodesGateway.js";

export const PreviewListNodesFeature = createFeature({
    name: "NavigationMenus/PreviewListNodes",
    register(container) {
        container.register(PreviewListNodesUseCase);
        container.register(PreviewListNodesRepository).inSingletonScope();
        container.register(PreviewListNodesGateway).inSingletonScope();
    },
    resolve(container) {
        return {
            useCase: container.resolve(UseCaseAbstraction)
        };
    }
});
