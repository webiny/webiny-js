import { expect } from "vitest";
import { createRegisterExtensionPlugin } from "@webiny/handler";
import type { TenantScope } from "@webiny/api-core/exports/api/tenancy.js";
import { UserTenants } from "@webiny/api-core/domain/users/UserTenants.js";
import { GlobalKeyValueStore } from "@webiny/api-core/features/keyValueStore/index.js";
import { AdminUsersRepository } from "@webiny/api-core/features/users/shared/abstractions.js";
import { AdminUsersStorageOperations } from "@webiny/api-core/features/users/shared/storageAbstractions.js";
import { FindUserRecordsUseCase } from "@webiny/api-core/features/users/FindUserRecords/index.js";
import { UserTenantsRepository } from "@webiny/api-core/features/users/UserTenants/index.js";
import { JwtIdentityProvider } from "@webiny/api-core/idp/index.js";
import type { AdminUser } from "@webiny/api-core/types/users.js";
import { MailTransportFactory } from "@webiny/api-mailer/domain/MailTransport/abstractions.js";
import type { MailTransport } from "@webiny/api-mailer/domain/MailTransport/abstractions.js";
import { SaveCredentialStorageOperation } from "@webiny/self-hosted-auth";
import { Hasher } from "@webiny/self-hosted-auth";
import { TokenIssuer } from "@webiny/self-hosted-auth";
import { unwrap } from "../../../api-composition-aws-ddb/__tests__/tenantCopy/contract/cmsContent.js";
import { createCopyProbe } from "../../../api-composition-aws-ddb/__tests__/tenantCopy/contract/copyProbe.js";
import type { CopyProbeAction } from "../../../api-composition-aws-ddb/__tests__/tenantCopy/contract/copyProbe.js";
import { createMultiStorageServer } from "../createMultiStorageServer.js";
import type { MultiStorageServer } from "../createMultiStorageServer.js";
import { installAndLogIn } from "../installAndLogIn.js";
import { LOGIN } from "../installAndLogIn.js";

export const PG_A = "pg-a";
export const PG_B = "pg-b";

const OKTA_ISSUER = "test-okta";
const KEY_VALUE_TABLES = ["webiny_core_key_value", "webiny_core_key_value_collection"];

interface UserArgs {
    id: string;
    email: string;
    password?: string;
}

const toUser = ({ id, email }: UserArgs) => {
    return { id, email, displayName: id, createdOn: new Date().toISOString() } as AdminUser;
};

/* They run in the scope of the tenant they're called with. */
const actions = {
    /* A user with roles in one tenant, as linking an account creates it. */
    addUser: (scope: TenantScope.Interface, args: UserArgs) => {
        return unwrap(scope.resolve(AdminUsersRepository).create(toUser(args)));
    },
    removeUser: (scope: TenantScope.Interface, args: UserArgs) => {
        return unwrap(scope.resolve(AdminUsersRepository).delete(toUser(args)));
    },
    /* As a version without root's maps stored them. */
    storeOldUser: (scope: TenantScope.Interface, args: UserArgs) => {
        return scope.resolve(AdminUsersStorageOperations).createUser({ user: toUser(args) });
    },
    storeOldLogin: async (scope: TenantScope.Interface, args: UserArgs) => {
        await scope.resolve(AdminUsersStorageOperations).createUser({ user: toUser(args) });
        const now = new Date().toISOString();
        await scope.resolve(SaveCredentialStorageOperation).execute({
            credential: {
                userId: args.id,
                email: args.email,
                passwordHash: await scope.resolve(Hasher).hash(args.password!),
                createdOn: now,
                updatedOn: now
            }
        });
    },
    /* As if all logins of the storage had been added to root's map. */
    markLoginsIndexed: (scope: TenantScope.Interface, { storage }: { storage: string }) => {
        const record = { storage, after: null };
        const collection = "selfHostedAuth:indexedStorages";
        const store = scope.resolve(GlobalKeyValueStore);
        return unwrap(store.set(`${collection}:${storage}`, record, { collection }));
    },
    /* As if the storage had been asked for the user, without finding a tenant. */
    markUserAsked: (
        scope: TenantScope.Interface,
        { id, storage }: { id: string; storage: string }
    ) => {
        const asked = { userId: id, storageIds: [storage], known: UserTenants.none() };
        return unwrap(scope.resolve(UserTenantsRepository).markAsked(asked));
    },
    issueToken: async (scope: TenantScope.Interface, { id }: UserArgs) => {
        const email = `${id}@example.com`;
        const { token } = await scope.resolve(TokenIssuer).issue({ userId: id, email });
        return token;
    },
    findRecords: async (scope: TenantScope.Interface, { id }: UserArgs) => {
        const found = await scope.resolve(FindUserRecordsUseCase).execute(id);
        return found.isFail()
            ? { error: found.error.code }
            : { tenants: found.value.map(user => user.tenant).sort() };
    }
};

/* Signs users in the way Okta and Auth0 do: the identity provider decides, not a user record. */
class TestOktaIdentityProvider implements JwtIdentityProvider.Interface {
    isApplicable(payload: JwtIdentityProvider.JwtPayload) {
        return payload.iss === OKTA_ISSUER;
    }

    async getIdentity(_: string, { payload }: JwtIdentityProvider.Jwt) {
        const id = String(payload.sub);
        return {
            id,
            displayName: id,
            type: "admin",
            profile: { email: `${id}@example.com`, external: true },
            context: { canAccessTenant: true }
        } as JwtIdentityProvider.IdentityData;
    }
}

const testOkta = createRegisterExtensionPlugin(({ container }) => {
    container.register(
        JwtIdentityProvider.createImplementation({
            implementation: TestOktaIdentityProvider,
            dependencies: []
        })
    );
});

const createMailbox = () => {
    const codes: Record<string, string> = {};
    class MailboxTransportFactory implements MailTransportFactory.Interface {
        public readonly name = "Test/Mailbox";

        async createTransport() {
            return {
                name: this.name,
                send: async ({ to, text }: MailTransport.SendParams) => {
                    codes[to?.[0] ?? ""] = text?.match(/code is (\d+)\./)?.[1] ?? "";
                    return { result: true, error: null };
                }
            };
        }
    }
    const extension = createRegisterExtensionPlugin(({ container }) => {
        container.register(
            MailTransportFactory.createImplementation({
                implementation: MailboxTransportFactory,
                dependencies: []
            })
        );
    });
    return { codes, extension };
};

const SECURITY_LOGIN = /* GraphQL */ `
    mutation {
        security {
            login {
                data {
                    ... on SecurityIdentity {
                        id
                        tenants {
                            id
                        }
                    }
                    ... on SecurityLoginTenantSelection {
                        tenants {
                            id
                        }
                    }
                }
                error {
                    code
                }
            }
        }
    }
`;

const CREATE_USER = /* GraphQL */ `
    mutation CreateUser($data: AdminUsersCreateInput!) {
        adminUsers {
            createUser(data: $data) {
                data {
                    id
                }
                error {
                    code
                }
            }
        }
    }
`;

const DELETE_USER = /* GraphQL */ `
    mutation DeleteUser($id: ID!) {
        adminUsers {
            deleteUser(id: $id) {
                data
                error {
                    code
                }
            }
        }
    }
`;

/*
 * A server with root on one Postgres and two more Postgres storages, with self-hosted logins and an
 * external identity provider, and what a person does to sign in to it.
 */
export class SignInServer {
    private constructor(
        public readonly server: MultiStorageServer,
        public readonly adminToken: string,
        /* The last reset code mailed to each address. */
        public readonly codes: Record<string, string>
    ) {}

    static async start(
        extensions: unknown[] = [],
        moreActions: Record<string, CopyProbeAction> = {}
    ): Promise<SignInServer> {
        const { codes, extension } = createMailbox();
        const server = await createMultiStorageServer({
            defaultStorage: "pglite",
            extraStorages: [PG_A, PG_B],
            extensions: [
                createCopyProbe({ ...actions, ...moreActions }),
                extension,
                testOkta,
                ...extensions
            ]
        });
        const token = await installAndLogIn(server);
        return new SignInServer(server, token, codes);
    }

    async send(query: string, variables = {}, options: { token?: string; tenant?: string } = {}) {
        const { body } = await this.server.graphql(query, variables, options);
        if (body.errors) {
            throw new Error(JSON.stringify(body.errors));
        }
        return body.data;
    }

    async run(action: string, args: Record<string, unknown>) {
        const query = `mutation Probe($action: String!, $args: JSON!) {
            copyProbe(action: $action, args: $args)
        }`;
        const token = this.adminToken;
        return (await this.send(query, { action, args }, { token })).copyProbe;
    }

    async createTenant(tenant: string, storage: string) {
        await this.run("createTenant", { tenant, storage });
    }

    /* Checks an email and a password. `tenant` is the last one used in the browser. */
    async signIn(email: string, password: string, tenant = "root") {
        const data = await this.send(LOGIN, { email, password }, { tenant });
        const { data: login, error } = data.selfHostedAuthLogin;
        return { token: login?.token as string | undefined, code: error?.code };
    }

    /* Unsigned: the test's identity provider doesn't check it. */
    oktaToken(id: string): string {
        const encode = (part: object) => Buffer.from(JSON.stringify(part)).toString("base64url");
        const header = encode({ alg: "HS256", typ: "JWT" });
        const payload = encode({ iss: OKTA_ISSUER, sub: id });
        return `${header}.${payload}.unsigned`;
    }

    /* A token of the user, as if they had signed in with a password. */
    nativeToken(id: string): Promise<string> {
        return this.run("issueToken", { tenant: "root", id });
    }

    /* What the admin app calls after it: the user's tenants, and whether they're logged in. */
    async enter(token: string, tenant = "root") {
        const { data, error } = (await this.send(SECURITY_LOGIN, {}, { token, tenant })).security
            .login;
        return {
            isLoggedIn: Boolean(data?.id),
            tenants: data?.tenants.map((tenant: { id: string }) => tenant.id),
            code: error?.code
        };
    }

    async createUser(tenant: string, email: string, password = "first-password") {
        const token = this.adminToken;
        const data = { email, password, firstName: "Some", lastName: "One" };
        const { createUser } = (await this.send(CREATE_USER, { data }, { token, tenant }))
            .adminUsers;
        return {
            id: createUser.data?.id as string | undefined,
            code: createUser.error?.code as string | undefined
        };
    }

    async deleteUser(tenant: string, id: string) {
        const token = this.adminToken;
        const data = await this.send(DELETE_USER, { id }, { token, tenant });
        expect(data.adminUsers.deleteUser).toEqual({ data: true, error: null });
    }

    /* The emails with a login in a storage's own database. */
    loginsOn(storage: string): Promise<string[]> {
        const knex = this.server.connections[storage];
        return knex("webiny_self_hosted_credentials").orderBy("email").pluck("email");
    }

    /* Until the task that the first sign-in starts has added every storage's logins to root's map. */
    async waitForExistingLogins() {
        const storages = ["default", PG_A, PG_B];
        await expect
            .poll(
                async () => {
                    const rows = await this.server.connections
                        .default("webiny_core_key_value")
                        .where("key", "like", "selfHostedAuth:indexedStorages:%")
                        .select("value");
                    const records = rows.map(({ value }) => {
                        return typeof value === "string" ? JSON.parse(value) : value;
                    });
                    const done = records.filter(({ after }) => after === null);
                    return done.map(({ storage }) => storage).sort();
                },
                { timeout: 10_000 }
            )
            .toEqual(storages.sort());
    }

    /* Back to before root had maps of users and emails. */
    async forgetMaps() {
        const [task] = await this.server.connections
            .default("webiny_core_key_value")
            .where("key", "selfHostedAuth:indexingStarted");
        if (task) {
            // It would write to the emptied map.
            await this.waitForExistingLogins();
        }
        for (const table of KEY_VALUE_TABLES) {
            await this.server.connections
                .default(table)
                .where("key", "like", "selfHostedAuth:%")
                .orWhere("key", "like", "userTenants:%")
                .delete();
        }
    }

    close() {
        return this.server.close();
    }
}
