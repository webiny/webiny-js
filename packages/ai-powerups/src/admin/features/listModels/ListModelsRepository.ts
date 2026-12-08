import { makeAutoObservable } from "mobx";
import { runInAction } from "mobx";
import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ListModelsRepository as RepoAbstraction } from "./abstractions.js";
import { ListModelsGateway } from "./abstractions.js";
import type { AiModel } from "./abstractions.js";

class ListModelsRepositoryImpl implements RepoAbstraction.Interface {
    private models: AiModel[] = [];

    constructor(private gateway: ListModelsGateway.Interface) {
        makeAutoObservable(this);
    }

    async execute(): RepoAbstraction.Return {
        let models: AiModel[];
        try {
            models = await this.gateway.execute();
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        runInAction(() => {
            this.models = models;
        });
        return Result.ok();
    }

    getModels(): AiModel[] {
        return this.models;
    }
}

export const ListModelsRepository = RepoAbstraction.createImplementation({
    implementation: ListModelsRepositoryImpl,
    dependencies: [ListModelsGateway]
});
