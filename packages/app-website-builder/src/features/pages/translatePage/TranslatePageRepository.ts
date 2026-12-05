import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import {
    TranslatePageRepository as RepositoryAbstraction,
    TranslatePageGateway
} from "./abstractions.js";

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
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const TranslatePageRepository = RepositoryAbstraction.createImplementation({
    implementation: TranslatePageRepositoryImpl,
    dependencies: [TranslatePageGateway]
});
