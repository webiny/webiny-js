import { Result } from "@webiny/feature/api";
import { ClientCredentials } from "~/api/domain/ClientCredentials.js";
import { OAuthProtocolError } from "~/api/domain/OAuthProtocolError.js";
import { ClientAuthenticator } from "~/api/features/clients/abstractions.js";
import { ExchangeTokenUseCase as UseCaseAbstraction } from "./abstractions.js";
import { TokenGrantHandler } from "./abstractions.js";

class ExchangeTokenUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private clients: ClientAuthenticator.Interface,
        private handlers: TokenGrantHandler.Interface[]
    ) {}

    async execute(request: UseCaseAbstraction.Request, issuer: string) {
        const { params } = request;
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

        const credentials = ClientCredentials.fromRequest(params, request.authorization);
        if (credentials.isFail()) {
            return Result.fail(credentials.error);
        }

        const client = await this.clients.authenticate(credentials.value, grantType);
        if (client.isFail()) {
            return Result.fail(client.error);
        }

        return handler.handle(client.value, params, issuer);
    }
}

export const ExchangeTokenUseCase = UseCaseAbstraction.createImplementation({
    implementation: ExchangeTokenUseCaseImpl,
    dependencies: [ClientAuthenticator, [TokenGrantHandler, { multiple: true }]]
});
