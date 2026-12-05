import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { ListNodePreview } from "~/admin/domain/ListNodePreview.js";
import {
    PreviewListNodesGateway,
    PreviewListNodesUseCase as UseCaseAbstraction
} from "./abstractions.js";

class PreviewListNodesUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: PreviewListNodesGateway.Interface) {}

    async execute(menuId: string, nodes: EditorNode[]): Promise<ListNodePreview[]> {
        return this.gateway.execute(menuId, nodes);
    }
}

export const PreviewListNodesUseCase = UseCaseAbstraction.createImplementation({
    implementation: PreviewListNodesUseCaseImpl,
    dependencies: [PreviewListNodesGateway]
});
