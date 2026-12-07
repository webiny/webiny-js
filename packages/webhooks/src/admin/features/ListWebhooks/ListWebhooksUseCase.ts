import {
    ListWebhooksRepository,
    ListWebhooksUseCase as UseCaseAbstraction,
    type IListWebhooksInput
} from "./abstractions.js";

class ListWebhooksUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: ListWebhooksRepository.Interface) {}

    async execute(input: IListWebhooksInput): UseCaseAbstraction.Return {
        return this.repository.execute(input);
    }
}

export const ListWebhooksUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListWebhooksUseCaseImpl,
    dependencies: [ListWebhooksRepository]
});
