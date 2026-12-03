import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import {
    PermanentlyDeleteEntryRepository as RepositoryAbstraction,
    PermanentlyDeleteEntryGateway
} from "./abstractions.js";

class PermanentlyDeleteEntryRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private gateway: PermanentlyDeleteEntryGateway.Interface) {}

    async execute(params: RepositoryAbstraction.Params): RepositoryAbstraction.Return {
        try {
            await this.gateway.execute(params);
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }

        return Result.ok();
    }
}

export const PermanentlyDeleteEntryRepository = RepositoryAbstraction.createImplementation({
    implementation: PermanentlyDeleteEntryRepositoryImpl,
    dependencies: [PermanentlyDeleteEntryGateway]
});
