import type { MenuSummaryList } from "~/admin/domain/MenuSummary.js";
import {
    ListMenuSummariesGateway,
    ListMenuSummariesUseCase as UseCaseAbstraction
} from "./abstractions.js";

class ListMenuSummariesUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: ListMenuSummariesGateway.Interface) {}

    async execute(): Promise<MenuSummaryList> {
        return this.gateway.execute();
    }
}

export const ListMenuSummariesUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListMenuSummariesUseCaseImpl,
    dependencies: [ListMenuSummariesGateway]
});
