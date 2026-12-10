import { describe, expect, it, vi } from "vitest";
import { Container, Result } from "@webiny/feature/api";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import type { Tenant } from "@webiny/api-core/types/tenancy.js";
import {
    Grant,
    GrantAfterApproveEvent,
    GrantAfterApproveEventHandler,
    GrantAfterRevokeEvent,
    GrantAfterRevokeEventHandler,
    GrantAfterTenantRemoveEvent,
    GrantAfterTenantRemoveEventHandler
} from "@webiny/oauth/api/index.js";
import {
    McpToolAfterCallEvent,
    McpToolAfterCallEventHandler
} from "@webiny/mcp-server/api/index.js";
import { RecordAuditLogUseCase } from "~/features/RecordAuditLog/abstractions.js";
import { OAuthAuditRecorder } from "~/subscriptions/oauth/abstractions.js";
import { createOAuthHooks } from "~/subscriptions/oauth/index.js";
import { createMcpHooks } from "~/subscriptions/mcp/index.js";
import { AUDIT } from "~/config.js";

const GRANT = Grant.fromStored({
    id: "grant-1",
    tenants: ["root", "acme"],
    clientId: "https://claude.ai/oauth/mcp-oauth-client-metadata",
    clientName: "Claude",
    identity: { id: "user-1", type: "admin", displayName: "Jane Doe", email: "jane@example.com" },
    scope: "webiny",
    resource: "https://api.example.com/mcp",
    redirectHost: "claude.ai",
    status: "active",
    createdAt: Date.parse("2026-12-01T10:00:00.000Z"),
    expiresAt: Date.parse("2026-12-08T10:00:00.000Z")
});

const CONNECTION = {
    connection: "grant-1",
    client: { id: "https://claude.ai/oauth/mcp-oauth-client-metadata", name: "Claude" },
    user: { id: "user-1", displayName: "Jane Doe", email: "jane@example.com" },
    tenants: ["root", "acme"],
    redirectHost: "claude.ai",
    expiresAt: "2026-12-08T10:00:00.000Z"
};

const setup = () => {
    const recorded = vi.fn(async () => undefined);
    const record = vi.fn(async () => Result.ok(null));
    const container = new Container();
    container.registerInstance(RecordAuditLogUseCase, {
        execute: record
    } as unknown as RecordAuditLogUseCase.Interface);
    container.registerInstance(Logger, { error: vi.fn() } as unknown as Logger.Interface);
    createOAuthHooks(container);
    createMcpHooks(container);
    // Where the logs go is the recorder's job: here, only what it's asked to record.
    container.registerInstance(OAuthAuditRecorder, { record: recorded });
    return { container, recorded, record };
};

describe("Connected apps audit logs", () => {
    it("records an approval in every tenant the user ticked", async () => {
        const { container, recorded } = setup();
        const [handler] = container.resolveAll(GrantAfterApproveEventHandler);

        await handler.handle(new GrantAfterApproveEvent({ grant: GRANT }));

        expect(recorded).toHaveBeenCalledWith(GRANT, ["root", "acme"], {
            audit: AUDIT.OAUTH.CONNECTION.APPROVE,
            message: "Jane Doe connected Claude",
            content: { after: CONNECTION }
        });
    });

    it("records a revocation with its reason, and refresh-token reuse as its own action", async () => {
        const { container, recorded } = setup();
        const [handler] = container.resolveAll(GrantAfterRevokeEventHandler);

        await handler.handle(new GrantAfterRevokeEvent({ grant: GRANT, reason: "user" }));
        await handler.handle(
            new GrantAfterRevokeEvent({ grant: GRANT, reason: "refreshTokenReuse" })
        );

        expect(recorded).toHaveBeenNthCalledWith(1, GRANT, ["root", "acme"], {
            audit: AUDIT.OAUTH.CONNECTION.REVOKE,
            message: "Claude was disconnected: its user revoked it",
            content: { before: CONNECTION, after: { status: "revoked", reason: "user" } }
        });
        expect(recorded).toHaveBeenNthCalledWith(2, GRANT, ["root", "acme"], {
            audit: AUDIT.OAUTH.CONNECTION.REFRESH_TOKEN_REUSE,
            message: "Claude was disconnected: a refresh token was used twice",
            content: {
                before: CONNECTION,
                after: { status: "revoked", reason: "refreshTokenReuse" }
            }
        });
    });

    it("records a tenant taken off a connection in that tenant", async () => {
        const { container, recorded } = setup();
        const [handler] = container.resolveAll(GrantAfterTenantRemoveEventHandler);

        await handler.handle(
            new GrantAfterTenantRemoveEvent({ grant: GRANT, tenantId: "acme", reason: "admin" })
        );

        expect(recorded).toHaveBeenCalledWith(GRANT, ["acme"], {
            audit: AUDIT.OAUTH.CONNECTION.REMOVE_TENANT,
            message: 'Claude lost access in tenant "acme"',
            content: { before: CONNECTION, after: { removedTenant: "acme", reason: "admin" } }
        });
    });

    it("records an MCP tool call with its tenant, client and connection", async () => {
        const { container, record } = setup();
        const [handler] = container.resolveAll(McpToolAfterCallEventHandler);

        await handler.handle(
            new McpToolAfterCallEvent({
                toolName: "queryEntries",
                tenant: { id: "acme" } as Tenant,
                grant: GRANT,
                outcome: "succeeded",
                error: null
            })
        );

        expect(record).toHaveBeenCalledWith({
            audit: AUDIT.AI.MCP_TOOL.CALL,
            message: "Claude ran queryEntries",
            content: {
                after: {
                    tool: "queryEntries",
                    tenant: "acme",
                    connection: "grant-1",
                    client: {
                        id: "https://claude.ai/oauth/mcp-oauth-client-metadata",
                        name: "Claude"
                    },
                    outcome: "succeeded",
                    error: null
                }
            },
            entityId: "queryEntries"
        });
    });
});
