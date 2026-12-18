import { describe, expect, it } from "vitest";
import { Container } from "@webiny/di";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { ConnectionDto } from "~/admin/domain/types.js";
import { ConnectionsGateway } from "~/admin/features/connections/abstractions.js";
import { ConnectionsFeature } from "~/admin/features/connections/feature.js";
import { ConnectedAppsPresenterFeature } from "~/admin/presentation/connectedApps/feature.js";
import { registerAdminFakes } from "./helpers/registerAdminFakes.js";

const CLAUDE: ConnectionDto = {
    id: "grant-claude",
    clientId: "https://claude.ai/oauth/mcp-oauth-client-metadata",
    clientName: "Claude",
    redirectHost: "claude.ai",
    user: { id: "user-1", displayName: "Ada Lovelace", email: "ada@example.com" },
    tenants: [
        { id: "root", name: "Root" },
        { id: "acme", name: "Acme" }
    ],
    createdAt: "2026-12-01T10:00:00.000Z",
    lastUsedAt: null,
    expiresAt: "2026-12-08T10:00:00.000Z"
};

const DEVICE: ConnectionDto = {
    ...CLAUDE,
    id: "grant-device",
    clientId: "codex",
    clientName: "Codex",
    redirectHost: null,
    tenants: [{ id: "root", name: "Root" }],
    lastUsedAt: "2026-12-02T10:00:00.000Z"
};

// The API: the user's connections, which revoking takes away; the MCP endpoint while MCP is on.
const setup = (options: { endpoints?: boolean } = {}) => {
    const calls: string[] = [];
    let connections = [CLAUDE, DEVICE];
    let failRevoke = false;

    const container = new Container();
    ConnectionsFeature.register(container);
    ConnectedAppsPresenterFeature.register(container);
    const fakes = registerAdminFakes(container);

    container.registerInstance(ConnectionsGateway, {
        listMine: async () => {
            calls.push("listMine");
            return connections;
        },
        revokeMine: async id => {
            calls.push(`revokeMine ${id}`);
            if (failRevoke) {
                throw new GatewayError({
                    code: "OAuth/Connection/NotFound",
                    message: "This connection doesn't exist or has already ended."
                });
            }
            connections = connections.filter(connection => connection.id !== id);
            return { id, result: "revoked" };
        },
        listTenant: async () => [],
        revokeTenant: async id => ({ id, result: "revoked" }),
        listEndpoints: async () => {
            if (!options.endpoints) {
                return [];
            }
            return [{ name: "MCP server", url: "https://api.example.com/mcp" }];
        }
    });

    const { presenter } = ConnectedAppsPresenterFeature.resolve(container);
    const failRevokes = () => {
        failRevoke = true;
    };
    return {
        presenter,
        toasts: fakes.successToasts,
        errorToasts: fakes.errorToasts,
        calls,
        failRevokes
    };
};

describe("ConnectedAppsPresenter", () => {
    it("lists the user's connections with where they return, their tenants and their dates", async () => {
        const { presenter } = setup();
        await presenter.init();

        expect(presenter.vm.status).toBe("ready");
        expect(presenter.vm.showUser).toBe(false);
        expect(presenter.vm.rows).toEqual([
            {
                id: "grant-claude",
                appName: "Claude",
                returnsTo: "claude.ai",
                user: null,
                tenants: "Root, Acme",
                approved: expect.stringMatching(/^Dec 1, 2026/),
                lastUsed: "Not used yet",
                expiry: expect.stringMatching(/^Dec 8, 2026/)
            },
            expect.objectContaining({
                appName: "Codex",
                returnsTo: "Device login",
                tenants: "Root",
                lastUsed: expect.stringMatching(/^Dec 2, 2026/)
            })
        ]);
    });

    it("shows the MCP server's URL when the API lists it, and nothing when MCP is off", async () => {
        const on = setup({ endpoints: true });
        await on.presenter.init();
        expect(on.presenter.vm.endpoints).toEqual([
            { name: "MCP server", url: "https://api.example.com/mcp" }
        ]);

        const off = setup();
        await off.presenter.init();
        expect(off.presenter.vm.endpoints).toEqual([]);
    });

    it("asks before revoking, and revokes only once confirmed", async () => {
        const { presenter, calls, toasts } = setup();
        await presenter.init();

        presenter.requestRevoke("grant-claude");
        expect(presenter.vm.confirmation).toEqual({
            title: "Revoke Claude?",
            description:
                "Claude loses access in Root, Acme right away. To use it again, connect it again.",
            confirmLabel: "Revoke"
        });

        presenter.cancelRevoke();
        expect(presenter.vm.confirmation).toBe(null);
        expect(calls).toEqual(["listMine"]);

        presenter.requestRevoke("grant-claude");
        await presenter.confirmRevoke();
        expect(calls).toEqual(["listMine", "revokeMine grant-claude", "listMine"]);
        expect(presenter.vm.confirmation).toBe(null);
        expect(toasts).toEqual(["Claude was disconnected."]);
        expect(presenter.vm.rows.map(row => row.appName)).toEqual(["Codex"]);
    });

    it("shows why a revoke failed and keeps the list", async () => {
        const { presenter, failRevokes, toasts, errorToasts } = setup();
        await presenter.init();
        failRevokes();

        presenter.requestRevoke("grant-device");
        await presenter.confirmRevoke();
        expect(errorToasts).toEqual(["This connection doesn't exist or has already ended."]);
        expect(presenter.vm.revoking).toBe(false);
        expect(presenter.vm.rows).toHaveLength(2);
        expect(toasts).toEqual([]);
    });

    it("says so when nothing is connected", async () => {
        const { presenter } = setup();
        await presenter.init();
        presenter.requestRevoke("grant-claude");
        await presenter.confirmRevoke();
        presenter.requestRevoke("grant-device");
        await presenter.confirmRevoke();

        expect(presenter.vm.rows).toEqual([]);
        expect(presenter.vm.emptyMessage).toContain("No apps are connected to your account");
    });
});
