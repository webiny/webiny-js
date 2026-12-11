import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import type { CmsContentEntry } from "~/types.js";
import { EntryNotFoundError } from "~/domain/contentEntry/errors.js";
import { GetEntryGateway } from "~/features/contentEntry/getEntry/abstractions.js";
import { GetRevisionRepository as RepositoryAbstraction } from "./abstractions.js";

class GetRevisionRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private gateway: GetEntryGateway.Interface) {}

    async execute(params: RepositoryAbstraction.Params): RepositoryAbstraction.Return {
        let entry: CmsContentEntry | null;
        try {
            entry = await this.gateway.execute(params);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        if (!entry) {
            return Result.fail(new EntryNotFoundError(params.id));
        }

        return Result.ok(entry);
    }
}

export const GetRevisionRepository = RepositoryAbstraction.createImplementation({
    implementation: GetRevisionRepositoryImpl,
    dependencies: [GetEntryGateway]
});
