import { makeAutoObservable } from "mobx";
import { runInAction } from "mobx";
import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ListCapabilitiesRepository as RepoAbstraction } from "./abstractions.js";
import { ListCapabilitiesGateway } from "./abstractions.js";
import type { AiCapability } from "./abstractions.js";

class ListCapabilitiesRepositoryImpl implements RepoAbstraction.Interface {
    private capabilities: AiCapability[] = [];

    constructor(private gateway: ListCapabilitiesGateway.Interface) {
        makeAutoObservable(this);
    }

    async execute(): RepoAbstraction.Return {
        let capabilities: AiCapability[];
        try {
            capabilities = await this.gateway.execute();
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        runInAction(() => {
            this.capabilities = capabilities;
        });
        return Result.ok();
    }

    getCapabilities(): AiCapability[] {
        return this.capabilities;
    }
}

export const ListCapabilitiesRepository = RepoAbstraction.createImplementation({
    implementation: ListCapabilitiesRepositoryImpl,
    dependencies: [ListCapabilitiesGateway]
});
