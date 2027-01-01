import type { Knex } from "knex";
import type { SecurityStorageOperations } from "@webiny/api-core/types/security.js";
import WebinyError from "@webiny/error";
import type { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import type { TableManager } from "~/TableManager.js";
import { sortItems } from "~/sortItems.js";
import { ApiKeysTable } from "./ApiKeysTable.js";
import { RolesTable } from "./RolesTable.js";
import { TeamsTable } from "./TeamsTable.js";

interface CreateStorageOperationsParams {
    knex: Knex;
    tableManager: TableManager;
    /** The tenant the storage acts on: its scope's. */
    scopeTenant: ScopeTenant.Interface;
}

export const createStorageOperations = (
    params: CreateStorageOperationsParams
): SecurityStorageOperations => {
    const { knex, tableManager, scopeTenant } = params;

    /** The record with its scope's tenant, whatever tenant it carries. */
    const inScope = <T extends { tenant?: string | null }>(record: T): T & { tenant: string } => {
        return { ...record, tenant: scopeTenant.getId() };
    };

    const roles = new RolesTable(knex, tableManager);
    const teams = new TeamsTable(knex, tableManager);
    const apiKeys = new ApiKeysTable(knex, tableManager);

    return {
        /* Roles */
        async getRole({ where: { tenant, id, slug } }) {
            tenant = scopeTenant.getId();
            await roles.ensure();

            try {
                if (id) {
                    const row = await roles
                        .query()
                        .where("tenant", tenant)
                        .andWhere("id", id)
                        .first();

                    return row ? roles.toRecord(row) : null;
                }

                const row = await roles
                    .query()
                    .where("tenant", tenant)
                    .andWhere("slug", slug as string)
                    .first();

                return row ? roles.toRecord(row) : null;
            } catch (err) {
                throw WebinyError.from(err, {
                    message: "Could not load role.",
                    code: "GET_ROLE_ERROR",
                    data: { id, slug }
                });
            }
        },

        async listRoles({ where: { tenant, id_in, slug_in }, sort }) {
            tenant = scopeTenant.getId();
            await roles.ensure();

            try {
                const qb = roles.query().where("tenant", tenant);

                if (Array.isArray(id_in)) {
                    qb.whereIn("id", id_in);
                } else if (Array.isArray(slug_in)) {
                    qb.whereIn("slug", slug_in);
                }

                const rows = await qb;
                const items = rows.map(row => roles.toRecord(row));

                return sortItems(items, sort);
            } catch (err) {
                throw WebinyError.from(err, {
                    message: "Could not list roles.",
                    code: "LIST_ROLE_ERROR"
                });
            }
        },

        async createRole({ role }) {
            role = inScope(role);
            await roles.ensure();

            try {
                await roles.query().insert(roles.toRow(role));
            } catch (err) {
                throw WebinyError.from(err, {
                    message: "Could not create role.",
                    code: "CREATE_ROLE_ERROR",
                    data: { role }
                });
            }
        },

        async updateRole({ role }) {
            role = inScope(role);
            await roles.ensure();

            try {
                await roles
                    .query()
                    .where("tenant", role.tenant)
                    .andWhere("id", role.id)
                    .update({
                        slug: role.slug,
                        data: JSON.stringify(role)
                    });
            } catch (err) {
                throw WebinyError.from(err, {
                    message: "Could not update role.",
                    code: "UPDATE_ROLE_ERROR",
                    data: { role }
                });
            }
        },

        async deleteRole({ role }) {
            role = inScope(role);
            await roles.ensure();

            try {
                await roles.query().where("tenant", role.tenant).andWhere("id", role.id).delete();
            } catch (err) {
                throw WebinyError.from(err, {
                    message: "Could not delete role.",
                    code: "DELETE_ROLE_ERROR",
                    data: { role }
                });
            }
        },

        /* Teams */
        async getTeam({ where: { tenant, id, slug } }) {
            tenant = scopeTenant.getId();
            await teams.ensure();

            try {
                if (id) {
                    const row = await teams
                        .query()
                        .where("tenant", tenant)
                        .andWhere("id", id)
                        .first();

                    return row ? teams.toRecord(row) : null;
                }

                const row = await teams
                    .query()
                    .where("tenant", tenant)
                    .andWhere("slug", slug as string)
                    .first();

                return row ? teams.toRecord(row) : null;
            } catch (err) {
                throw WebinyError.from(err, {
                    message: "Could not load team.",
                    code: "GET_TEAM_ERROR",
                    data: { id, slug }
                });
            }
        },

        async listTeams({ where: { tenant, id_in, slug_in }, sort }) {
            tenant = scopeTenant.getId();
            await teams.ensure();

            try {
                const qb = teams.query().where("tenant", tenant);

                if (Array.isArray(id_in)) {
                    qb.whereIn("id", id_in);
                } else if (Array.isArray(slug_in)) {
                    qb.whereIn("slug", slug_in);
                }

                const rows = await qb;
                const items = rows.map(row => teams.toRecord(row));

                return sortItems(items, sort);
            } catch (err) {
                throw WebinyError.from(err, {
                    message: "Could not list teams.",
                    code: "LIST_TEAM_ERROR"
                });
            }
        },

        async createTeam({ team }) {
            team = inScope(team);
            await teams.ensure();

            try {
                await teams.query().insert(teams.toRow(team));
            } catch (err) {
                throw WebinyError.from(err, {
                    message: "Could not create team.",
                    code: "CREATE_TEAM_ERROR",
                    data: { team }
                });
            }
        },

        async updateTeam({ team }) {
            team = inScope(team);
            await teams.ensure();

            try {
                await teams
                    .query()
                    .where("tenant", team.tenant)
                    .andWhere("id", team.id)
                    .update({
                        slug: team.slug,
                        data: JSON.stringify(team)
                    });
            } catch (err) {
                throw WebinyError.from(err, {
                    message: "Could not update team.",
                    code: "UPDATE_TEAM_ERROR",
                    data: { team }
                });
            }
        },

        async deleteTeam({ team }) {
            team = inScope(team);
            await teams.ensure();

            try {
                await teams.query().where("tenant", team.tenant).andWhere("id", team.id).delete();
            } catch (err) {
                throw WebinyError.from(err, {
                    message: "Could not delete team.",
                    code: "DELETE_TEAM_ERROR",
                    data: { team }
                });
            }
        },

        /* API Keys */
        async getApiKey({ id, tenant }) {
            tenant = scopeTenant.getId();
            await apiKeys.ensure();

            try {
                const row = await apiKeys
                    .query()
                    .where("tenant", tenant)
                    .andWhere("id", id)
                    .first();

                return row ? apiKeys.toRecord(row) : null;
            } catch (err) {
                throw WebinyError.from(err, {
                    message: "Could not load api key.",
                    code: "GET_API_KEY_ERROR",
                    data: { id }
                });
            }
        },

        async getApiKeyByToken({ tenant, token }) {
            tenant = scopeTenant.getId();
            await apiKeys.ensure();

            try {
                const row = await apiKeys
                    .query()
                    .where("tenant", tenant)
                    .andWhere("token", token)
                    .first();

                return row ? apiKeys.toRecord(row) : null;
            } catch (err) {
                throw WebinyError.from(err, {
                    message: "Could not load api key by token.",
                    code: "GET_BY_TOKEN_API_KEY_ERROR",
                    data: { token }
                });
            }
        },

        async getApiKeyBySlug({ tenant, slug }) {
            tenant = scopeTenant.getId();
            await apiKeys.ensure();

            try {
                const row = await apiKeys
                    .query()
                    .where("tenant", tenant)
                    .andWhere("slug", slug)
                    .first();

                return row ? apiKeys.toRecord(row) : null;
            } catch (err) {
                throw WebinyError.from(err, {
                    message: "Could not load api key by slug.",
                    code: "GET_BY_SLUG_API_KEY_ERROR",
                    data: { slug }
                });
            }
        },

        async listApiKeys({ where: { tenant }, sort }) {
            tenant = scopeTenant.getId();
            await apiKeys.ensure();

            try {
                const rows = await apiKeys.query().where("tenant", tenant);
                const items = rows.map(row => apiKeys.toRecord(row));

                return sortItems(items, sort);
            } catch (err) {
                throw WebinyError.from(err, {
                    message: "Could not list api keys.",
                    code: "LIST_API_KEY_ERROR"
                });
            }
        },

        async createApiKey({ apiKey }) {
            apiKey = inScope(apiKey);
            await apiKeys.ensure();

            try {
                await apiKeys.query().insert(apiKeys.toRow(apiKey));
            } catch (err) {
                throw WebinyError.from(err, {
                    message: "Could not create api key.",
                    code: "CREATE_API_KEY_ERROR",
                    data: { apiKey }
                });
            }
        },

        async updateApiKey({ apiKey }) {
            apiKey = inScope(apiKey);
            await apiKeys.ensure();

            try {
                await apiKeys
                    .query()
                    .where("tenant", apiKey.tenant)
                    .andWhere("id", apiKey.id)
                    .update({
                        token: apiKey.token,
                        slug: apiKey.slug,
                        data: JSON.stringify(apiKey)
                    });
            } catch (err) {
                throw WebinyError.from(err, {
                    message: "Could not update api key.",
                    code: "UPDATE_API_KEY_ERROR",
                    data: { apiKey }
                });
            }
        },

        async deleteApiKey({ apiKey }) {
            apiKey = inScope(apiKey);
            await apiKeys.ensure();

            try {
                await apiKeys
                    .query()
                    .where("tenant", apiKey.tenant)
                    .andWhere("id", apiKey.id)
                    .delete();
            } catch (err) {
                throw WebinyError.from(err, {
                    message: "Could not delete api key.",
                    code: "DELETE_API_KEY_ERROR",
                    data: { apiKey }
                });
            }
        }
    };
};
