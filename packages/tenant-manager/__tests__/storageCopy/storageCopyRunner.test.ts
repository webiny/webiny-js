import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/exports/api/security.js";
import { GetTenantByIdUseCase } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { GlobalKeyValueStore } from "@webiny/api-core/features/keyValueStore/index.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { NullLogger } from "@webiny/api-core/features/logger/index.js";
import { TenantCopier } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { TenantCopyFailedError } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { TenantMovePreparation } from "@webiny/api-core/features/tenancy/TenantMovePreparation/index.js";
import { ModelNotAuthorizedError } from "@webiny/api-headless-cms/domain/contentModel/errors.js";
import { ModelNotFoundError } from "@webiny/api-headless-cms/domain/contentModel/errors.js";
import { ModelPersistenceError } from "@webiny/api-headless-cms/domain/contentModel/errors.js";
import { StorageCopyFailedError } from "~/api/domain/errors.js";
import { StorageCopy } from "~/api/domain/StorageCopy.js";
import { StorageCopiesRepository } from "~/api/features/StorageCopy/abstractions.js";
import { StorageCopyRunner } from "~/api/features/StorageCopy/abstractions.js";
import { StorageCopiesRepository as RepositoryImpl } from "~/api/features/StorageCopy/StorageCopiesRepository.js";
import { StorageCopyRunner as RunnerImpl } from "~/api/features/StorageCopy/StorageCopyRunner.js";
import { createMemoryStore } from "./createMemoryStore.js";

const tenantId = "acme";
const BATCHES = 3;

/* A copier that copies three batches, and two preparations of which the first has three parts. */
describe("Tenant manager: running a copy", () => {
    let done: string[];
    let broken: string | undefined;
    /* What looking up the model of the copied articles fails with. */
    let modelError: Error | undefined;
    let isAuthorizationEnabled: boolean;
    /* Runs right before this step. */
    let before: Record<string, () => Promise<unknown>>;
    let copies: StorageCopiesRepository.Interface;
    let runner: StorageCopyRunner.Interface;
    let copy: StorageCopy;

    const step = async (name: string) => {
        await before[name]?.();
        if (broken === name) {
            throw new Error(`${name} failed.`);
        }
        done.push(name);
    };

    const createPreparation = (id: string, parts: number): TenantMovePreparation.Interface => ({
        id,
        prepare: async ({ after }) => {
            const part = Number(after ?? 0) + 1;
            try {
                await step(`${id} ${part}`);
            } catch (error) {
                return Result.fail(error as any);
            }
            return Result.ok({ next: part < parts ? String(part) : null });
        }
    });

    const copier: TenantCopier.Interface = {
        copy: async ({ from, beforeChange, afterBatch }) => {
            const stats = { transferred: {}, blackholed: {}, unmatched: {} };
            let batch = Number((from as any)?.place ?? 0);
            while (batch < BATCHES) {
                batch++;
                try {
                    await beforeChange!();
                    await step(`batch ${batch}`);
                } catch (error) {
                    return Result.fail(new TenantCopyFailedError(error as Error));
                }
                const checkpoint = { stage: "copy", place: String(batch), stats } as any;
                if ((await afterBatch!(checkpoint)) === "stop") {
                    return Result.ok({ checkpoint, stats, report: null });
                }
            }
            const report = {
                counts: { "cms/entries": { article: 2, gone: 1 } },
                unrecognised: { count: 1, examples: ["ORDER#1"] }
            };
            return Result.ok({ checkpoint: null, stats, report });
        }
    };

    const run = (shouldPause = () => false) => runner.run({ copy, shouldPause });
    const latest = async () => (await copies.getLatest(tenantId)).value!;
    const everything = ["users 1", "users 2", "users 3", "logins 1"].concat(
        "batch 1",
        "batch 2",
        "batch 3"
    );

    beforeEach(async () => {
        done = [];
        broken = undefined;
        modelError = undefined;
        isAuthorizationEnabled = true;
        before = {};
        const container = new Container();
        container.registerInstance(GlobalKeyValueStore, createMemoryStore().store);
        container.registerInstance(TenantCopier, copier);
        container.registerInstance(TenantMovePreparation, createPreparation("users", 3));
        container.registerInstance(TenantMovePreparation, createPreparation("logins", 1));
        container.registerInstance(GetTenantByIdUseCase, {
            execute: async (id: string) => Result.ok({ id })
        } as unknown as GetTenantByIdUseCase.Interface);
        const getModel = async (id: string) => {
            // The caller has no permissions in the tenant.
            if (isAuthorizationEnabled) {
                return Result.fail(new ModelNotAuthorizedError());
            }
            const error = id === "gone" ? new ModelNotFoundError(id) : modelError;
            return error ? Result.fail(error) : Result.ok({});
        };
        container.registerInstance(IdentityContext, {
            withoutAuthorization: async <T>(cb: () => Promise<T>) => {
                isAuthorizationEnabled = false;
                try {
                    return await cb();
                } finally {
                    isAuthorizationEnabled = true;
                }
            }
        } as unknown as IdentityContext.Interface);
        container.registerInstance(TenantScopes, {
            withTenant: async (_: unknown, cb: (scope: unknown) => unknown) => {
                return cb({ resolve: () => ({ execute: getModel }) });
            }
        } as unknown as TenantScopes.Interface);
        container.registerInstance(Logger, new NullLogger());
        container.register(RepositoryImpl).inSingletonScope();
        container.register(RunnerImpl);
        copies = container.resolve(StorageCopiesRepository);
        runner = container.resolve(StorageCopyRunner);

        copy = StorageCopy.start({ tenantId, source: "default", target: "pg" });
        await copies.start(copy, null);
    });

    it("prepares, copies, and saves what root should know", async () => {
        expect((await run()).value).toBe("finished");

        expect(done).toEqual(everything);
        const finished = await latest();
        expect(finished.isWaitingForSwitch()).toBe(true);
        expect(finished.toRecord().report).toEqual({
            unrecognised: { count: 1, examples: ["ORDER#1"] },
            missingModels: ["gone"]
        });
    });

    it("doesn't call a copy verified when it can't tell which models are missing", async () => {
        const articleError = new ModelPersistenceError(new Error("The models can't be read."));
        modelError = articleError;

        const { error } = await run();
        expect(error).toBeInstanceOf(StorageCopyFailedError);
        expect(error.message).toBe("The models can't be read.");

        const failed = await latest();
        expect(failed.isWaitingForSwitch()).toBe(false);
        // Root sees the code of what failed.
        expect(failed.toRecord()).toMatchObject({
            status: "failed",
            error: { code: articleError.code, message: articleError.message }
        });
    });

    it("finds the missing models when its caller has no permissions in the tenant", async () => {
        expect((await run()).value).toBe("finished");

        expect((await latest()).toRecord().report!.missingModels).toEqual(["gone"]);
        expect(isAuthorizationEnabled).toBe(true);
    });

    it("does each part once when it pauses as often as it can", async () => {
        const outcomes: string[] = [];
        while (outcomes.at(-1) !== "finished") {
            outcomes.push((await run(() => true)).value);
            expect(outcomes.length).toBeLessThan(20);
        }

        expect(done).toEqual(everything);
        expect(outcomes.length).toBeGreaterThan(5);
    });

    it.each(["users 2", "batch 2"])(
        "fails with the error of what failed, and changes nothing after it: %s",
        async name => {
            broken = name;

            const { error } = await run();

            expect(error).toBeInstanceOf(StorageCopyFailedError);
            expect(error.message).toBe(`${name} failed.`);
            const failed = await latest();
            expect(failed.toRecord()).toMatchObject({
                status: "failed",
                error: { code: error.code, message: `${name} failed.` }
            });
            broken = undefined;
            const doneBefore = [...done];
            expect((await run()).value).toBe("finished");
            expect(done).toEqual(doneBefore);
        }
    );

    it("stops before the next change when a new copy replaced it", async () => {
        const replacing = StorageCopy.start({ tenantId, source: "default", target: "pg" });
        before["batch 1"] = async () => copies.start(replacing, await latest());

        expect((await run()).value).toBe("finished");

        expect(done.at(-1)).toBe("batch 1");
        expect(await latest()).toMatchObject({ id: replacing.id });
        expect((await latest()).describe(new Date()).status).toBe("copying");
    });
});
