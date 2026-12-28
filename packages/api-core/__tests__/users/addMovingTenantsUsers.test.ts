import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { TenantMovePreparation } from "~/features/tenancy/TenantMovePreparation/index.js";
import { TenantScopes } from "~/features/tenancy/TenantScopes/index.js";
import { AdminUsersRepository } from "~/features/users/shared/abstractions.js";
import { UserStorageError } from "~/features/users/shared/errors.js";
import { AddMovingTenantsUsers } from "~/features/users/UserTenants/AddMovingTenantsUsers.js";
import { UserTenantsRepository } from "~/features/users/UserTenants/index.js";
import type { Tenant } from "~/types/tenancy.js";

const tenant = { id: "acme" } as Tenant;
const COUNT = 450;
const sortedIds = Array.from({ length: COUNT }, (_, index) => `user-${index}`).sort();

describe("adding a moving tenant's users to root's map", () => {
    let added: string[];
    let timesListed: number;
    let brokenUser: string | undefined;
    let preparation: TenantMovePreparation.Interface;

    beforeEach(() => {
        added = [];
        timesListed = 0;
        brokenUser = undefined;
        const users = Array.from({ length: COUNT }, (_, index) => ({ id: `user-${index}` }));
        const container = new Container();
        container.registerInstance(TenantScopes, {
            withTenant: async (_: Tenant, cb: (scope: unknown) => unknown, options: object) => {
                expect(options).toEqual({ allowDisabled: true });
                return cb({
                    resolve: (abstraction: unknown) => {
                        expect(abstraction).toBe(AdminUsersRepository);
                        return {
                            list: async () => {
                                timesListed++;
                                return Result.ok(users);
                            }
                        };
                    }
                });
            }
        } as unknown as TenantScopes.Interface);
        container.registerInstance(UserTenantsRepository, {
            addFound: async ({ userId, tenantIds }: UserTenantsRepository.FoundTenants) => {
                if (userId === brokenUser) {
                    return Result.fail(new UserStorageError(new Error("The map is down.")));
                }
                expect(tenantIds).toEqual([tenant.id]);
                added.push(userId);
                return Result.ok();
            }
        } as unknown as UserTenantsRepository.Interface);
        container.register(AddMovingTenantsUsers);
        preparation = container.resolve(TenantMovePreparation);
    });

    /* Answers with the number of parts. */
    const prepareFrom = async (from: string | null) => {
        let parts = 0;
        let after = from;
        do {
            const part: Awaited<TenantMovePreparation.Return> = await preparation.prepare({
                tenant,
                after
            });
            after = part.value.next;
            parts++;
        } while (after !== null);
        return parts;
    };

    it("adds every user once, some at a time, and lists them once", async () => {
        expect(await prepareFrom(null)).toBe(3);

        expect(added).toHaveLength(COUNT);
        expect(new Set(added).size).toBe(COUNT);
        expect(timesListed).toBe(1);

        // Another copy of the tenant can have other users.
        await prepareFrom(null);
        expect(timesListed).toBe(2);
    });

    it("continues in another process, which has to list them again", async () => {
        expect(await prepareFrom(sortedIds[199])).toBe(2);

        expect([...added].sort()).toEqual(sortedIds.slice(200));
        expect(timesListed).toBe(1);
    });

    it("fails when a user can't be added, and lists them again after it", async () => {
        const first = await preparation.prepare({ tenant, after: null });
        const { next: after } = first.value;
        brokenUser = sortedIds[250];
        expect((await preparation.prepare({ tenant, after })).isFail()).toBe(true);

        brokenUser = undefined;
        await prepareFrom(after);
        expect(timesListed).toBe(2);
        expect(new Set(added).size).toBe(COUNT);
    });
});
