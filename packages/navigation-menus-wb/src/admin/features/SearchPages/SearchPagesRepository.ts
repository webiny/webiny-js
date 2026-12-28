import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import type { WbPageOption } from "~/admin/domain/WbPageOption.js";
import { SearchPagesGateway } from "./abstractions/index.js";
import { SearchPagesRepository as RepositoryAbstraction } from "./abstractions/index.js";

class SearchPagesRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: SearchPagesGateway.Interface) {}

    async execute(search: string, language: string | null): RepositoryAbstraction.Return {
        let options: WbPageOption[];
        try {
            options = await this.gateway.execute(search, language);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
        return Result.ok(options);
    }
}

export const SearchPagesRepository = RepositoryAbstraction.createImplementation({
    implementation: SearchPagesRepositoryImpl,
    dependencies: [SearchPagesGateway]
});
