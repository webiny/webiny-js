import type { TenantScope } from "@webiny/api-core/exports/api/tenancy.js";
import { GlobalKeyValueStore } from "@webiny/api-core/features/keyValueStore/abstractions.js";
import { KeyValueStore } from "@webiny/api-core/features/keyValueStore/abstractions.js";
import { SecurityStorageOperations } from "@webiny/api-core/features/security/shared/abstractions.js";
import { AdminUsersStorageOperations } from "@webiny/api-core/features/users/shared/storageAbstractions.js";
import { AuditLogsStorage } from "@webiny/api-audit-logs/abstractions.js";
import { unwrap } from "./cmsContent.js";

const DAY = 24 * 3600 * 1000;
const CREATED_ON = "2026-03-04T05:06:07.890Z";
const createdBy = { id: "author", displayName: "Author", type: "admin" };

export const role = (id: string, slug: string | undefined = id) => ({
    id,
    slug,
    name: `Role ${id}`,
    description: "Edits everything",
    system: false,
    permissions: [{ name: "cms.*", models: ["article"], rwd: "rw" }],
    createdOn: CREATED_ON,
    createdBy
});

const team = (id: string) => ({
    id,
    slug: id,
    name: `Team ${id}`,
    description: "Many people",
    system: false,
    roles: ["editor"],
    createdOn: CREATED_ON,
    createdBy
});

export const apiKey = (id: string, token: string) => ({
    id,
    slug: id,
    name: `Key ${id}`,
    description: "For a site",
    token,
    permissions: [{ name: "content.i18n" }],
    createdOn: CREATED_ON,
    createdBy
});

export const user = (id: string, email: string) => ({
    id,
    email,
    displayName: `User ${id}`,
    firstName: "User",
    lastName: id,
    roles: ["editor"],
    teams: ["writers"],
    external: false,
    createdOn: CREATED_ON,
    createdBy
});

export const storeAuditLog = async (
    scope: TenantScope.Interface,
    { id, expiresAt = Date.now() + 30 * DAY }: { id: string; expiresAt?: number }
) => {
    const stored = await scope.resolve(AuditLogsStorage).store({
        data: {
            id,
            tenant: scope.tenant.id,
            createdBy,
            createdOn: new Date(CREATED_ON),
            app: "cms",
            action: "update",
            message: `Changed ${id}`,
            entity: "entry",
            entityId: `${id}#0001`,
            tags: ["cms", "entry"],
            expiresAt: new Date(expiresAt),
            content: JSON.stringify({ before: { title: "a" }, after: { title: "b\u0000" } })
        }
    });
    if (!stored.success) {
        throw stored.error;
    }
};

export const storeKeyValue = async (
    scope: TenantScope.Interface,
    { key, value, collection, expiresAt }: any
) => {
    const options = { collection, expiresAt: expiresAt && new Date(expiresAt) };
    await unwrap(scope.resolve(KeyValueStore).set(key, value, options));
};

/* Raw records, so that DynamoDB can have what its use cases refuse. The ids have the tenant's. */
export const storeRecord = async (scope: TenantScope.Interface, { type, record }: any) => {
    const security = scope.resolve(SecurityStorageOperations);
    const users = scope.resolve(AdminUsersStorageOperations);
    const stores: Record<string, () => Promise<unknown>> = {
        role: () => security.createRole({ role: record }),
        team: () => security.createTeam({ team: record }),
        apiKey: () => security.createApiKey({ apiKey: record }),
        user: () => users.createUser({ user: record })
    };
    await stores[type]();
};

export const writeTenantData = async (scope: TenantScope.Interface) => {
    const tenant = scope.tenant.id;
    const records = [
        { type: "role", record: role("editor") },
        { type: "role", record: role("viewer") },
        { type: "team", record: team("writers") },
        { type: "apiKey", record: apiKey("site", "wat_site") },
        { type: "apiKey", record: apiKey("shop", "wat_shop") },
        { type: "user", record: user(`${tenant}-ann`, "ann@example.com") },
        { type: "user", record: user(`${tenant}-bob`, "bob@example.com") }
    ];
    for (const record of records) {
        await storeRecord(scope, record);
    }

    const keyValues = [
        { key: "settings", value: { nested: { list: [1, "two", null], on: false } } },
        { key: "flag", value: false },
        { key: "a/b:c é", value: "text" },
        { key: "chat-1", value: { title: "One" }, collection: "chats" },
        { key: "chat-2", value: { title: "Two" }, collection: "chats" },
        { key: "expiring", value: 1, expiresAt: Date.now() + DAY, collection: "expiring" },
        { key: "expired", value: 1, expiresAt: Date.now() - DAY },
        { key: "cmsModelsBeingDeleted", value: { article: { task: "gone" } } }
    ];
    for (const keyValue of keyValues) {
        await storeKeyValue(scope, keyValue);
    }
    // Another scope whose name starts like this tenant's keys.
    const otherScope = { scope: `${tenant}:other` };
    await unwrap(scope.resolve(GlobalKeyValueStore).set("settings", "not theirs", otherScope));

    await storeAuditLog(scope, { id: `${tenant}-log-1` });
    await storeAuditLog(scope, { id: `${tenant}-log-2` });
    await storeAuditLog(scope, { id: `${tenant}-log-expired`, expiresAt: Date.now() - DAY });
};

/* The roles take each other's slugs, so an old copy of them can't stay. */
export const editTenantData = async (scope: TenantScope.Interface) => {
    const tenant = scope.tenant.id;
    const security = scope.resolve(SecurityStorageOperations);
    await security.deleteRole({ role: role("viewer") as never });
    await security.updateRole({ role: role("editor", "viewer") as never });
    await security.createRole({ role: role("manager", "editor") as never });
    await security.deleteApiKey({ apiKey: apiKey("shop", "wat_shop") as never });

    const users = scope.resolve(AdminUsersStorageOperations);
    await users.deleteUser({ user: user(`${tenant}-bob`, "bob@example.com") as never });

    await unwrap(scope.resolve(KeyValueStore).delete("flag"));
    await storeKeyValue(scope, { key: "chat-1", value: { title: "Not in the list" } });
    await storeAuditLog(scope, { id: `${tenant}-log-3` });
};

const byId = (a: { id: string }, b: { id: string }) => (a.id < b.id ? -1 : 1);

const KEYS = [
    "settings",
    "flag",
    "a/b:c é",
    "chat-1",
    "chat-2",
    "expiring",
    "cmsModelsBeingDeleted"
];

export const readTenantData = async (scope: TenantScope.Interface) => {
    const tenant = scope.tenant.id;
    const where = { tenant };
    const security = scope.resolve(SecurityStorageOperations);
    const keyValues = scope.resolve(KeyValueStore);
    const values: Record<string, unknown> = {};
    for (const key of KEYS) {
        const result = await keyValues.get(key);
        values[key] = result.isOk() ? { value: result.value } : null;
    }
    const logs = [];
    for (const id of [1, 2, 3].map(number => `${tenant}-log-${number}`)) {
        logs.push((await scope.resolve(AuditLogsStorage).fetch({ id, tenant })).data ?? null);
    }
    return {
        roles: (await security.listRoles({ where })).sort(byId),
        teams: (await security.listTeams({ where })).sort(byId),
        apiKeys: (await security.listApiKeys({ where })).sort(byId),
        users: (await scope.resolve(AdminUsersStorageOperations).listUsers({ where })).sort(byId),
        values,
        chats: (await unwrap(keyValues.list({ collection: "chats" }))).items,
        logs
    };
};
