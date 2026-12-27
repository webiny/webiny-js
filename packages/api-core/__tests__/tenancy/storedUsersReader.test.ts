import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { CoreDataReadersFeature } from "~/features/tenancy/CoreDataReaders/index.js";
import { ScopeTenant } from "~/features/tenancy/ScopeTenant/index.js";
import { TenantDataReader } from "~/features/tenancy/TenantCopy/index.js";
import { SecurityStorageOperations } from "~/features/security/shared/abstractions.js";
import { AdminUsersStorageOperations } from "~/features/users/shared/storageAbstractions.js";

it("lists the users once for all pages, and again when it starts over", async () => {
    let ids = ["c", "a", "b"];
    let lists = 0;
    const listUsers = async () => {
        lists++;
        return ids.map(id => ({ id }));
    };
    const container = new Container();
    container.registerInstance(ScopeTenant, { getId: () => "moved" } as ScopeTenant.Interface);
    container.registerInstance(
        SecurityStorageOperations,
        {} as SecurityStorageOperations.Interface
    );
    container.registerInstance(AdminUsersStorageOperations, {
        listUsers
    } as unknown as AdminUsersStorageOperations.Interface);
    CoreDataReadersFeature.register(container);

    /* Resolved for every page, as a copy does it. */
    const readAll = async (from: string | null = null) => {
        const cursors: string[] = [];
        let after = from;
        do {
            const readers = container.resolveAll(TenantDataReader);
            const reader = readers.find(({ kind }) => kind.id === "core/users")!;
            const page: TenantDataReader.Page = await reader.read({
                after,
                limit: 1,
                maxBytes: Infinity,
                now: new Date()
            });
            cursors.push(...page.records.map(record => record.cursor));
            after = page.next;
        } while (after !== null);
        return cursors;
    };

    expect(await readAll()).toEqual(["a", "b", "c"]);
    expect(lists).toBe(1);
    ids = ["b", "a"];
    expect(await readAll()).toEqual(["a", "b"]);
    expect(lists).toBe(2);
    expect(await readAll("a")).toEqual(["b"]);
    expect(lists).toBe(3);
});
