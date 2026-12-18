import { describe, expect, it } from "vitest";
import { z } from "zod";
import type { Container } from "@webiny/di";
import { AiSdkToolDefinition } from "@webiny/api-core/features/ai/index.js";
import { AiSdkToolHandler } from "@webiny/api-core/features/ai/index.js";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/index.js";
import { USER, createMcpTestHandler } from "./helpers/createMcpTestHandler.js";

const whereSchema = z.object({ note: z.string().optional() });

// Where a call ran and what the user may do there: the tenant's scope and the user's roles in it.
class WhereAmIHandlerImpl implements AiSdkToolHandler.Interface<z.infer<typeof whereSchema>> {
    constructor(
        private tenantContext: TenantContext.Interface,
        private identityContext: IdentityContext.Interface
    ) {}

    async execute(input: z.infer<typeof whereSchema>) {
        const permissions = await this.identityContext.listPermissions();
        return {
            tenant: this.tenantContext.getTenant().id,
            identity: this.identityContext.getIdentity().id,
            permissions: permissions.filter(permission => permission.name !== "aacl"),
            // What the tool got: never the `tenant` argument.
            input
        };
    }
}

const WhereAmIHandler = AiSdkToolHandler.createImplementation({
    implementation: WhereAmIHandlerImpl,
    dependencies: [TenantContext, IdentityContext]
});

class WhereAmIToolImpl implements AiSdkToolDefinition.Interface {
    readonly name = "whereAmI";
    readonly description = "Says where the call ran.";
    readonly inputSchema = whereSchema;
    readonly handler = WhereAmIHandler;
}

const WhereAmITool = AiSdkToolDefinition.createImplementation({
    implementation: WhereAmIToolImpl,
    dependencies: []
});

// A project tool with its own `tenant` input, which MCP reserves.
class OwnTenantToolImpl implements AiSdkToolDefinition.Interface {
    readonly name = "ownTenant";
    readonly description = "Takes a tenant of its own.";
    readonly inputSchema = z.object({ tenant: z.string() });
    readonly handler = WhereAmIHandler;
}

const OwnTenantTool = AiSdkToolDefinition.createImplementation({
    implementation: OwnTenantToolImpl,
    dependencies: []
});

const EDITOR = [{ name: "cms.*" }];
const FILES_ONLY = [{ name: "fm.*" }];

const setup = async () => {
    const handler = createMcpTestHandler({
        setup: (container: Container) => {
            container.register(WhereAmITool);
            container.register(OwnTenantTool);
        }
    });
    await handler.createTenant("acme", "Acme");
    return handler;
};

describe("A connection that covers several tenants", () => {
    it("lists its tools without a `tenant` argument when it covers one tenant", async () => {
        const handler = await setup();
        const { accessToken } = await handler.connect({ tenants: ["acme"] });
        handler.setPermissions(USER.id, [{ name: "*" }]);

        const tools = await handler.listTools(accessToken);
        for (const tool of tools) {
            expect(tool.inputSchema.properties?.tenant).toBeUndefined();
            expect(tool.inputSchema.required ?? []).not.toContain("tenant");
        }

        const where = await handler.callTool(accessToken, "whereAmI");
        expect(where.result.structuredContent).toMatchObject({ tenant: "acme" });
    });

    it("gives every tool a required `tenant` argument limited to its tenants", async () => {
        const handler = await setup();
        const { accessToken } = await handler.connect({ tenants: ["root", "acme"] });
        handler.setPermissions(USER.id, [{ name: "*" }]);

        const tools = await handler.listTools(accessToken);
        const where = tools.find(tool => tool.name === "whereAmI")!;
        expect(where.inputSchema.properties.tenant).toMatchObject({
            type: "string",
            enum: ["root", "acme"]
        });
        expect(where.inputSchema.properties.tenant.description).toContain(
            "root (Root), acme (Acme)"
        );
        expect(where.inputSchema.required).toContain("tenant");
        expect(where.inputSchema.properties.note).toBeDefined();

        const list = tools.find(tool => tool.name === "listContentModels")!;
        expect(list.inputSchema.required).toContain("tenant");
    });

    it("runs each call in the tenant it names, without passing `tenant` to the tool", async () => {
        const handler = await setup();
        const { accessToken } = await handler.connect({ tenants: ["root", "acme"] });
        handler.setPermissions(USER.id, [{ name: "*" }]);

        const inAcme = await handler.callTool(accessToken, "whereAmI", {
            tenant: "acme",
            note: "one"
        });
        expect(inAcme.result.structuredContent).toMatchObject({
            tenant: "acme",
            identity: USER.id,
            input: { note: "one" }
        });

        const inRoot = await handler.callTool(accessToken, "whereAmI", { tenant: "root" });
        expect(inRoot.result.structuredContent).toMatchObject({ tenant: "root", input: {} });

        const session = await handler.callTool(accessToken, "getCurrentSession", {
            tenant: "acme"
        });
        expect(session.result.structuredContent).toMatchObject({
            tenant: { id: "acme", name: "Acme" },
            tenants: [
                { id: "root", name: "Root" },
                { id: "acme", name: "Acme" }
            ]
        });
    });

    it("refuses a call that names no tenant, or one the connection doesn't cover", async () => {
        const handler = await setup();
        await handler.createTenant("beta", "Beta");
        const { accessToken } = await handler.connect({ tenants: ["root", "acme"] });
        handler.setPermissions(USER.id, [{ name: "*" }]);

        const missing = await handler.callTool(accessToken, "whereAmI");
        expect(missing.result.isError).toBe(true);
        expect(missing.result.content[0].text).toContain('"tenant" is required');
        expect(missing.result.content[0].text).toContain("root (Root), acme (Acme)");

        const other = await handler.callTool(accessToken, "whereAmI", { tenant: "beta" });
        expect(other.result.isError).toBe(true);
        expect(other.result.content[0].text).toContain(`doesn't cover tenant "beta"`);
    });

    it("gives each call the user's permissions in its tenant", async () => {
        const handler = await setup();
        const { accessToken } = await handler.connect({ tenants: ["root", "acme"] });
        handler.setTenantPermissions(USER.id, "root", EDITOR);
        handler.setTenantPermissions(USER.id, "acme", FILES_ONLY);

        const rootWhere = await handler.callTool(accessToken, "whereAmI", { tenant: "root" });
        expect(rootWhere.result.structuredContent.permissions).toEqual(EDITOR);
        const acmeWhere = await handler.callTool(accessToken, "whereAmI", { tenant: "acme" });
        expect(acmeWhere.result.structuredContent.permissions).toEqual(FILES_ONLY);

        const rootModels = await handler.callTool(accessToken, "listContentModels", {
            tenant: "root"
        });
        expect(rootModels.result.isError).toBeUndefined();
        const acmeModels = await handler.callTool(accessToken, "listContentModels", {
            tenant: "acme"
        });
        expect(acmeModels.result.isError).toBe(true);
    });

    it("loads the user's permissions once for a call in the tenant the protocol runs in", async () => {
        const handler = await setup();
        const { accessToken } = await handler.connect({ tenants: ["acme"] });
        handler.setTenantPermissions(USER.id, "acme", EDITOR);
        const before = handler.countPermissionLoads(USER.id, "acme");

        const where = await handler.callTool(accessToken, "whereAmI");
        expect(where.result.structuredContent.permissions).toEqual(EDITOR);
        expect(handler.countPermissionLoads(USER.id, "acme") - before).toBe(1);
    });

    it("keeps working in its other tenants when the user loses access in one", async () => {
        const handler = await setup();
        const { accessToken } = await handler.connect({ tenants: ["root", "acme"] });
        handler.setTenantPermissions(USER.id, "root", []);
        handler.setTenantPermissions(USER.id, "acme", EDITOR);

        // The protocol runs in the first tenant the user can still use.
        const tools = await handler.listTools(accessToken);
        expect(tools.length).toBeGreaterThan(0);

        const inRoot = await handler.callTool(accessToken, "whereAmI", { tenant: "root" });
        expect(inRoot.result.isError).toBe(true);
        expect(inRoot.result.content[0].text).toContain('no access in tenant "root" any more');

        const inAcme = await handler.callTool(accessToken, "whereAmI", { tenant: "acme" });
        expect(inAcme.result.structuredContent).toMatchObject({ tenant: "acme" });
    });

    it("answers 401 once the user can use none of its tenants", async () => {
        const handler = await setup();
        const { accessToken } = await handler.connect({ tenants: ["root", "acme"] });
        handler.setTenantPermissions(USER.id, "root", []);
        handler.setTenantPermissions(USER.id, "acme", []);

        const response = await handler.mcp(
            { jsonrpc: "2.0", id: 1, method: "tools/list" },
            accessToken
        );

        expect(response.statusCode).toBe(401);
        expect(response.headers!["www-authenticate"]).toContain("no longer use any tenant");
    });

    it("leaves out a tool that defines its own `tenant` input", async () => {
        const handler = await setup();
        const { accessToken } = await handler.connect();
        handler.setPermissions(USER.id, [{ name: "*" }]);

        const tools = await handler.listTools(accessToken);
        expect(tools.map(tool => tool.name)).not.toContain("ownTenant");

        const response = await handler.mcp(
            {
                jsonrpc: "2.0",
                id: 7,
                method: "tools/call",
                params: { name: "ownTenant", arguments: { tenant: "root" } }
            },
            accessToken
        );
        expect(response.body.error.message).toContain('There is no tool "ownTenant"');
    });
});
