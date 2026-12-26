import { describe, expect, it } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { FeatureFlags as FeatureFlagsClass } from "@webiny/feature-flags";
import { FeatureFlags } from "~/features/featureFlags/abstractions.js";
import { RawAssumePermissions } from "~/features/requestContext/abstractions.js";
import { RolesRepository } from "~/features/security/roles/shared/abstractions.js";
import { TeamsRepository } from "~/features/security/teams/shared/abstractions.js";
import { PermissionsProcessor } from "~/features/security/authorization/GroupsTeamsAuthorizer/abstractions.js";
import { GetPermissionsFromIdentity } from "~/features/security/authorization/GroupsTeamsAuthorizer/GetPermissionsFromIdentity.js";
import { AssumedPermissions } from "~/features/security/authorization/GroupsTeamsAuthorizer/AssumedPermissions.js";
import { RolesTeamsAuthorizer } from "~/features/security/authorization/GroupsTeamsAuthorizer/RolesTeamsAuthorizer.js";
import { Authorizer } from "~/features/security/authorization/Authorizer/abstractions.js";
import { TenantContext } from "~/features/tenancy/TenantContext/abstractions.js";
import { GetTenantByIdUseCase } from "~/features/tenancy/GetTenantById/index.js";
import { TenantScopes } from "~/features/tenancy/TenantScopes/abstractions.js";
import { AdminUsersRepository } from "~/features/users/shared/abstractions.js";
import { AuthenticatedIdentity } from "~/features/security/IdentityContext/index.js";
import { TeamIdentity } from "~/features/security/IdentityContext/index.js";
import type { Role, Team } from "~/types/security.js";

const role = (id: string, permissions: Array<{ name: string }>): Role => {
    return {
        id,
        name: id,
        slug: id,
        description: "",
        system: false,
        createdOn: null,
        createdBy: null,
        permissions
    };
};

const team = (id: string, roles: string[]): Team => {
    return { id, name: id, slug: id, description: "", system: false, roles } as unknown as Team;
};

interface SetupOptions {
    roles?: Role[];
    teams?: Team[];
    teamsEnabled?: boolean;
    previewing?: RawAssumePermissions.Target | null;
    parentTenant?: string | null;
}

const setup = (options: SetupOptions = {}) => {
    const { roles = [], teams = [], teamsEnabled = true, previewing = null } = options;
    const reads = { users: 0, parentTenant: 0 };
    const container = new Container();

    container.registerInstance(FeatureFlags, {
        get: () => new FeatureFlagsClass({ advancedAccessControlLayer: { teams: teamsEnabled } })
    });
    container.registerInstance(AdminUsersRepository, {
        get: async () => {
            reads.users++;
            return Result.fail(new Error("No user.") as never);
        }
    } as never);
    container.registerInstance(RolesRepository, {
        list: async (params: { where?: { id_in?: string[] } }) => {
            const requested = params.where?.id_in ?? [];
            return Result.ok(roles.filter(item => requested.includes(item.id)));
        }
    } as never);
    container.registerInstance(TeamsRepository, {
        get: async (params: { id?: string }) => {
            const found = teams.find(item => item.id === params.id);
            if (!found) {
                return Result.fail(new Error("Team not found.") as never);
            }
            return Result.ok(found);
        }
    } as never);
    container.registerInstance(RawAssumePermissions, {
        get: () => previewing,
        set: () => undefined
    });
    container.registerInstance(TenantContext, {
        getTenant: () => ({ id: "sub", parent: "root" })
    } as never);
    container.registerInstance(GetTenantByIdUseCase, {
        execute: async () => {
            reads.parentTenant++;
            return Result.fail(new Error("No tenant.") as never);
        }
    } as never);
    container.registerInstance(TenantScopes, {
        withTenant: async () => {
            reads.parentTenant++;
            return null;
        }
    } as never);
    container.register(GetPermissionsFromIdentity);
    container.registerDecorator(AssumedPermissions);
    container.register(RolesTeamsAuthorizer);

    return { reads, container };
};

const names = (permissions: Array<{ name: string }> | null) => {
    return (permissions ?? []).map(permission => permission.name);
};

describe("GetPermissionsFromIdentity for a TeamIdentity", () => {
    it("returns the team's roles only, without reading a user", async () => {
        const { container, reads } = setup({
            roles: [role("r1", [{ name: "cms.contentEntry" }]), role("r2", [{ name: "other" }])],
            teams: [team("t1", ["r1"])]
        });

        const permissions = await container
            .resolve(PermissionsProcessor)
            .getPermissions(new TeamIdentity("t1"));

        expect(names(permissions)).toEqual(["cms.contentEntry"]);
        expect(reads.users).toBe(0);
    });

    it("returns an empty list for an unknown team", async () => {
        const { container } = setup({ roles: [role("r1", [{ name: "a" }])] });

        const permissions = await container
            .resolve(PermissionsProcessor)
            .getPermissions(new TeamIdentity("missing"));

        expect(permissions).toEqual([]);
    });

    it("returns an empty list for a team without roles", async () => {
        const { container } = setup({ teams: [team("t1", [])] });

        const permissions = await container
            .resolve(PermissionsProcessor)
            .getPermissions(new TeamIdentity("t1"));

        expect(permissions).toEqual([]);
    });

    it("returns an empty list when the teams feature is off", async () => {
        const { container } = setup({
            roles: [role("r1", [{ name: "a" }])],
            teams: [team("t1", ["r1"])],
            teamsEnabled: false
        });

        const permissions = await container
            .resolve(PermissionsProcessor)
            .getPermissions(new TeamIdentity("t1"));

        expect(permissions).toEqual([]);
    });

    it("keeps the team's roles away from a preview that narrows them", async () => {
        const { container } = setup({
            roles: [role("full", [{ name: "*" }]), role("viewer", [{ name: "viewer" }])],
            teams: [team("t1", ["full"])],
            previewing: { type: "role", id: "viewer" }
        });

        const permissions = await container
            .resolve(PermissionsProcessor)
            .getPermissions(new TeamIdentity("t1"));

        expect(names(permissions)).toEqual(["viewer"]);
    });

    it("does not read the parent tenant for a sub-tenant team without roles", async () => {
        const { container, reads } = setup({ teams: [team("t1", [])] });

        const permissions = await container.resolve(Authorizer).authorize(new TeamIdentity("t1"));

        expect(permissions).toEqual([]);
        expect(reads.parentTenant).toBe(0);
        expect(reads.users).toBe(0);
    });

    it("gives a user and a team with the same id different identities", async () => {
        const user = new AuthenticatedIdentity({
            id: "team:t1",
            displayName: "A user",
            type: "admin"
        });
        const { container } = setup({
            roles: [role("r1", [{ name: "a" }])],
            teams: [team("t1", ["r1"])]
        });

        const permissions = await container.resolve(PermissionsProcessor).getPermissions(user);

        expect(permissions).toBeNull();
        expect(new TeamIdentity("t1").id).not.toBe(new TeamIdentity("t1").id);
    });
});
