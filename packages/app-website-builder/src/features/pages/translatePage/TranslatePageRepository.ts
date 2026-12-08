import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { TranslatePageRepository as RepositoryAbstraction } from "./abstractions.js";
import { TranslatePageGateway } from "./abstractions.js";

class TranslatePageRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private gateway: TranslatePageGateway.Interface) {}

    async execute(params: RepositoryAbstraction.Params): RepositoryAbstraction.Return {
        try {
            const translated = await this.gateway.execute({
                pageId: params.pageId,
                languageCode: params.languageCode,
                folderId: params.folderId
            });
            return Result.ok(translated);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const TranslatePageRepository = RepositoryAbstraction.createImplementation({
    implementation: TranslatePageRepositoryImpl,
    dependencies: [TranslatePageGateway]
});
