import type { NodeFieldsData } from "~/admin/domain/NodeFieldDefinition.js";
import {
    ListNodeFieldsGateway,
    ListNodeFieldsUseCase as UseCaseAbstraction
} from "./abstractions.js";

class ListNodeFieldsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: ListNodeFieldsGateway.Interface) {}

    async execute(): Promise<NodeFieldsData> {
        return this.gateway.execute();
    }
}

export const ListNodeFieldsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListNodeFieldsUseCaseImpl,
    dependencies: [ListNodeFieldsGateway]
});
