import { TenantDataKind } from "./TenantDataKind.js";

export const ROLES = TenantDataKind.create({
    id: "core/roles",
    label: "roles",
    uniqueFields: [{ name: "slug" }]
});

export const TEAMS = TenantDataKind.create({
    id: "core/teams",
    label: "teams",
    uniqueFields: [{ name: "slug" }]
});

export const API_KEYS = TenantDataKind.create({
    id: "core/apiKeys",
    label: "API keys",
    uniqueFields: [{ name: "slug" }, { name: "token", isSecret: true }]
});

export const USERS = TenantDataKind.create({
    id: "core/users",
    label: "users",
    uniqueFields: [{ name: "email" }]
});

export const KEY_VALUES = TenantDataKind.create({
    id: "core/keyValues",
    label: "key-value records"
});
