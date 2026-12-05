import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { MovePageRepository as RepositoryAbstraction, MovePageGateway } from "./abstractions.js";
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
            return Result.fail(GatewayError.from(error));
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
