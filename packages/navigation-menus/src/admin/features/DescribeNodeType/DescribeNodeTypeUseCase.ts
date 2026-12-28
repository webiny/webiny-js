import { DescribeNodeTypeRepository } from "./abstractions/index.js";
import { DescribeNodeTypeUseCase as UseCaseAbstraction } from "./abstractions/index.js";

class DescribeNodeTypeUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: DescribeNodeTypeRepository.Interface) {}

    async execute(type: string, input?: Record<string, unknown>): UseCaseAbstraction.Return {
        return this.repository.execute(type, input);
    }
}

export const DescribeNodeTypeUseCase = UseCaseAbstraction.createImplementation({
    implementation: DescribeNodeTypeUseCaseImpl,
    dependencies: [DescribeNodeTypeRepository]
});
