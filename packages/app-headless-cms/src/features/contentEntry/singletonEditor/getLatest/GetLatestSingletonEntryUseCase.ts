import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import type { CmsContentEntry } from "~/types.js";
import type { CmsModel } from "~/types.js";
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
            return Result.fail(DomainError.from(error));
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
