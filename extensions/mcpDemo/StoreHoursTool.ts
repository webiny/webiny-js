import { z } from "zod";
import { AiSdkToolDefinition, AiSdkToolHandler, createFeature } from "webiny/api";
import { Result } from "@webiny/feature/api";
import { OAuthIssuer } from "@webiny/oauth/api/index.js";

const inputSchema = z.object({
    day: z.string().optional().describe("A weekday, e.g. 'Monday'. Leave out for the whole week.")
});

type Input = z.infer<typeof inputSchema>;

const HOURS: Record<string, string> = {
    Monday: "9:00-17:00",
    Tuesday: "9:00-17:00",
    Wednesday: "9:00-17:00",
    Thursday: "9:00-19:00",
    Friday: "9:00-17:00",
    Saturday: "10:00-14:00",
    Sunday: "closed"
};

class StoreHoursToolHandlerImpl implements AiSdkToolHandler.Interface<Input> {
    async execute(input: Input) {
        if (input.day) {
            return { day: input.day, hours: HOURS[input.day] ?? "unknown day" };
        }
        return { hours: HOURS };
    }
}

const StoreHoursToolHandler = AiSdkToolHandler.createImplementation({
    implementation: StoreHoursToolHandlerImpl,
    dependencies: []
});

// A project's own tool: no `availableIn`, so the Admin assistant and MCP clients both get it.
class StoreHoursToolImpl implements AiSdkToolDefinition.Interface<Input> {
    readonly name = "getStoreHours";
    readonly title = "Get store hours";
    readonly description = "Returns the store's opening hours, for one weekday or the whole week.";
    readonly inputSchema = inputSchema;
    readonly annotations = { readOnlyHint: true, idempotentHint: true };
    readonly handler = StoreHoursToolHandler;
}

const StoreHoursTool = AiSdkToolDefinition.createImplementation({
    implementation: StoreHoursToolImpl,
    dependencies: []
});

/*
 * TEMPORARY, for testing the claude.ai connector through the ngrok tunnel: the dev proxy names the
 * API by its `.localhost` address, which claude.ai's servers can't reach. This makes the OAuth issuer
 * (and with it the AS metadata, the protected resource metadata, the 401 challenge and the token
 * `iss`/`aud`) the tunnel's URL. Remove with the rest of `extensions/mcpDemo`.
 */
const TUNNEL_API_URL = "https://coming-tidbit-appease.ngrok-free.dev/api";

class TunnelOAuthIssuerImpl implements OAuthIssuer.Interface {
    constructor(_decoratee: OAuthIssuer.Interface) {}

    async get(_request: OAuthIssuer.Request) {
        return Result.ok(TUNNEL_API_URL);
    }
}

const TunnelOAuthIssuer = OAuthIssuer.createDecorator({
    decorator: TunnelOAuthIssuerImpl,
    dependencies: []
});

export default createFeature({
    name: "McpDemo/StoreHours",
    register(container) {
        container.register(StoreHoursTool);
        container.registerDecorator(TunnelOAuthIssuer);
    }
});
