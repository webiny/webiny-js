import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { UpdatePageRevisionDescriptionGateway } from "./abstractions.js";
import { UpdatePageRevisionDescriptionRepository as RepositoryAbstraction } from "./abstractions.js";
import { Page } from "~/domain/Page/Page.js";
import { PageNotFoundError } from "~/domain/Page/errors.js";
import type { PageGatewayDto } from "~/features/pages/getPage/PageGatewayDto.js";
import { FullPageCache } from "~/features/pages/shared/abstractions.js";
import { PageListCache } from "~/features/pages/shared/abstractions.js";

class UpdatePageRevisionDescriptionRepositoryImpl implements RepositoryAbstraction.Interface {
    public constructor(
        private listCache: PageListCache.Interface,
        private detailsCache: FullPageCache.Interface,
        private gateway: UpdatePageRevisionDescriptionGateway.Interface
    ) {}

    public async execute(
        id: string,
        revisionDescription: string | undefined
    ): RepositoryAbstraction.Return {
        let result: PageGatewayDto | null;
        try {
            result = await this.gateway.execute(id, revisionDescription);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        if (!result) {
            return Result.fail(new PageNotFoundError(id));
        }

        const updated = result;

        this.listCache.updateItems(existingPage => {
            if (existingPage.id === id) {
                return Page.create(updated);
            }
            return existingPage;
        });

        this.detailsCache.updateItems(existingPage => {
            if (existingPage.id === id) {
                return Page.create({
                    ...updated
                });
            }
            return existingPage;
        });

        return Result.ok();
    }
}

export const UpdatePageRevisionDescriptionRepository = RepositoryAbstraction.createImplementation({
    implementation: UpdatePageRevisionDescriptionRepositoryImpl,
    dependencies: [PageListCache, FullPageCache, UpdatePageRevisionDescriptionGateway]
});
