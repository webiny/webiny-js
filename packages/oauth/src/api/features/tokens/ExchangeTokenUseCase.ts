import { Result } from "@webiny/feature/api";
import { OAuthProtocolError } from "~/api/domain/OAuthProtocolError.js";
import { OAuthClients } from "~/api/features/clients/abstractions.js";
import { authenticateClient } from "~/api/features/clients/authenticateClient.js";
import { ExchangeTokenUseCase as UseCaseAbstraction } from "./abstractions.js";
import { TokenGrantHandler } from "./abstractions.js";

class ExchangeTokenUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private clients: OAuthClients.Interface,
        private handlers: TokenGrantHandler.Interface[]
    ) {}

    async execute(params: UseCaseAbstraction.Params, issuer: string) {
        const grantType = params.grant_type;
        if (!grantType) {
            return Result.fail(
                OAuthProtocolError.invalidRequest("The grant_type parameter is missing.")
            );
        }

        const handler = this.handlers.find(candidate => candidate.grantType === grantType);
        if (!handler) {
            return Result.fail(
                OAuthProtocolError.unsupportedGrantType(`Unsupported grant_type "${grantType}".`)
            );
        }

        const client = authenticateClient(this.clients, params.client_id, grantType);
        if (client.isFail()) {
            return Result.fail(client.error);
        }

        return handler.handle(client.value, params, issuer);
    }
}

export const ExchangeTokenUseCase = UseCaseAbstraction.createImplementation({
    implementation: ExchangeTokenUseCaseImpl,
    dependencies: [OAuthClients, [TokenGrantHandler, { multiple: true }]]
});
