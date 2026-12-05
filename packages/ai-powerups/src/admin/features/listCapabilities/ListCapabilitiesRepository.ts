import { makeAutoObservable, runInAction } from "mobx";
import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import {
    ListCapabilitiesRepository as RepoAbstraction,
    ListCapabilitiesGateway
} from "./abstractions.js";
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
            return Result.fail(GatewayError.from(error));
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
