import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { ScheduledActionInputHandler } from "@webiny/api-kernel-core";
import type { IScheduledActionEventPayload } from "@webiny/api-kernel-core";
import { CatchUpProgress } from "@webiny/api-core/domain/tenancy/CatchUpProgress.js";
import { IdentityContext } from "@webiny/api-core/exports/api/security.js";
import { TenantContext } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantScope } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantStorages } from "@webiny/api-core/exports/api/tenancy.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { NullLogger } from "@webiny/api-core/features/logger/index.js";
import { CatchUpProgressPersistenceError } from "@webiny/api-core/features/tenancy/TenantCatchUpRounds/index.js";
import { CatchUpProgressRepository } from "@webiny/api-core/features/tenancy/TenantCatchUpRounds/index.js";
import { SCHEDULED_ACTION_EVENT_IDENTIFIER } from "~/constants.js";
import { ScheduledActionNotFoundError } from "~/domain/errors.js";
import { GetScheduledActionUseCase } from "~/features/GetScheduledAction/abstractions.js";
import { MovedActionGateFeature } from "~/features/MovedActionGate/feature.js";
import { SchedulerService } from "~/shared/abstractions.js";
import { WaitForMovedActionDecorator } from "~/WaitForMovedActionDecorator.js";

const DUE = "2026-12-29T12:00:00.000Z";
const EARLIER = "2026-12-29T11:00:00.000Z";
const LATER = "2027-01-01T12:00:00.000Z";
const BEFORE_COPY = "2026-12-01T12:00:00.000Z";
const AFTER_COPY = "2026-12-02T12:00:00.000Z";
const move = { copyId: "copy", source: "old", target: "new" };
const payload: IScheduledActionEventPayload = {
    id: "action",
    namespace: "Cms/Entry/article",
    tenant: "acme",
    scheduleFor: DUE
};

describe("a scheduled action of a moved tenant", () => {
    let container: Container;
    let progress: CatchUpProgress | null;
    let isRootOffline: boolean;
    /* The action on each storage that has it. */
    let stored: Record<string, { scheduledFor: Date; savedOn: Date } | undefined>;
    let executed: IScheduledActionEventPayload[];
    let retried: SchedulerService.RetryLaterParams[];

    const saved = (scheduledFor: string, savedOn = BEFORE_COPY) => {
        return { scheduledFor: new Date(scheduledFor), savedOn: new Date(savedOn) };
    };
    const fire = (changes: Partial<IScheduledActionEventPayload> = {}) => {
        const input = { [SCHEDULED_ACTION_EVENT_IDENTIFIER]: { ...payload, ...changes } };
        const handler = container.resolve(ScheduledActionInputHandler);
        return handler.execute({ input } as never, async () => undefined);
    };
    const createGetAction = (storage: string): GetScheduledActionUseCase.Interface => ({
        execute: async <T>() => {
            const action = stored[storage];
            return action
                ? Result.ok(action as T as never)
                : Result.fail(new ScheduledActionNotFoundError("action"));
        }
    });
    const createScope = (storage: string) => {
        const scope = new Container();
        scope.registerInstance(IdentityContext, container.resolve(IdentityContext));
        scope.registerInstance(GetScheduledActionUseCase, createGetAction(storage));
        return scope;
    };
    const finishRound = () => {
        progress = progress!.startRound(new Date(), false).finishRound(new Date(), {});
    };

    beforeEach(() => {
        progress = CatchUpProgress.begin(move);
        isRootOffline = false;
        stored = { old: saved(DUE), new: saved(DUE) };
        executed = [];
        retried = [];

        const tenant = { id: "acme" };
        container = new Container();
        container.registerInstance(Logger, new NullLogger());
        container.registerInstance(IdentityContext, {
            withoutAuthorization: (cb: () => unknown) => cb()
        } as IdentityContext.Interface);
        container.registerInstance(TenantContext, {
            getTenant: () => tenant
        } as TenantContext.Interface);
        container.registerInstance(TenantScope, {
            tenant,
            storage: "new"
        } as TenantScope.Interface);
        container.registerInstance(TenantStorages, {
            canMoveTenants: () => true
        } as TenantStorages.Interface);
        container.registerInstance(TenantScopes, {
            withTenant: (_: unknown, cb: any, { storage }: { storage: string }) => {
                return cb(createScope(storage));
            }
        } as TenantScopes.Interface);
        container.registerInstance(CatchUpProgressRepository, {
            get: async () => {
                return isRootOffline
                    ? Result.fail(new CatchUpProgressPersistenceError(new Error("offline")))
                    : Result.ok(progress);
            }
        } as unknown as CatchUpProgressRepository.Interface);
        container.registerInstance(GetScheduledActionUseCase, createGetAction("new"));
        container.registerInstance(SchedulerService, {
            retryLater: async params => {
                retried.push(params);
            }
        } as SchedulerService.Interface);
        MovedActionGateFeature.register(container);

        class Execute implements ScheduledActionInputHandler.Interface {
            async execute({ input }: any) {
                executed.push(input[SCHEDULED_ACTION_EVENT_IDENTIFIER]);
                return { success: true };
            }
        }
        container.register(
            ScheduledActionInputHandler.createImplementation({
                implementation: Execute,
                dependencies: []
            })
        );
        container.registerDecorator(WaitForMovedActionDecorator);
    });

    it("waits until the first round has finished, and then runs", async () => {
        expect(await fire()).toEqual({ success: true });
        expect(executed).toEqual([]);
        expect(retried).toEqual([
            {
                id: "action",
                namespace: payload.namespace,
                tenant: "acme",
                scheduleFor: new Date(DUE),
                waitingSince: expect.any(Date),
                inSeconds: 10
            }
        ]);

        finishRound();
        const waitingSince = retried[0].waitingSince.toISOString();
        await fire({ waitingSince });
        expect(executed).toHaveLength(1);
        expect(retried).toHaveLength(1);
    });

    it("keeps counting from when it came due", async () => {
        const waitingSince = new Date(Date.now() - 400_000).toISOString();
        await fire({ waitingSince });
        expect(retried[0].waitingSince.toISOString()).toBe(waitingSince);
        expect(retried[0].inSeconds).toBeGreaterThanOrEqual(100);
    });

    it("doesn't run after the wait if it already ran, was canceled or got another time", async () => {
        finishRound();
        const waitingSince = new Date().toISOString();
        stored = {};
        await fire({ waitingSince });
        stored = { old: saved(LATER, AFTER_COPY), new: saved(LATER, AFTER_COPY) };
        await fire({ waitingSince });
        expect(executed).toEqual([]);
        expect(retried).toEqual([]);
    });

    it("waits for a later round if only the old storage has it", async () => {
        finishRound();
        stored = { old: saved(DUE) };
        await fire();
        expect(executed).toEqual([]);
        expect(retried).toHaveLength(1);
    });

    it("waits for a later round if only the old storage has the time it came due at", async () => {
        // It was rescheduled there after the round had read it.
        stored = { old: saved(DUE, AFTER_COPY), new: saved(EARLIER) };
        await fire();
        finishRound();
        const waitingSince = retried[0].waitingSince.toISOString();
        await fire({ waitingSince });
        expect(executed).toEqual([]);
        expect(retried).toHaveLength(2);

        stored.new = stored.old;
        await fire({ waitingSince });
        expect(executed).toHaveLength(1);
    });

    it("doesn't wait for the old storage if the action got another time since", async () => {
        finishRound();
        stored = { old: saved(EARLIER), new: saved(LATER, AFTER_COPY) };
        await fire({ waitingSince: new Date().toISOString() });
        expect(executed).toEqual([]);
        expect(retried).toEqual([]);
    });

    it("waits for a later round if it was postponed on the old storage, whenever it fires", async () => {
        finishRound();
        stored = { old: saved(LATER, AFTER_COPY), new: saved(DUE) };
        await fire();
        // A server's timer only knows when it fired.
        await fire({ scheduleFor: "2026-12-29T12:00:00.123Z" });
        expect(executed).toEqual([]);
        expect(retried).toHaveLength(2);
    });

    it("runs at once if it was moved to an earlier time on the new storage", async () => {
        finishRound();
        stored = { old: saved(LATER), new: saved(DUE, AFTER_COPY) };
        await fire({ scheduleFor: "2026-12-29T12:00:00.123Z" });
        expect(executed).toHaveLength(1);
        expect(retried).toEqual([]);
    });

    it("waits for a later round if it was canceled on the old storage", async () => {
        finishRound();
        stored = { new: saved(DUE) };
        await fire();
        expect(executed).toEqual([]);
        expect(retried).toHaveLength(1);
    });

    it("runs at once if it was scheduled on the new storage", async () => {
        finishRound();
        stored = { new: saved(DUE, new Date(Date.now() + 10_000).toISOString()) };
        await fire();
        expect(executed).toHaveLength(1);
        expect(retried).toEqual([]);
    });

    it("waits while root's storage can't be asked", async () => {
        isRootOffline = true;
        await fire();
        expect(executed).toEqual([]);
        expect(retried).toHaveLength(1);
    });

    it("runs at once for a tenant that isn't being moved", async () => {
        progress = null;
        await fire();
        expect(executed).toHaveLength(1);
    });
});
