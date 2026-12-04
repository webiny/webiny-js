import { Result } from "@webiny/feature/api";
import { SyncGroupCopies as SyncGroupCopiesAbstraction } from "./abstractions.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

class SyncGroupCopiesImpl implements SyncGroupCopiesAbstraction.Interface {
    async execute(
        input: SyncGroupCopiesAbstraction.Input
    ): Promise<Result<SyncGroupCopiesAbstraction.Output, NavigationMenuPersistenceError>> {
        return Result.ok({
            status: "finished",
            published: input.published,
            publishedMenuIds: [],
            states: input.states
        });
    }
}

export const SyncGroupCopies = SyncGroupCopiesAbstraction.createImplementation({
    implementation: SyncGroupCopiesImpl,
    dependencies: []
});
