import { Container } from "@webiny/di";
import { BaseError } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/exports/api/security.js";
import { GetTenantByIdUseCase as GetCoreTenantUseCase } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantContext } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantStorageId } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantStorages } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantCopyAccessPlace } from "@webiny/api-core/domain/tenancy/TenantCopyAccessPlace.js";
import { GlobalKeyValueStore } from "@webiny/api-core/features/keyValueStore/index.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { NullLogger } from "@webiny/api-core/features/logger/index.js";
import { TaskService } from "@webiny/api-core/features/task/TaskService/index.js";
import { ChangeTenantStorageUseCase } from "@webiny/api-core/features/tenancy/ChangeTenantStorage/index.js";
import { CatchUpProgressRepository as ProgressRepositoryImpl } from "@webiny/api-core/features/tenancy/TenantCatchUpRounds/CatchUpProgressRepository.js";
import { CatchUpProgressRepository } from "@webiny/api-core/features/tenancy/TenantCatchUpRounds/index.js";
import { TenantCatchUpRounds } from "@webiny/api-core/features/tenancy/TenantCatchUpRounds/index.js";
import { TenantCatchUpTargetNotInUseError } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { TenantCopier } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { TenantCopyFailedError } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { TenantCopyTargetInUseError } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { TenantCopyGuard } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { TenantMovePreparation } from "@webiny/api-core/features/tenancy/TenantMovePreparation/index.js";
import { WebsocketsSendToTenantUseCase } from "@webiny/api-core/features/websockets/index.js";
import { ModelNotAuthorizedError } from "@webiny/api-headless-cms/domain/contentModel/errors.js";
import { ModelNotFoundError } from "@webiny/api-headless-cms/domain/contentModel/errors.js";
import { TenantMoveTargetError } from "~/api/domain/errors.js";
import type { TenantMoveRun } from "~/api/domain/TenantMoveTurn.js";
import { GetDataSyncUseCase } from "~/api/features/DataSync/abstractions.js";
import { DataSyncFeature } from "~/api/features/DataSync/feature.js";
import { GetTenantByIdUseCase } from "~/api/features/GetTenantById/abstractions.js";
import { TenantAccess } from "~/api/features/TenantAccess/abstractions.js";
import { CancelTenantMoveUseCase } from "~/api/features/TenantMove/abstractions.js";
import { GetTenantMoveUseCase } from "~/api/features/TenantMove/abstractions.js";
import { ListTenantMovesUseCase } from "~/api/features/TenantMove/abstractions.js";
import { MoveTargetChecker } from "~/api/features/TenantMove/abstractions.js";
import type { MoveTenantTaskInput } from "~/api/features/TenantMove/abstractions.js";
import { MoveTenantToStorageUseCase } from "~/api/features/TenantMove/abstractions.js";
import { RetryTenantMoveUseCase } from "~/api/features/TenantMove/abstractions.js";
import { TenantMoveRunner } from "~/api/features/TenantMove/abstractions.js";
import type { TenantMoveOutcome } from "~/api/features/TenantMove/abstractions.js";
import { TenantMovesRepository } from "~/api/features/TenantMove/abstractions.js";
import { TenantMoveFeature } from "~/api/features/TenantMove/feature.js";
import { UpdateTenantUseCase } from "~/api/features/UpdateTenant/abstractions.js";
import { Tenant } from "~/shared/Tenant.js";
import { createMemoryStore } from "./createMemoryStore.js";
import { createCheckpoint } from "./createMove.js";

export const TENANT = "acme";

/* More runs than any move in these tests needs. */
const MAX_RUNS = 30;

class BrokenPartError extends BaseError {
    override readonly code = "Test/Broken" as const;

    constructor(part: string) {
        super({ message: `${part} failed.` });
    }
}

const COPY_PARTS = [
    { name: "copy 1", next: createCheckpoint("copy", 2) },
    { name: "copy 2", next: createCheckpoint("verify", 4) },
    {
        name: "verify",
        next: createCheckpoint("access", 4, {
            at: null,
            round: null,
            savedOn: null,
            report: null
        })
    },
    /* Its checkpoint differs each time. */
    { name: "access", next: null }
];

/*
 * The move's own code, over a tenant whose every part of the work is a name: `done` has the ones that
 * were done, `before` runs right before one, and one in `broken` fails.
 */
export class MoveHarness {
    public done: string[] = [];
    public before: Record<string, () => Promise<unknown>> = {};
    public broken = new Set<string>();
    /* What the tenant's own record and its entry name. */
    public recorded = "default";
    public entry = { storage: "default", color: "red" };
    public isInstalled = true;
    /* Whether the new storage answers when it's checked. */
    public isTargetReachable = true;
    /* How each round ends, or this part of it. A `failed` one got further first. Then they're finished. */
    public rounds: Array<"paused" | "waiting" | "failed"> = [];
    /* What looking up the model of the copied articles fails with. */
    public modelError: Error | null = null;
    /* What the copier answers with from now on. */
    public refusal: TenantCopyTargetInUseError | null = null;
    /* The inputs of the tasks that were started. */
    public tasks: MoveTenantTaskInput[] = [];
    /* The messages to open pages, as `<tenant>: <action>`, also those that fail. */
    public messages: string[] = [];
    /* How sending each of them ends. */
    public send: () => Promise<Result<void, any>> = async () => Result.ok();
    public readonly memory = createMemoryStore();
    private accessRound = 0;
    private readonly container = new Container();
    private isAuthorizationEnabled = true;

    public constructor() {
        const { container } = this;
        container.registerInstance(GlobalKeyValueStore, this.memory.store);
        container.registerInstance(Logger, new NullLogger());
        container.registerInstance(TenantAccess, {
            canMoveTenants: async () => Result.ok(),
            isInCurrentTenant: async () => true
        } as unknown as TenantAccess.Interface);
        container.registerInstance(TaskService, {
            trigger: async ({ input }: { input: MoveTenantTaskInput }) => {
                return this.attempt("start task", () => this.tasks.push(input));
            }
        } as unknown as TaskService.Interface);
        container.registerInstance(WebsocketsSendToTenantUseCase, this.createSender("root"));
        this.registerTenant();
        this.registerCopying();
        this.registerSwitch();
        this.registerRounds();
        container.registerInstance(TenantContext, {
            getTenant: () => ({ id: TENANT })
        } as unknown as TenantContext.Interface);
        TenantMoveFeature.register(container);
        DataSyncFeature.register(container);
        // After the feature: the last one wins.
        container.registerInstance(MoveTargetChecker, {
            check: async (_, storage) => {
                const checked = await this.attempt("check target", () => {});
                if (checked.isFail()) {
                    return Result.fail(TenantMoveTargetError.retired(storage));
                }
                return this.isTargetReachable
                    ? Result.ok()
                    : Result.fail(TenantMoveTargetError.unreachable(storage, "it is down."));
            }
        });
    }

    public get moves(): TenantMovesRepository.Interface {
        return this.container.resolve(TenantMovesRepository);
    }

    public get progress(): CatchUpProgressRepository.Interface {
        return this.container.resolve(CatchUpProgressRepository);
    }

    public async latest() {
        return (await this.moves.getLatest(TENANT)).value!;
    }

    /* As root sees it. */
    public async describe() {
        return (await this.latest()).describe(new Date());
    }

    /* As the people in the tenant see it. */
    public async getDataSync() {
        return (await this.container.resolve(GetDataSyncUseCase).execute()).value;
    }

    public start(storage = "pg") {
        const useCase = this.container.resolve(MoveTenantToStorageUseCase);
        return useCase.execute({ tenantId: TENANT, storage });
    }

    public cancel(moveId: string) {
        const useCase = this.container.resolve(CancelTenantMoveUseCase);
        return useCase.execute({ tenantId: TENANT, moveId });
    }

    public retry(moveId: string) {
        const useCase = this.container.resolve(RetryTenantMoveUseCase);
        return useCase.execute({ tenantId: TENANT, moveId });
    }

    public get(tenantId = TENANT) {
        return this.container.resolve(GetTenantMoveUseCase).execute(tenantId);
    }

    public list(tenantIds: string[]) {
        return this.container.resolve(ListTenantMovesUseCase).execute({ tenantIds });
    }

    /* One run of the task that was started last, or of this one. */
    public run(run: TenantMoveRun = this.tasks.at(-1)!.run, shouldPause = () => false) {
        return this.container.resolve(TenantMoveRunner).run({ run, shouldPause });
    }

    /* Until the task ends, or has to wait for a failure to pass. Answers with every outcome. */
    public async runToEnd(shouldPause = () => false): Promise<TenantMoveOutcome[]> {
        const { run } = this.tasks.at(-1)!;
        const outcomes: TenantMoveOutcome[] = [];
        while (outcomes.length < MAX_RUNS) {
            const ran = await this.run(run, shouldPause);
            if (ran.isFail()) {
                throw ran.error;
            }
            outcomes.push(ran.value);
            if (ran.value.status === "ended") {
                return outcomes;
            }
        }
        throw new Error("The move doesn't end.");
    }

    private createSender(tenant: string): WebsocketsSendToTenantUseCase.Interface {
        return {
            execute: ({ action }) => {
                this.messages.push(`${tenant}: ${action}`);
                return this.send();
            }
        };
    }

    private async do(part: string): Promise<void> {
        await this.before[part]?.();
        if (this.broken.has(part)) {
            throw new BrokenPartError(part);
        }
        this.done.push(part);
    }

    private async attempt<T>(part: string, work: () => T): Promise<Result<T, any>> {
        try {
            await this.do(part);
        } catch (error) {
            return Result.fail(error);
        }
        return Result.ok(work());
    }

    private registerTenant(): void {
        const { container } = this;
        const storages = ["default", "pg", "other-pg"];
        container.registerInstance(TenantStorages, {
            list: () => storages.map(id => ({ id, type: "postgres", retired: false })),
            forTenant: () => TenantStorageId.from(this.recorded),
            get: (id: string) => (storages.includes(id) ? { id, type: "postgres" } : undefined)
        } as unknown as TenantStorages.Interface);
        container.registerInstance(GetCoreTenantUseCase, {
            execute: async (id: string) => Result.ok({ id })
        } as unknown as GetCoreTenantUseCase.Interface);

        // As on DynamoDB: a request reads an entry once, until it changes the entry itself.
        let read: Tenant | undefined;
        container.registerInstance(GetTenantByIdUseCase, {
            execute: async id => {
                const { isInstalled, entry } = this;
                const extensions = { ...entry };
                read ??= Tenant.from({ id, values: { isInstalled, extensions } as any });
                return Result.ok(read);
            }
        });
        container.registerInstance(UpdateTenantUseCase, {
            execute: async (_, { extensions }) => {
                return this.attempt("change entry", () => {
                    this.entry = { ...extensions } as any;
                    read = undefined;
                    return {} as any;
                });
            }
        });
        // A switch runs long after the request that started the move.
        this.before["change record"] = async () => {
            read = undefined;
        };
    }

    private registerCopying(): void {
        const { container } = this;
        const createPreparation = (id: string, parts: number): TenantMovePreparation.Interface => ({
            id,
            prepare: ({ after }) => {
                const part = Number(after ?? 0) + 1;
                return this.attempt(`${id} ${part}`, () => ({
                    next: part < parts ? String(part) : null
                }));
            }
        });
        container.registerInstance(TenantMovePreparation, createPreparation("users", 2));
        container.registerInstance(TenantMovePreparation, createPreparation("logins", 1));

        container.registerInstance(TenantCopier, {
            copy: async ({ from, beforeChange, afterBatch }) => {
                const stats = { transferred: {}, blackholed: {}, unmatched: {} };
                for (const { name, next: fixed } of this.listPartsAfter(from)) {
                    try {
                        await beforeChange!();
                        await this.do(name);
                    } catch (error) {
                        return Result.fail(new TenantCopyFailedError(error as Error));
                    }
                    if (this.refusal) {
                        return Result.fail(this.refusal);
                    }
                    const next = fixed ?? this.createComparedCheckpoint();
                    if ((await afterBatch!(next)) === "stop") {
                        return Result.ok({ checkpoint: next, stats, report: null });
                    }
                }
                const report = {
                    counts: { "cms/entries": { article: 2, gone: 1 } },
                    unrecognised: { count: 1, examples: ["ORDER#1"] }
                };
                return Result.ok({ checkpoint: null, stats, report });
            }
        });

        const getModel = async (id: string) => {
            // Whoever started the move has no permissions in the tenant.
            if (this.isAuthorizationEnabled) {
                return Result.fail(new ModelNotAuthorizedError());
            }
            const error = id === "gone" ? new ModelNotFoundError(id) : this.modelError;
            return error ? Result.fail(error) : Result.ok({});
        };
        container.registerInstance(IdentityContext, {
            withoutAuthorization: async <T>(cb: () => Promise<T>) => {
                this.isAuthorizationEnabled = false;
                try {
                    return await cb();
                } finally {
                    this.isAuthorizationEnabled = true;
                }
            }
        } as unknown as IdentityContext.Interface);
        container.registerInstance(TenantScopes, {
            withTenant: async (tenant: { id: string }, cb: (scope: unknown) => unknown) => {
                return cb({
                    resolve: (abstraction: unknown) => {
                        return abstraction === WebsocketsSendToTenantUseCase
                            ? this.createSender(tenant.id)
                            : { execute: getModel };
                    }
                });
            }
        } as unknown as TenantScopes.Interface);
    }

    private listPartsAfter(from: TenantCopier.Checkpoint | undefined) {
        if (from?.stage === "access") {
            // As in the copier: what was compared counts only for a short time.
            const isCompared = TenantCopyAccessPlace.fromStored(from.place).isRecent(new Date());
            return isCompared ? [] : COPY_PARTS.slice(-1);
        }
        const last = COPY_PARTS.findIndex(({ next }) => next?.stage === from?.stage);
        const isSame = JSON.stringify(COPY_PARTS[last]?.next) === JSON.stringify(from);
        return COPY_PARTS.slice(from && isSame ? last + 1 : 0);
    }

    /* Another one each time that who has access was compared. */
    private createComparedCheckpoint(): TenantCopier.Checkpoint {
        return createCheckpoint("access", 4, {
            at: { kind: "teams", after: null },
            round: ++this.accessRound,
            savedOn: new Date().toISOString(),
            report: null
        });
    }

    private registerSwitch(): void {
        const { container } = this;
        container.registerInstance(ChangeTenantStorageUseCase, {
            execute: async ({ storage }) => {
                const changed = await this.attempt("change record", () => {
                    this.recorded = storage;
                    return {} as any;
                });
                if (changed.isFail()) {
                    return changed;
                }
                // The answer can get lost.
                const answered = await this.attempt("answer", () => ({}) as any);
                this.done = this.done.filter(part => part !== "answer");
                return answered;
            }
        });
        container.registerInstance(TenantCopyGuard, {
            assertInUse: async (tenantId, storage) => {
                if (this.broken.has("look up tenant")) {
                    throw new BrokenPartError("look up tenant");
                }
                return this.recorded === storage
                    ? Result.ok()
                    : Result.fail(new TenantCatchUpTargetNotInUseError(storage, tenantId));
            },
            assertNotInUse: async () => Result.ok()
        });
    }

    private registerRounds(): void {
        const { container } = this;
        let count = 0;
        container.register(ProgressRepositoryImpl).inSingletonScope();
        container.registerInstance(TenantCatchUpRounds, {
            begin: () => this.attempt("begin rounds", () => {}),
            run: async ({ beforeChange, afterBatch }) => {
                try {
                    await beforeChange!();
                    await this.do("round");
                } catch (error) {
                    return Result.fail(new TenantCopyFailedError(error as Error));
                }
                await afterBatch!();
                const now = new Date().toISOString();
                const report = {
                    round: ++count,
                    startedOn: now,
                    finishedOn: now,
                    changes: {
                        "cms/entries": { added: 1, changed: 0, deleted: 0, conflicts: 0 }
                    },
                    conflicts: { count: 0, first: [] }
                };
                const status = this.rounds.shift() ?? "finished";
                if (status === "paused") {
                    return Result.ok({ status });
                }
                if (status === "failed") {
                    return Result.fail(new TenantCopyFailedError(new BrokenPartError("round")));
                }
                return status === "waiting"
                    ? Result.ok({ status, seconds: 30, report })
                    : Result.ok({ status, report });
            }
        });
    }
}
