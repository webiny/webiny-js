import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import { PreviewListNodesGateway } from "./abstractions/index.js";
import { PreviewListNodesRepository as RepositoryAbstraction } from "./abstractions/index.js";

class PreviewListNodesRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: PreviewListNodesGateway.Interface) {}

    async execute(menuId: string, nodes: EditorNode[]): RepositoryAbstraction.Return {
        try {
            const dto = await this.gateway.execute(menuId, nodes);
            return Result.ok(dto);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const PreviewListNodesRepository = RepositoryAbstraction.createImplementation({
    implementation: PreviewListNodesRepositoryImpl,
    dependencies: [PreviewListNodesGateway]
});
