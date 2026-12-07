import type { Container } from "@webiny/di";
import { createCmsTestHandler } from "@webiny/api-headless-cms-testing";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import type { TenantScope } from "@webiny/api-core/exports/api/tenancy.js";
import type { Tenant } from "@webiny/api-core/types/tenancy.js";
import type { IdentityData } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { OAuthFeature } from "~/OAuthFeature.js";
import { SigningKeysCache } from "~/features/signingKeys/abstractions.js";
import { MemorySigningKeysCache } from "~/features/signingKeys/MemorySigningKeysCache.js";

export interface OAuthTestHandlerParams {
    // `false` leaves the OAuth feature out, as a project with `oauth: false` does.
    oauth?: boolean;
    // Registrations after the OAuth feature's, which win.
    setup?: (container: Container) => void;
    // `null`: no signed-in user, as on `/oauth/token`.
    identity?: IdentityData | null;
}

export interface OAuthTestRequest {
    method?: "GET" | "POST";
    path: string;
    headers?: Record<string, string>;
}

/** A CMS test API with the OAuth feature in every tenant scope, as `<OAuth />` adds it. */
export const createOAuthTestHandler = (params: OAuthTestHandlerParams = {}) => {
    /*
     * The feature's cache lives for the process, i.e. the whole test file. Each handler has its own
     * storage, so it gets its own cache too, shared by its requests the way a process's is.
     */
    const signingKeysCache = new MemorySigningKeysCache();

    const cms = createCmsTestHandler({
        identity: params.identity,
        setup: container => {
            if (params.oauth !== false) {
                OAuthFeature.register(container);
                container.registerInstance(SigningKeysCache, signingKeysCache);
            }
            params.setup?.(container);
        }
    });

    // Root's scope, after one request has gone through it.
    const getRootContainer = async (): Promise<Container> => {
        const { container } = await cms.getContext<{ container: Container }>();
        return container;
    };

    // A tenant's scope, entered from root's, for code that runs on behalf of a sub-tenant.
    const withTenant = async <T>(
        tenantId: string,
        cb: (scope: TenantScope.Interface) => Promise<T>
    ) => {
        const root = await getRootContainer();
        const tenant = createTenant(tenantId);
        return root.resolve(TenantScopes).withTenant(tenant, cb);
    };

    // The response, with a JSON body parsed.
    const request = async (params: OAuthTestRequest) => {
        const response = await cms.handler({
            method: params.method ?? "GET",
            path: params.path,
            headers: params.headers ?? {}
        });

        let body = response.body;
        if (typeof body === "string" && body.startsWith("{")) {
            body = JSON.parse(body);
        }
        return { ...response, body };
    };

    return { ...cms, getRootContainer, withTenant, request, signingKeysCache };
};

const createTenant = (id: string): Tenant => {
    const now = new Date().toISOString();
    return {
        id,
        name: id,
        description: "",
        status: "enabled",
        isInstalled: true,
        settings: {},
        tags: [],
        parent: "root",
        path: `root/${id}`,
        createdOn: now,
        savedOn: now
    };
};
