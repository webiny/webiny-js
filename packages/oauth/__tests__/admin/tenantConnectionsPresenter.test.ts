import { describe, expect, it } from "vitest";
import { Container } from "@webiny/di";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { ConnectionDto } from "~/admin/domain/types.js";
import { ConnectionsGateway } from "~/admin/features/connections/abstractions.js";
import { ConnectionsFeature } from "~/admin/features/connections/feature.js";
import { TenantConnectionsPresenterFeature } from "~/admin/presentation/tenantConnections/feature.js";
import { registerAdminFakes } from "./helpers/registerAdminFakes.js";

// Admin is open in Root (`registerAdminFakes`).
const IN_ROOT_AND_ACME: ConnectionDto = {
    id: "grant-1",
    clientId: "claude",
    clientName: "Claude",
    redirectHost: "claude.ai",
    user: { id: "user-1", displayName: "Jane Doe", email: "jane@example.com" },
    tenants: [
        { id: "root", name: "Root" },
        { id: "acme", name: "Acme" }
    ],
    createdAt: "2026-12-01T10:00:00.000Z",
    lastUsedAt: null,
    expiresAt: "2026-12-08T10:00:00.000Z"
};

const ONLY_IN_ROOT: ConnectionDto = {
    ...IN_ROOT_AND_ACME,
    id: "grant-2",
    clientName: "Codex",
    user: { id: "user-2", displayName: "Bob", email: null },
    tenants: [{ id: "root", name: "Root" }]
};

const setup = (options: { forbidden?: boolean } = {}) => {
    const calls: string[] = [];
    let connections = [IN_ROOT_AND_ACME, ONLY_IN_ROOT];

    const container = new Container();
    ConnectionsFeature.register(container);
    TenantConnectionsPresenterFeature.register(container);
    const fakes = registerAdminFakes(container);

    container.registerInstance(ConnectionsGateway, {
        listMine: async () => [],
        revokeMine: async id => ({ id, result: "revoked" }),
        listTenant: async () => {
            calls.push("listTenant");
            if (options.forbidden) {
                throw new GatewayError({
                    code: "OAuth/Connection/NotAuthorized",
                    message: "You don't have permission to manage this tenant's connected apps."
                });
            }
            return connections;
        },
        revokeTenant: async id => {
            calls.push(`revokeTenant ${id}`);
            const connection = connections.find(candidate => candidate.id === id)!;
            connections = connections.filter(candidate => candidate.id !== id);
            const result = connection.tenants.length > 1 ? "removed" : "revoked";
            return { id, result };
        },
        listEndpoints: async () => []
    });

    const { presenter } = TenantConnectionsPresenterFeature.resolve(container);
    return { presenter, toasts: fakes.successToasts, errorToasts: fakes.errorToasts, calls };
};

describe("TenantConnectionsPresenter", () => {
    it("lists every user's connections covering the tenant, with who they act for", async () => {
        const { presenter } = setup();
        await presenter.init();

        expect(presenter.vm.showUser).toBe(true);
        expect(presenter.vm.rows.map(row => [row.appName, row.user, row.tenants])).toEqual([
            ["Claude", "Jane Doe (jane@example.com)", "Root, Acme"],
            ["Codex", "Bob", "Root"]
        ]);
    });

    it("explains that revoking a connection with other tenants only takes this one off it", async () => {
        const { presenter, calls, toasts } = setup();
        await presenter.init();

        presenter.requestRevoke("grant-1");
        expect(presenter.vm.confirmation).toEqual({
            title: "Remove Root from Claude?",
            description:
                "Claude loses access in Root right away. It keeps working for Jane Doe (jane@example.com) in its other tenants, which their admins manage.",
            confirmLabel: "Remove"
        });

        await presenter.confirmRevoke();
        expect(calls).toEqual(["listTenant", "revokeTenant grant-1", "listTenant"]);
        expect(toasts).toEqual(["Claude no longer has access in Root."]);
    });

    it("explains that revoking a connection's only tenant ends it", async () => {
        const { presenter, toasts } = setup();
        await presenter.init();

        presenter.requestRevoke("grant-2");
        expect(presenter.vm.confirmation).toMatchObject({
            title: "Revoke Codex?",
            description: "Root is its only tenant, so the connection ends for Bob right away.",
            confirmLabel: "Revoke"
        });

        await presenter.confirmRevoke();
        expect(toasts).toEqual(["Codex was disconnected."]);
        expect(presenter.vm.rows.map(row => row.appName)).toEqual(["Claude"]);
    });

    it("shows why the list didn't load", async () => {
        const { presenter, errorToasts } = setup({ forbidden: true });
        await presenter.init();

        expect(presenter.vm.status).toBe("failed");
        expect(errorToasts).toEqual([
            "You don't have permission to manage this tenant's connected apps."
        ]);
        expect(presenter.vm.rows).toEqual([]);
    });
});
