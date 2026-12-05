import type { NodeTypeInfo } from "~/admin/domain/NodeTypeInfo.js";
import {
    ListNodeTypesGateway,
    ListNodeTypesUseCase as UseCaseAbstraction
} from "./abstractions.js";

class ListNodeTypesUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: ListNodeTypesGateway.Interface) {}

    async execute(): Promise<NodeTypeInfo[]> {
        return this.gateway.execute();
    }
}

export const ListNodeTypesUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListNodeTypesUseCaseImpl,
    dependencies: [ListNodeTypesGateway]
});
