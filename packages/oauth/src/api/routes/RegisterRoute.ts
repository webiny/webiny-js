import { HttpRouteDefinition } from "@webiny/api-kernel-core";
import { HttpRouteHandler } from "@webiny/api-kernel-core";
import { RegisterClientUseCase } from "~/api/features/registration/abstractions.js";
import { noStore, sendJsonError } from "./responses.js";

/** `POST /oauth/register` (RFC 7591): a client registers itself, and gets its `client_id`. */
class RegisterRouteImpl implements HttpRouteHandler.Interface {
    constructor(private registerClient: RegisterClientUseCase.Interface) {}

    async handle(request: HttpRouteHandler.Request, response: HttpRouteHandler.Response) {
        const result = await this.registerClient.execute(request.body);
        if (result.isFail()) {
            return sendJsonError(response, result.error);
        }

        return noStore(response).status(201).json(result.value);
    }
}

export const RegisterRoute = HttpRouteHandler.createImplementation({
    implementation: RegisterRouteImpl,
    dependencies: [RegisterClientUseCase]
});

class RegisterRouteDefinitionImpl implements HttpRouteDefinition.Interface {
    readonly name = "oauth-register";
    readonly method = "POST";
    readonly path = "/oauth/register";
    readonly handler = RegisterRoute;
}

export const RegisterRouteDefinition = HttpRouteDefinition.createImplementation({
    implementation: RegisterRouteDefinitionImpl,
    dependencies: []
});
