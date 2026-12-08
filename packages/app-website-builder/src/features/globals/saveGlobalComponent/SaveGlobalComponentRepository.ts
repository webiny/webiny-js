import type { GlobalComponentRecord } from "@webiny/website-builder-sdk";
import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { SaveGlobalComponentRepository as RepositoryAbstraction } from "./abstractions.js";
import { SaveGlobalComponentGateway } from "./abstractions.js";

/**
 * Pages are cached as stored, without their global components: the page editor adds the globals' current
 * records when it opens a page, so cached pages need no update.
 */
class SaveGlobalComponentRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private gateway: SaveGlobalComponentGateway.Interface) {}

    async execute(globalComponent: GlobalComponentRecord): RepositoryAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(globalComponent));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const SaveGlobalComponentRepository = RepositoryAbstraction.createImplementation({
    implementation: SaveGlobalComponentRepositoryImpl,
    dependencies: [SaveGlobalComponentGateway]
});
