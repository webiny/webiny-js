import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { TenantDataKind } from "~/domain/tenancy/TenantDataKind.js";
import { TenantDataPage } from "~/domain/tenancy/TenantDataPage.js";
import { TenantDataRecord } from "~/domain/tenancy/TenantDataRecord.js";
import { Logger } from "~/features/logger/index.js";
import { NullLogger } from "~/features/logger/index.js";
import { TenantCopyFeature } from "~/features/tenancy/TenantCopy/feature.js";
import { DerivedTenantData } from "~/features/tenancy/TenantCopy/index.js";
import { TenantCopier } from "~/features/tenancy/TenantCopy/index.js";
import { TenantCopyFailedError } from "~/features/tenancy/TenantCopy/index.js";
import { TenantCopyGuard } from "~/features/tenancy/TenantCopy/index.js";
import { TenantCopyTargetInUseError } from "~/features/tenancy/TenantCopy/index.js";
import { TenantDataReader } from "~/features/tenancy/TenantCopy/index.js";
import { TenantDataWriter } from "~/features/tenancy/TenantCopy/index.js";
import { TenantScopes } from "~/features/tenancy/TenantScopes/index.js";
import type { Tenant } from "~/types/tenancy.js";

const groups = TenantDataKind.create({ id: "groups", label: "groups" });
const list = ["a", "b", "c"].map(id => TenantDataRecord.single(groups, id, id));

describe("TenantCopier", () => {
    const offline = new Error("The database is offline.");
    let written: string[];
    /* The steps that fail. */
    let broken: string[];
    let guarded: ReturnType<TenantCopyGuard.Interface["assertNotInUse"]>;
    let copier: TenantCopier.Interface;

    const step = async <T>(name: string, result: T): Promise<T> => {
        if (broken.includes(name)) {
            throw offline;
        }
        return result;
    };

    const copy = (params: Partial<TenantCopier.Params> = {}) => {
        const tenant = { id: "moved" } as Tenant;
        return copier.copy({ tenant, source: "old", target: "new", batchSize: 1, ...params });
    };

    beforeEach(() => {
        written = [];
        broken = [];
        guarded = Promise.resolve(Result.ok());

        const storage = new Container();
        storage.registerInstance(TenantDataReader, {
            kind: groups,
            read: params => step("read", TenantDataPage.ofList(list, params))
        });
        storage.registerInstance(TenantDataWriter, {
            kind: groups,
            clear: () => step("clear", { hasMore: false }),
            write: async records => {
                await step("write", null);
                written.push(...records.map(record => record.cursor));
            },
            count: async () => ({})
        });
        storage.registerInstance(DerivedTenantData, {
            from: groups,
            rebuild: () => step("rebuild", undefined)
        });

        const container = new Container();
        TenantCopyFeature.register(container);
        container.registerInstance(Logger, new NullLogger());
        container.registerInstance(TenantCopyGuard, { assertNotInUse: () => guarded });
        container.registerInstance(TenantScopes, {
            withTenant: (_: Tenant, cb: (scope: unknown) => unknown) =>
                step("scope", null).then(() => cb(storage))
        } as unknown as TenantScopes.Interface);
        copier = container.resolve(TenantCopier);
    });

    it.each(["scope", "read", "clear", "write", "rebuild"])(
        "answers with the storage's error when it fails: %s",
        async name => {
            broken = [name];
            const result = await copy();
            expect(result.isFail()).toBe(true);
            expect(result.error).toBeInstanceOf(TenantCopyFailedError);
            expect(result.error.message).toBe(offline.message);
            expect(result.error.data).toEqual({ error: offline });
        }
    );

    it("answers with the guard's error as it is", async () => {
        const inUse = new TenantCopyTargetInUseError("new", "moved");
        guarded = Promise.resolve(Result.fail(inUse));
        expect((await copy()).error).toBe(inUse);
        expect(written).toEqual([]);
    });

    it("continues a failed copy from the last checkpoint", async () => {
        let from: TenantCopier.Checkpoint | undefined;
        const afterBatch = async (checkpoint: TenantCopier.Checkpoint) => {
            from = checkpoint;
            if (written.length === 2) {
                broken = ["write"];
            }
            return "continue" as const;
        };
        expect((await copy({ afterBatch })).isFail()).toBe(true);
        expect(written).toEqual(["a", "b"]);

        broken = [];
        expect((await copy({ from })).isOk()).toBe(true);
        expect(written).toEqual(["a", "b", "c"]);
    });
});
