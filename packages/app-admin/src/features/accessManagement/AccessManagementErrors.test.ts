import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { expectTypeOf } from "vitest";
import { Container } from "@webiny/di";
import { GatewayError } from "@webiny/app/errors/index.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { ApiKeyNotFoundError } from "~/domain/apiKey/errors.js";
import { RoleNotFoundError } from "~/domain/role/errors.js";
import type { RoleExistsError } from "~/domain/role/errors.js";
import type { CannotUpdateSystemTeamsError } from "~/domain/team/errors.js";
import type { ApiKey } from "./types.js";
import type { Role } from "./types.js";
import type { Team } from "./types.js";
import { ListRolesFeature } from "./roles/listRoles/feature.js";
import { ListRolesUseCase } from "./roles/listRoles/abstractions.js";
import { RolesListCache } from "./roles/listRoles/abstractions.js";
import { CreateRoleFeature } from "./roles/createRole/feature.js";
import { CreateRoleUseCase } from "./roles/createRole/abstractions.js";
import { GetRoleFeature } from "./roles/getRole/feature.js";
import { GetRoleUseCase } from "./roles/getRole/abstractions.js";
import { DeleteRoleFeature } from "./roles/deleteRole/feature.js";
import { DeleteRoleUseCase } from "./roles/deleteRole/abstractions.js";
import { RoleEventsFeature } from "./roles/roleEvents/feature.js";
import { RefreshRoleInCacheRepository } from "./roles/roleEvents/abstractions.js";
import { ListTeamsFeature } from "./teams/listTeams/feature.js";
import { TeamsListCache } from "./teams/listTeams/abstractions.js";
import { UpdateTeamFeature } from "./teams/updateTeam/feature.js";
import { UpdateTeamUseCase } from "./teams/updateTeam/abstractions.js";
import { ListApiKeysFeature } from "./apiKeys/listApiKeys/feature.js";
import { GetApiKeyFeature } from "./apiKeys/getApiKey/feature.js";
import { GetApiKeyUseCase } from "./apiKeys/getApiKey/abstractions.js";
import { CreateApiKeyFeature } from "./apiKeys/createApiKey/feature.js";
import { CreateApiKeyUseCase } from "./apiKeys/createApiKey/abstractions.js";

type Answer = { security?: Record<string, unknown>; error?: unknown };

// Answers every GraphQL request with the given `security` payload, or throws the given error.
function setup(answer: Answer) {
    const container = new Container();
    const client: MainGraphQLClient.Interface = {
        execute: async () => {
            if (answer.error) {
                throw answer.error;
            }
            return { security: answer.security } as any;
        }
    };
    container.registerInstance(MainGraphQLClient, client);

    ListRolesFeature.register(container);
    CreateRoleFeature.register(container);
    GetRoleFeature.register(container);
    DeleteRoleFeature.register(container);
    RoleEventsFeature.register(container);
    ListTeamsFeature.register(container);
    UpdateTeamFeature.register(container);
    ListApiKeysFeature.register(container);
    GetApiKeyFeature.register(container);
    CreateApiKeyFeature.register(container);

    return {
        rolesCache: container.resolve(RolesListCache),
        teamsCache: container.resolve(TeamsListCache),
        listRoles: container.resolve(ListRolesUseCase),
        createRole: container.resolve(CreateRoleUseCase),
        getRole: container.resolve(GetRoleUseCase),
        deleteRole: container.resolve(DeleteRoleUseCase),
        refreshRole: container.resolve(RefreshRoleInCacheRepository),
        updateTeam: container.resolve(UpdateTeamUseCase),
        getApiKey: container.resolve(GetApiKeyUseCase),
        createApiKey: container.resolve(CreateApiKeyUseCase)
    };
}

const role = (overrides: Partial<Role> = {}): Role => ({
    id: "role-1",
    name: "Editor",
    slug: "editor",
    description: null,
    permissions: [],
    plugin: null,
    createdOn: "2026-12-03T00:00:00.000Z",
    ...overrides
});

const team = (overrides: Partial<Team> = {}): Team => ({
    id: "team-1",
    name: "Content",
    slug: "content",
    description: null,
    plugin: null,
    roles: [],
    createdOn: "2026-12-03T00:00:00.000Z",
    ...overrides
});

describe("Access management errors", () => {
    it("fails a role create with the API's code, message and data, and adds nothing to the list", async () => {
        const { createRole, rolesCache } = setup({
            security: {
                role: {
                    data: null,
                    error: {
                        code: "Security/Role/AlreadyExists",
                        message: 'Role with slug "editor" already exists.',
                        data: { slug: "editor" }
                    }
                }
            }
        });

        const result = await createRole.execute({
            name: "Editor",
            slug: "editor",
            permissions: []
        });

        expect(result.isFail()).toBe(true);
        const error = result.error!;
        expect(error).toBeInstanceOf(DomainError);
        expect((error as DomainError).reason).toBeInstanceOf(GatewayError);
        expect(error.code).toBe("Security/Role/AlreadyExists");
        expect(error.message).toBe('Role with slug "editor" already exists.');
        expect(error.is("Security/Role/AlreadyExists")).toBe(true);
        if (error.is("Security/Role/AlreadyExists")) {
            expectTypeOf(error).toEqualTypeOf<RoleExistsError>();
            expect(error.data.slug).toBe("editor");
        }
        expect(rolesCache.getItems()).toEqual([]);
    });

    it("fails a role lookup that finds nothing with RoleNotFoundError", async () => {
        const { getRole } = setup({ security: { role: { data: null, error: null } } });

        const result = await getRole.execute("role-1");

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(RoleNotFoundError);
        expect(result.error!.is("Security/Role/NotFound")).toBe(true);
    });

    it("returns the role a lookup finds", async () => {
        const { getRole } = setup({ security: { role: { data: role(), error: null } } });

        const result = await getRole.execute("role-1");

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual(role());
    });

    it("keeps the roles list when listing fails", async () => {
        const { listRoles, rolesCache } = setup({
            security: {
                roles: {
                    data: null,
                    error: {
                        code: "Security/Identity/NotAuthorized",
                        message: "Not authorized!",
                        data: {}
                    }
                }
            }
        });
        rolesCache.setItems([role()]);

        const result = await listRoles.execute();

        expect(result.isFail()).toBe(true);
        expect(result.error!.is("Security/Identity/NotAuthorized")).toBe(true);
        expect(rolesCache.getItems()).toEqual([role()]);
    });

    it("keeps a role in the list when deleting it fails", async () => {
        const { deleteRole, rolesCache } = setup({
            security: {
                deleteRole: {
                    data: null,
                    error: {
                        code: "Security/Role/CannotDeleteSystemRole",
                        message: "Cannot delete system roles.",
                        data: null
                    }
                }
            }
        });
        rolesCache.setItems([role()]);

        const result = await deleteRole.execute("role-1");

        expect(result.isFail()).toBe(true);
        expect(result.error!.is("Security/Role/CannotDeleteSystemRole")).toBe(true);
        expect(rolesCache.getItems()).toEqual([role()]);
    });

    it("leaves the roles list as it is when a changed role can't be read back", async () => {
        const { refreshRole, rolesCache } = setup({
            security: { role: { data: null, error: null } }
        });
        rolesCache.setItems([role()]);

        const result = await refreshRole.execute("role-1");

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(RoleNotFoundError);
        expect(rolesCache.getItems()).toEqual([role()]);
    });

    it("fails a team update with the API's error and keeps the cached team", async () => {
        const { updateTeam, teamsCache } = setup({
            security: {
                team: {
                    data: null,
                    error: {
                        code: "Security/Team/CannotUpdateSystemTeam",
                        message: "Cannot update system teams.",
                        data: null
                    }
                }
            }
        });
        teamsCache.setItems([team()]);

        const result = await updateTeam.execute("team-1", { name: "Renamed", roles: [] });

        expect(result.isFail()).toBe(true);
        const error = result.error!;
        expect(error.message).toBe("Cannot update system teams.");
        if (error.is("Security/Team/CannotUpdateSystemTeam")) {
            expectTypeOf(error).toEqualTypeOf<CannotUpdateSystemTeamsError>();
        } else {
            expect.fail("Expected Security/Team/CannotUpdateSystemTeam");
        }
        expect(teamsCache.getItems()).toEqual([team()]);
    });

    it("fails an API key lookup that finds nothing with ApiKeyNotFoundError", async () => {
        const { getApiKey } = setup({ security: { apiKey: { data: null, error: null } } });

        const result = await getApiKey.execute("key-1");

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(ApiKeyNotFoundError);
        expect(result.error!.is("Security/ApiKey/NotFound")).toBe(true);
    });

    it("fails with Core/Error/Unknown and the original message when the request itself fails", async () => {
        const { createApiKey } = setup({ error: new Error("Network error: Failed to fetch") });

        const result = await createApiKey.execute({
            name: "Website",
            slug: "website",
            description: "",
            permissions: []
        });

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBeInstanceOf(GatewayError);
        expect(result.error!.code).toBe(DomainError.DEFAULT_CODE);
        expect(result.error!.message).toBe("Network error: Failed to fetch");
    });

    it("returns the created API key", async () => {
        const apiKey: ApiKey = {
            id: "key-1",
            name: "Website",
            slug: "website",
            description: null,
            token: "secret",
            permissions: [],
            createdOn: "2026-12-03T00:00:00.000Z"
        };
        const { createApiKey } = setup({ security: { apiKey: { data: apiKey, error: null } } });

        const result = await createApiKey.execute({
            name: "Website",
            slug: "website",
            description: "",
            permissions: []
        });

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual(apiKey);
    });
});
