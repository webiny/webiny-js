import { ListLogsGateway } from "./abstractions.js";
import { ListLogsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { type IListLogsInput } from "./abstractions.js";
import { type IListLogsOutput } from "./abstractions.js";

class ListLogsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: ListLogsGateway.Interface) {}

    async execute(input: IListLogsInput): Promise<IListLogsOutput> {
        return this.gateway.execute(input);
    }
}

export const ListLogsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListLogsUseCaseImpl,
    dependencies: [ListLogsGateway]
});
