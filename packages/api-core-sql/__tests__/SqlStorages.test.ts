import { describe, expect, it } from "vitest";
import {
    DuplicateTenantStorageIdError,
    MultipleDefaultTenantStoragesError,
    NoDefaultTenantStorageError
} from "@webiny/api-core/features/tenancy/TenantStorages/index.js";
import { SqlStorages, type SqlStorage } from "~/index.js";

const createStorage = (id: string, isDefault = false) => ({ id, isDefault }) as SqlStorage;

describe("SqlStorages", () => {
    const eu = createStorage("eu");
    const us = createStorage("us");

    it("registers the default storage first, a main one or a tenant storage", () => {
        const main = createStorage("default", true);
        expect(
            SqlStorages.from({ storage: main, storages: [eu, us] }).inRegistrationOrder()
        ).toEqual([main, eu, us]);

        const flagged = createStorage("main", true);
        expect(SqlStorages.from({ storages: [eu, flagged, us] }).inRegistrationOrder()).toEqual([
            flagged,
            eu,
            us
        ]);
    });

    it("needs exactly one default storage", () => {
        expect(() => SqlStorages.from({})).toThrow(NoDefaultTenantStorageError);
        expect(() => SqlStorages.from({ storages: [eu, us] })).toThrow(NoDefaultTenantStorageError);
        expect(() =>
            SqlStorages.from({
                storage: createStorage("default", true),
                storages: [createStorage("main", true)]
            })
        ).toThrow(MultipleDefaultTenantStoragesError);
    });

    it("needs an id of its own for each storage", () => {
        expect(() =>
            SqlStorages.from({ storage: createStorage("default", true), storages: [eu, eu] })
        ).toThrow(new DuplicateTenantStorageIdError("eu"));
    });
});
