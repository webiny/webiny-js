import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { MovePageRepository as RepositoryAbstraction } from "./abstractions.js";
import { MovePageGateway } from "./abstractions.js";
import { Page } from "~/domain/Page/Page.js";
import { PageListCache } from "~/features/pages/shared/abstractions.js";

class MovePageRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private cache: PageListCache.Interface,
        private gateway: MovePageGateway.Interface
    ) {}

    async execute(id: string, folderId: string): RepositoryAbstraction.Return {
        try {
            await this.gateway.execute(id, folderId);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        this.cache.updateItems(p => {
            if (p.id === id) {
                return Page.create({
                    ...p,
                    location: {
                        folderId
                    }
                });
            }

            return p;
        });

        return Result.ok();
    }
}

export const MovePageRepository = RepositoryAbstraction.createImplementation({
    implementation: MovePageRepositoryImpl,
    dependencies: [PageListCache, MovePageGateway]
});
