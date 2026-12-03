import { makeAutoObservable, runInAction } from "mobx";
import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { ListModelsRepository as RepoAbstraction, ListModelsGateway } from "./abstractions.js";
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
            return Result.fail(GatewayError.from(error));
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
