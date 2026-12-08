import { z } from "zod";
import { AiSdkToolDefinition } from "@webiny/api-core/features/ai/index.js";
import { AiSdkToolHandler } from "@webiny/api-core/features/ai/index.js";
import { GetCurrentSessionUseCase } from "@webiny/oauth/api/index.js";

const inputSchema = z.object({});

type Input = z.infer<typeof inputSchema>;

class GetCurrentSessionToolHandlerImpl implements AiSdkToolHandler.Interface<Input> {
    constructor(private getCurrentSession: GetCurrentSessionUseCase.Interface) {}

    async execute(): Promise<GetCurrentSessionUseCase.Session> {
        const result = await this.getCurrentSession.execute();
        if (result.isFail()) {
            throw new Error(`Could not read the current session: ${result.error.message}`);
        }
        return result.value;
    }
}

const GetCurrentSessionToolHandler = AiSdkToolHandler.createImplementation({
    implementation: GetCurrentSessionToolHandlerImpl,
    dependencies: [GetCurrentSessionUseCase]
});

/**
 * Who an agent acts as: the user, the tenant, the app, and when the connection expires. Only for
 * MCP: in the Admin assistant the user is right there, signed in.
 */
class GetCurrentSessionToolImpl implements AiSdkToolDefinition.Interface<Input> {
    readonly name = "getCurrentSession";
    readonly title = "Get current session";
    readonly description =
        "Returns the Webiny user this connection acts as, every tenant it covers (`tenants`, with ids and names) and the tenant of this call (`tenant`), the app it was granted to, and when it expires (the user then has to connect again). Everything you do here is done as that user, with exactly their permissions in the tenant each call runs in.";
    readonly inputSchema = inputSchema;
    readonly annotations = { readOnlyHint: true, idempotentHint: true };
    readonly availableIn = ["mcp" as const];
    readonly handler = GetCurrentSessionToolHandler;
}

export const GetCurrentSessionTool = AiSdkToolDefinition.createImplementation({
    implementation: GetCurrentSessionToolImpl,
    dependencies: []
});
