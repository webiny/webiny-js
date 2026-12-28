import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import { PreviewListNodesRepository } from "./abstractions/index.js";
import { PreviewListNodesUseCase as UseCaseAbstraction } from "./abstractions/index.js";

class PreviewListNodesUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: PreviewListNodesRepository.Interface) {}

    async execute(menuId: string, nodes: EditorNode[]): UseCaseAbstraction.Return {
        return this.repository.execute(menuId, nodes);
    }
}

export const PreviewListNodesUseCase = UseCaseAbstraction.createImplementation({
    implementation: PreviewListNodesUseCaseImpl,
    dependencies: [PreviewListNodesRepository]
});
