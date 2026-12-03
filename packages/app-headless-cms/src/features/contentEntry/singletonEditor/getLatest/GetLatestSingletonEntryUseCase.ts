import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { CmsContentEntry, CmsModel } from "~/types.js";
import { EntryNotFoundError } from "~/domain/contentEntry/errors.js";
import { GetLatestSingletonEntryUseCase as UseCaseAbstraction } from "./abstractions.js";
import { GetLatestSingletonEntryGateway } from "./gatewayAbstractions.js";

/**
 * Calls the gateway directly (there is no repository), so it turns what the gateway throws into a
 * failed `Result` itself, and fails with `EntryNotFoundError` when the API returns no entry.
 */
class GetLatestSingletonEntryUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: GetLatestSingletonEntryGateway.Interface) {}

    async execute(model: CmsModel): UseCaseAbstraction.Return {
        let entry: CmsContentEntry | null;
        try {
            entry = await this.gateway.execute(model);
        } catch (error) {
            const gatewayError = GatewayError.from(error);
            return Result.fail(gatewayError);
        }

        if (!entry) {
            return Result.fail(new EntryNotFoundError());
        }

        return Result.ok(entry);
    }
}

export const GetLatestSingletonEntryUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetLatestSingletonEntryUseCaseImpl,
    dependencies: [GetLatestSingletonEntryGateway]
});
