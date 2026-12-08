import { describe, expect, it } from "vitest";
import { Container } from "@webiny/di";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { AuthorizationRequestDto } from "~/admin/domain/types.js";
import { AuthorizationRequestGateway } from "~/admin/features/authorizationRequests/abstractions.js";
import { AuthorizationRequestsFeature } from "~/admin/features/authorizationRequests/feature.js";
import { AuthorizePresenterFeature } from "~/admin/presentation/authorize/feature.js";
import { registerAdminFakes } from "./helpers/registerAdminFakes.js";

const REQUEST: AuthorizationRequestDto = {
    id: "req-1",
    clientId: "4f3c2a1b0e9d8c7b6a5f4e3d2c1b0a99",
    clientName: "Claude Code",
    clientRegistration: "dynamic",
    clientLogoUri: "https://claude.ai/logo.png",
    clientUri: null,
    redirectHost: "127.0.0.1:53682",
    tenant: { id: "root", name: "Root" },
    tenants: [
        { id: "root", name: "Root" },
        { id: "acme", name: "Acme" }
    ],
    expiresAt: "2026-12-07T10:10:00.000Z"
};

const notFound = () => {
    return new GatewayError({
        code: "OAuth/AuthorizationRequest/NotFound",
        message:
            "This sign-in request has expired or was already used. Start the sign-in again from the app that sent you here.",
        data: { id: "req-1" }
    });
};

interface ApiState {
    request: AuthorizationRequestDto | null | GatewayError;
    approve: GatewayError | null;
    calls: string[];
    // While set, `get` waits for it: a slow load.
    hold: Promise<void> | null;
}

const setup = (api: Partial<ApiState> = {}) => {
    const state: ApiState = { request: REQUEST, approve: null, calls: [], hold: null, ...api };

    const container = new Container();
    AuthorizationRequestsFeature.register(container);
    AuthorizePresenterFeature.register(container);
    const fakes = registerAdminFakes(container);

    container.registerInstance(AuthorizationRequestGateway, {
        get: async id => {
            state.calls.push(`get ${id}`);
            const request = state.request;
            if (state.hold) {
                await state.hold;
            }
            if (request instanceof GatewayError) {
                throw request;
            }
            return request;
        },
        getClient: async () => {
            throw new Error("The consent screen asks for the whole request.");
        },
        approve: async (id, tenants) => {
            state.calls.push(`approve ${id} in ${tenants.join(",")}`);
            if (state.approve) {
                throw state.approve;
            }
            return { redirectUrl: `http://127.0.0.1:53682/callback?code=c0de&state=s&iss=api` };
        },
        deny: async id => {
            state.calls.push(`deny ${id}`);
            return {
                redirectUrl: `http://127.0.0.1:53682/callback?error=access_denied&state=s&iss=api`
            };
        }
    });

    const { presenter } = AuthorizePresenterFeature.resolve(container);
    return { presenter, state, fakes };
};

describe("AuthorizePresenter", () => {
    it("shows the client, the tenants with the current one ticked, and what the client will be able to do", async () => {
        const { presenter } = setup();

        const loading = presenter.init("req-1");
        expect(presenter.vm.status).toBe("loading");
        await loading;

        expect(presenter.vm.status).toBe("consent");
        expect(presenter.vm.consent).toEqual({
            clientName: "Claude Code",
            clientLogoUri: "https://claude.ai/logo.png",
            clientNote: "Claude Code registered itself with Webiny, so its name isn't verified.",
            statement: "Claude Code will be able to do everything you can do in Root.",
            details: "After you answer, your browser returns to Claude Code at 127.0.0.1:53682.",
            signedInAs: "Ada Lovelace",
            tenantIds: ["root"],
            tenantOptions: [
                { label: "Root", value: "root" },
                { label: "Acme", value: "acme" }
            ],
            answering: false,
            canAllow: true
        });
    });

    it("names an app identified by its metadata document by the site it's on", async () => {
        const { presenter } = setup({
            request: {
                ...REQUEST,
                clientId: "https://claude.ai/oauth/claude-code-client-metadata",
                clientRegistration: "metadataDocument"
            }
        });

        await presenter.init("req-1");

        expect(presenter.vm.consent?.clientNote).toBe(
            "Claude Code is identified by its website, claude.ai."
        );
    });

    it("shows no logo that isn't https", async () => {
        const { presenter } = setup({
            request: { ...REQUEST, clientLogoUri: "http://tracker.example.com/pixel.png" }
        });

        await presenter.init("req-1");

        expect(presenter.vm.consent?.clientLogoUri).toBe(null);
    });

    it("still offers the tenant as a choice to a user with access in one tenant only", async () => {
        const { presenter } = setup({
            request: { ...REQUEST, tenants: [{ id: "root", name: "Root" }] }
        });
        await presenter.init("req-1");

        expect(presenter.vm.consent?.tenantIds).toEqual(["root"]);
        expect(presenter.vm.consent?.tenantOptions).toEqual([{ label: "Root", value: "root" }]);
    });

    it("explains an expired or used request", async () => {
        const { presenter } = setup({ request: notFound() });
        await presenter.init("req-1");

        expect(presenter.vm.status).toBe("error");
        expect(presenter.vm.consent).toBeNull();
        expect(presenter.vm.error).toBe(
            "This sign-in request has expired or was already used. Start the sign-in again from the app that sent you here."
        );
    });

    it("explains a link without a request", async () => {
        const { presenter, state } = setup();
        await presenter.init(undefined);

        expect(presenter.vm.status).toBe("error");
        expect(presenter.vm.error).toContain("no sign-in request");
        expect(state.calls).toEqual([]);
    });

    it("on Allow, approves the request and sends the browser back to the client with the code", async () => {
        const { presenter, state, fakes } = setup();
        await presenter.init("req-1");

        const allowing = presenter.allow();
        expect(presenter.vm.consent?.answering).toBe(true);
        await allowing;

        expect(state.calls).toEqual(["get req-1", "approve req-1 in root"]);
        expect(fakes.leftTo).toEqual(["http://127.0.0.1:53682/callback?code=c0de&state=s&iss=api"]);
        expect(presenter.vm.status).toBe("leaving");
        expect(presenter.vm.leavingMessage).toBe("You allowed Claude Code. Returning you to it...");
    });

    it("on Deny, sends the browser back to the client with access_denied", async () => {
        const { presenter, state, fakes } = setup();
        await presenter.init("req-1");
        await presenter.deny();

        expect(state.calls).toEqual(["get req-1", "deny req-1"]);
        expect(fakes.leftTo).toEqual([
            "http://127.0.0.1:53682/callback?error=access_denied&state=s&iss=api"
        ]);
        expect(presenter.vm.leavingMessage).toBe("You denied Claude Code. Returning you to it...");
    });

    it("keeps the consent on screen with the error when approving fails", async () => {
        const { presenter, fakes } = setup({
            approve: new GatewayError({
                code: "OAuth/Tenant/NoAccess",
                message: "You have no access in this tenant.",
                data: { tenant: "root" }
            })
        });
        await presenter.init("req-1");
        await presenter.allow();

        expect(presenter.vm.status).toBe("consent");
        expect(presenter.vm.consent?.answering).toBe(false);
        expect(presenter.vm.error).toBe("You have no access in this tenant.");
        expect(fakes.leftTo).toEqual([]);
    });

    it("shows the expired-request error when the request is gone by the time Allow is clicked", async () => {
        const { presenter } = setup({ approve: notFound() });
        await presenter.init("req-1");
        await presenter.allow();

        expect(presenter.vm.status).toBe("error");
        expect(presenter.vm.consent).toBeNull();
    });

    it("ticking several tenants names them all and approves the grant for each", async () => {
        const { presenter, state, fakes } = setup({
            request: {
                ...REQUEST,
                tenants: [...REQUEST.tenants, { id: "beta", name: "Beta" }]
            }
        });
        await presenter.init("req-1");

        presenter.selectTenants(["acme", "root"]);
        expect(presenter.vm.consent?.tenantIds).toEqual(["root", "acme"]);
        expect(presenter.vm.consent?.statement).toBe(
            "Claude Code will be able to do everything you can do in Root and Acme."
        );

        presenter.selectTenants(["root", "acme", "beta"]);
        expect(presenter.vm.consent?.statement).toBe(
            "Claude Code will be able to do everything you can do in Root, Acme and Beta."
        );

        await presenter.allow();
        expect(state.calls).toEqual(["get req-1", "approve req-1 in root,acme,beta"]);
        // Picking tenants never reloads Admin in another tenant.
        expect(fakes.tenantSwitches).toEqual([]);
    });

    it("disables Allow while no tenant is ticked, and doesn't approve", async () => {
        const { presenter, state } = setup();
        await presenter.init("req-1");

        presenter.selectTenants([]);
        expect(presenter.vm.consent?.canAllow).toBe(false);
        expect(presenter.vm.consent?.statement).toBe("Pick the tenants Claude Code may work in.");

        await presenter.allow();
        expect(state.calls).toEqual(["get req-1"]);
    });

    it("ignores tenants the user can't pick", async () => {
        const { presenter } = setup();
        await presenter.init("req-1");

        presenter.selectTenants(["acme", "someone-elses"]);

        expect(presenter.vm.consent?.tenantIds).toEqual(["acme"]);
    });

    it("ignores a load that finishes after a newer one started", async () => {
        const { presenter, state } = setup();
        let finishFirst = () => {};
        state.hold = new Promise(resolve => {
            finishFirst = resolve;
        });
        const first = presenter.init("req-old");

        state.hold = null;
        state.request = { ...REQUEST, id: "req-2", clientName: "Second" };
        await presenter.init("req-2");
        finishFirst();
        await first;

        expect(presenter.vm.consent?.clientName).toBe("Second");
    });
});
