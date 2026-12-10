import type { Container } from "@webiny/di";
import { createCmsTestHandler } from "@webiny/api-headless-cms-testing";
import { TestIdentity, TestPermissions } from "@webiny/api-core-testing";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import type { TenantScope } from "@webiny/api-core/exports/api/tenancy.js";
import type { Tenant } from "@webiny/api-core/types/tenancy.js";
import type { IdentityData } from "@webiny/api-core/features/security/IdentityContext/index.js";
import type { SecurityPermission } from "@webiny/api-core/types/security.js";
import { PublicUrls } from "@webiny/api-core/features/publicUrls/index.js";
import { PublicUrl } from "@webiny/api-core/features/publicUrls/PublicUrl.js";
import { OAuthFeature } from "~/api/OAuthFeature.js";
import { OAuthConfig } from "~/api/domain/OAuthConfig.js";
import type { OAuthConfigInput } from "~/api/domain/OAuthConfig.js";
import { OAuthConfig as OAuthConfigAbstraction } from "~/api/features/config/abstractions.js";
import { SigningKeysCache } from "~/api/features/signingKeys/abstractions.js";
import { MemorySigningKeysCache } from "~/api/features/signingKeys/MemorySigningKeysCache.js";
import { ClientMetadataDocumentCache } from "~/api/features/clients/abstractions.js";
import { MemoryClientMetadataDocumentCache } from "~/api/features/clients/MemoryClientMetadataDocumentCache.js";
import { TestOAuthClients } from "./TestOAuthClients.js";

export const TEST_API_URL = "https://api.example.com";
export const TEST_ADMIN_URL = "https://admin.example.com";

const DEFAULT_IDENTITY: IdentityData = {
    id: "id-12345678",
    type: "admin",
    displayName: "John Doe"
};

export interface OAuthTestHandlerParams {
    // `false` leaves the OAuth feature out, as a project with `oauth: false` does.
    oauth?: boolean;
    // Registrations after the OAuth feature's, which win.
    setup?: (container: Container) => void;
    // Who is signed in to Admin. `null`: nobody, as on `/oauth/token`. Change it with `signIn`.
    identity?: IdentityData | null;
    // The URLs the API knows for itself and the Admin app. `null`: it doesn't know one.
    apiUrl?: string | null;
    adminUrl?: string | null;
    // Lifetimes and the client policy, as the project's `OAuth` build param sets them.
    config?: Omit<OAuthConfigInput, "signingKey">;
}

export interface OAuthTestRequest {
    method?: "GET" | "POST";
    path: string;
    headers?: Record<string, string>;
    query?: Record<string, string>;
    body?: unknown;
}

/**
 * A CMS test API with the OAuth feature in every tenant scope, as `<OAuth />` adds it. The user
 * signed in to Admin and everyone's permissions can change between requests, the way a role change
 * or a sign-in does: they are read when each request starts.
 */
export const createOAuthTestHandler = (params: OAuthTestHandlerParams = {}) => {
    /*
     * The feature's cache lives for the process, i.e. the whole test file. Each handler has its own
     * storage, so it gets its own cache too, shared by its requests the way a process's is.
     */
    const signingKeysCache = new MemorySigningKeysCache();
    const clientMetadataDocumentCache = new MemoryClientMetadataDocumentCache();

    const state = {
        identity: params.identity === undefined ? DEFAULT_IDENTITY : params.identity,
        // The signed-in user's permissions.
        permissions: [{ name: "*" }] as SecurityPermission[],
        // Everyone else's, by identity id: what a token's user gets, since a token request has
        // nobody signed in.
        permissionsByIdentity: {} as Record<string, SecurityPermission[]>,
        apiUrl: params.apiUrl === undefined ? TEST_API_URL : params.apiUrl
    };

    const adminUrl = params.adminUrl === undefined ? TEST_ADMIN_URL : params.adminUrl;

    /*
     * The permissions are read where the authorizer is built, which may be the root container: both
     * get the same objects, and they change in place.
     */
    const cms = createCmsTestHandler({
        identity: state.identity,
        permissions: state.permissions,
        permissionsByIdentity: state.permissionsByIdentity,
        setup: container => {
            container.registerInstance(TestIdentity, state.identity);
            container.registerInstance(TestPermissions, {
                list: state.permissions,
                byIdentity: state.permissionsByIdentity
            });
            container.registerInstance(PublicUrls, {
                getApiUrl: async () => PublicUrl.from(state.apiUrl),
                getAdminUrl: async () => PublicUrl.from(adminUrl)
            });

            if (params.oauth !== false) {
                OAuthFeature.register(container);
                container.registerInstance(SigningKeysCache, signingKeysCache);
                container.registerInstance(
                    ClientMetadataDocumentCache,
                    clientMetadataDocumentCache
                );
                // The client most tests log in with: see `TEST_CLIENT_ID`.
                container.registerDecorator(TestOAuthClients);
                if (params.config) {
                    container.registerInstance(
                        OAuthConfigAbstraction,
                        OAuthConfig.create(params.config)
                    );
                }
            }
            params.setup?.(container);
        }
    });

    const signIn = (identity: IdentityData | null) => {
        state.identity = identity;
    };

    // The API is reached at another URL from the next request on, as after adding a custom domain.
    const moveApi = (url: string | null) => {
        state.apiUrl = url;
    };

    // A token's user's permissions: a role change, as the next request sees it.
    const setPermissions = (identityId: string, permissions: SecurityPermission[]) => {
        state.permissionsByIdentity[identityId] = permissions;
    };

    // The permissions of the user signed in to Admin.
    const setSignedInPermissions = (permissions: SecurityPermission[]) => {
        state.permissions.splice(0, state.permissions.length, ...permissions);
    };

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
            headers: params.headers ?? {},
            query: params.query,
            body: params.body
        });

        let body = response.body;
        if (typeof body === "string" && body.startsWith("{")) {
            body = JSON.parse(body);
        }
        return { ...response, body };
    };

    // A form-encoded POST, as an OAuth client sends it.
    const postForm = async (
        path: string,
        form: Record<string, string>,
        headers: Record<string, string> = {}
    ) => {
        return request({
            method: "POST",
            path,
            headers: { "content-type": "application/x-www-form-urlencoded", ...headers },
            body: new URLSearchParams(form).toString()
        });
    };

    // A JSON POST, as a client registers itself (RFC 7591).
    const postJson = async (path: string, body: unknown) => {
        return request({
            method: "POST",
            path,
            headers: { "content-type": "application/json" },
            body: JSON.stringify(body)
        });
    };

    return {
        ...cms,
        getRootContainer,
        withTenant,
        request,
        postForm,
        postJson,
        signIn,
        moveApi,
        setPermissions,
        setSignedInPermissions,
        signingKeysCache
    };
};

export const createTenant = (id: string): Tenant => {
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
