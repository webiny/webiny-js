import crypto from "node:crypto";
import { expect } from "vitest";
import type { Container } from "@webiny/di";
import { createCmsTestHandler } from "@webiny/api-headless-cms-testing";
import { TestIdentity, TestPermissions } from "@webiny/api-core-testing";
import type { IdentityData } from "@webiny/api-core/features/security/IdentityContext/index.js";
import type { SecurityPermission } from "@webiny/api-core/types/security.js";
import { PublicUrls } from "@webiny/api-core/features/publicUrls/index.js";
import { PublicUrl } from "@webiny/api-core/features/publicUrls/PublicUrl.js";
import { FeatureFlags } from "@webiny/api-core/features/featureFlags/abstractions.js";
import { FeatureFlags as FeatureFlagsClass } from "@webiny/feature-flags";
import type { IFeatureFlagsDto } from "@webiny/feature-flags";
import { OAuthFeature } from "@webiny/oauth/api/index.js";
import { SigningKeysCache } from "@webiny/oauth/api/features/signingKeys/abstractions.js";
import { MemorySigningKeysCache } from "@webiny/oauth/api/features/signingKeys/MemorySigningKeysCache.js";
import { CreateTenantUseCase } from "@webiny/api-core/features/tenancy/CreateTenant/index.js";
import { UpdateTenantUseCase } from "@webiny/api-core/features/tenancy/UpdateTenant/index.js";
import { ResolveIdentityTenantsUseCase } from "@webiny/api-core/features/security/ResolveIdentityTenants/index.js";
import { Result } from "@webiny/feature/api";
import { createTestWcpLicense } from "@webiny/wcp/testing/createTestWcpLicense.js";
import { PROJECT_PACKAGE_FEATURE_NAME } from "@webiny/wcp/types.js";
import type { DecryptedWcpProjectLicense } from "@webiny/wcp/types.js";
import { McpServerFeature } from "~/api/McpServerFeature.js";
import { TenantPermissionsAuthorizer } from "./TenantPermissionsAuthorizer.js";
import { TestTenantPermissions } from "./TenantPermissionsAuthorizer.js";
import type { TenantPermissionsHolder } from "./TenantPermissionsAuthorizer.js";

export const TEST_API_URL = "https://api.example.com";
export const TEST_ADMIN_URL = "https://admin.example.com";
export const MCP_URL = `${TEST_API_URL}/mcp`;
export const REDIRECT_URI = "http://127.0.0.1:53999/callback";

export const USER: IdentityData = {
    id: "user-1",
    type: "admin",
    displayName: "Jane Doe",
    profile: { email: "jane@example.com" }
};

export interface McpTestHandlerParams {
    // The project's feature flags. None by default: the license decides.
    featureFlags?: IFeatureFlagsDto;
    // The WCP license. By default the test license plus MCP, so MCP is on.
    license?: DecryptedWcpProjectLicense;
    // Registrations after the features', which win: test tools, a config.
    setup?: (container: Container) => void;
}

export interface McpMessage {
    jsonrpc: "2.0";
    id?: number;
    method: string;
    params?: Record<string, unknown>;
}

/**
 * A CMS test API with OAuth and the MCP server in every tenant scope, as `<OAuth />` and
 * `<McpServer />` add them, and what an MCP client does against it: register itself, have the user
 * approve it in Admin, exchange the code for a token bound to `<api>/mcp`, and post JSON-RPC.
 */
/** The test license plus MCP: `aiPowerups.mcp` is on unless the config turns it off. */
export const createMcpTestLicense = (): DecryptedWcpProjectLicense => {
    const base = createTestWcpLicense();
    return {
        ...base,
        package: {
            ...base.package,
            features: {
                ...base.package.features,
                [PROJECT_PACKAGE_FEATURE_NAME.AI_POWERUPS]: {
                    enabled: true,
                    options: { mcp: true }
                }
            }
        }
    };
};

export const createMcpTestHandler = (params: McpTestHandlerParams = {}) => {
    const state = {
        // Who is signed in to Admin: only while approving. The token's user is someone else then.
        identity: USER as IdentityData | null,
        permissions: [{ name: "*" }] as SecurityPermission[],
        permissionsByIdentity: {} as Record<string, SecurityPermission[]>,
        // A user's permissions per tenant, for those `setTenantPermissions` was called for.
        tenantPermissions: { byIdentity: {}, loads: [] } as TenantPermissionsHolder,
        // The tenants the user has a user record in, besides root: what consent offers.
        identityTenants: [{ id: "root", name: "Root" }] as { id: string; name: string }[]
    };
    const flags = params.featureFlags ?? {};
    /*
     * The feature's key cache lives for the process, i.e. the whole test file. Each handler has its
     * own storage, so it gets its own cache too, shared by its requests the way a process's is.
     */
    const signingKeysCache = new MemorySigningKeysCache();

    const cms = createCmsTestHandler({
        testProjectLicense: params.license ?? createMcpTestLicense(),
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
                getApiUrl: async () => PublicUrl.from(TEST_API_URL),
                getAdminUrl: async () => PublicUrl.from(TEST_ADMIN_URL)
            });
            container.registerInstance(TestTenantPermissions, state.tenantPermissions);
            container.registerDecorator(TenantPermissionsAuthorizer);
            container.registerInstance(ResolveIdentityTenantsUseCase, {
                execute: async () => Result.ok([...state.identityTenants])
            });
            container.registerInstance(FeatureFlags, {
                get: () => FeatureFlagsClass.fromDto(flags)
            });
            OAuthFeature.register(container);
            container.registerInstance(SigningKeysCache, signingKeysCache);
            McpServerFeature.register(container);
            params.setup?.(container);
        }
    });

    const request = async (input: {
        method?: string;
        path: string;
        headers?: Record<string, string>;
        query?: Record<string, string>;
        body?: unknown;
    }) => {
        const response = await cms.handler({
            method: input.method ?? "GET",
            path: input.path,
            headers: input.headers ?? {},
            query: input.query,
            body: input.body
        });
        let body = response.body;
        if (typeof body === "string" && (body.startsWith("{") || body.startsWith("["))) {
            body = JSON.parse(body);
        }
        return { ...response, body };
    };

    const postForm = (path: string, form: Record<string, string>) => {
        return request({
            method: "POST",
            path,
            headers: { "content-type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams(form).toString()
        });
    };

    const graphql = async (query: string, variables: Record<string, unknown>, tenant: string) => {
        const [body] = await cms.invoke({
            body: { query, variables },
            headers: { "x-tenant": tenant }
        });
        return body;
    };

    /**
     * The whole connector setup, as claude.ai does it: register (RFC 7591), authorize for `resource`
     * with PKCE, the user's Allow in Admin open in `tenant` with `tenants` ticked (just `tenant`
     * unless given), and the code exchanged for tokens.
     */
    const connect = async (
        options: { tenant?: string; tenants?: string[]; resource?: string } = {}
    ) => {
        const tenant = options.tenant ?? "root";
        const tenants = options.tenants ?? [tenant];
        const resource = options.resource ?? MCP_URL;
        state.identity = USER;

        const registered = await request({
            method: "POST",
            path: "/oauth/register",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
                client_name: "Test MCP Client",
                redirect_uris: [REDIRECT_URI],
                grant_types: ["authorization_code", "refresh_token"],
                token_endpoint_auth_method: "none"
            })
        });
        expect(registered.statusCode).toBe(201);
        const clientId: string = registered.body.client_id;

        const verifier = crypto.randomBytes(32).toString("base64url");
        const challenge = crypto.createHash("sha256").update(verifier).digest("base64url");
        const authorized = await request({
            path: "/oauth/authorize",
            query: {
                response_type: "code",
                client_id: clientId,
                redirect_uri: REDIRECT_URI,
                state: "state-1",
                code_challenge: challenge,
                code_challenge_method: "S256",
                resource
            }
        });
        expect(authorized.statusCode).toBe(302);
        const requestId = new URL(authorized.headers!.location).searchParams.get("request")!;

        const decision = await graphql(
            /* GraphQL */ `
                mutation Approve($id: ID!, $tenants: [ID!]!) {
                    oauth {
                        approveAuthorizationRequest(id: $id, tenants: $tenants) {
                            data {
                                redirectUrl
                            }
                            error {
                                message
                            }
                        }
                    }
                }
            `,
            { id: requestId, tenants },
            tenant
        );
        const approved = decision.data.oauth.approveAuthorizationRequest;
        expect(approved.error).toBe(null);
        const code = new URL(approved.data.redirectUrl).searchParams.get("code")!;

        const tokens = await postForm("/oauth/token", {
            grant_type: "authorization_code",
            client_id: clientId,
            code,
            code_verifier: verifier,
            redirect_uri: REDIRECT_URI,
            resource
        });
        expect(tokens.statusCode).toBe(200);

        // From here on only the token acts: nobody is signed in to Admin.
        state.identity = null;
        return {
            clientId,
            accessToken: tokens.body.access_token as string,
            refreshToken: tokens.body.refresh_token as string
        };
    };

    /** One JSON-RPC message to `/mcp`, as a Streamable HTTP client posts it. */
    const mcp = (message: McpMessage | McpMessage[], token: string | null) => {
        const headers: Record<string, string> = {
            "content-type": "application/json",
            accept: "application/json, text/event-stream",
            "mcp-protocol-version": "2025-06-18"
        };
        if (token) {
            headers.authorization = `Bearer ${token}`;
        }
        return request({ method: "POST", path: "/mcp", headers, body: JSON.stringify(message) });
    };

    let nextId = 1;
    const callTool = async (token: string, name: string, args: Record<string, unknown> = {}) => {
        const response = await mcp(
            {
                jsonrpc: "2.0",
                id: nextId++,
                method: "tools/call",
                params: { name, arguments: args }
            },
            token
        );
        expect(response.statusCode).toBe(200);
        return response.body;
    };

    const listTools = async (token: string): Promise<{ name: string; [key: string]: any }[]> => {
        const response = await mcp({ jsonrpc: "2.0", id: nextId++, method: "tools/list" }, token);
        expect(response.statusCode).toBe(200);
        return response.body.result.tools;
    };

    // The token's user's permissions: a role change, as the next request sees it.
    const setPermissions = (identityId: string, permissions: SecurityPermission[]) => {
        state.permissionsByIdentity[identityId] = permissions;
    };

    // The token's user's permissions in one tenant: their roles there, as the next request sees them.
    const setTenantPermissions = (
        identityId: string,
        tenantId: string,
        permissions: SecurityPermission[]
    ) => {
        const byTenant = state.tenantPermissions.byIdentity[identityId] ?? {};
        byTenant[tenantId] = permissions;
        state.tenantPermissions.byIdentity[identityId] = byTenant;
    };

    // How many times `identityId`'s permissions in `tenantId` were loaded, for those set above.
    const countPermissionLoads = (identityId: string, tenantId: string): number => {
        return state.tenantPermissions.loads.filter(load => {
            return load.identity === identityId && load.tenant === tenantId;
        }).length;
    };

    const getRootContainer = async (): Promise<Container> => {
        const { container } = await cms.getContext<{ container: Container }>();
        return container;
    };

    // A sub-tenant, enabled, in which the user has a user record: consent offers it.
    const createTenant = async (id: string, name: string) => {
        const root = await getRootContainer();
        const created = await root.resolve(CreateTenantUseCase).execute({
            id,
            name,
            description: "",
            tags: [],
            parent: "root"
        });
        expect(created.isOk()).toBe(true);
        // A new tenant starts disabled.
        const enabled = await root.resolve(UpdateTenantUseCase).execute(id, { status: "enabled" });
        expect(enabled.isOk()).toBe(true);
        state.identityTenants.push({ id, name });
    };

    // Who is signed in to Admin, for GraphQL calls a person makes there; `null` signs out.
    const signIn = (identity: IdentityData | null) => {
        state.identity = identity;
    };

    return {
        ...cms,
        graphql,
        signIn,
        request,
        postForm,
        connect,
        mcp,
        callTool,
        listTools,
        setPermissions,
        setTenantPermissions,
        countPermissionLoads,
        getRootContainer,
        createTenant
    };
};
