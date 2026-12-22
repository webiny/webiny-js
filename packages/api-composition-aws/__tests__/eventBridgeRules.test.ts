/**
 * The scheduled EventBridge rules all invoke the same Lambda, so every EventBridge handler sees
 * every rule's event. Each handler must pass an event that isn't its own on to the next one, or the
 * handlers after it never see theirs.
 *
 * The chain is built by `registerInboundInputTypes`, the production composition, so a handler that
 * is written but not wired fails here.
 */
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { EventBridgeInputHandler } from "@webiny/api-kernel-aws/abstractions/handlers/EventBridgeInputHandler.js";
import { TenantScopes } from "@webiny/api-core/features/tenancy/TenantScopes/index.js";
import { TaskService } from "@webiny/api-core/features/task/TaskService/abstractions.js";
import { TaskDefinition } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { TriggerScheduledTasksUseCase } from "@webiny/background-tasks/api/features/TriggerScheduledTasks/index.js";
import { registerInboundInputTypes } from "~/composition/registerInboundInputTypes.js";

interface AbstractionToken {
    token: symbol;
}

// By name: the handler and this file can load the abstraction from different copies of the module.
const isSameAbstraction = (requested: unknown, expected: unknown): boolean => {
    const requestedToken = requested as AbstractionToken;
    const expectedToken = expected as AbstractionToken;
    return String(requestedToken.token) === String(expectedToken.token);
};

interface ChainParams {
    /** The task definitions the root tenant's scope has: the activity log's only when it's on. */
    definitions?: string[];
    trigger?: () => Promise<Result<unknown, any>>;
    daily?: TriggerScheduledTasksUseCase.Result;
}

const ALL_DEFINITIONS = [
    "hcmsEntriesEmptyTrashBins",
    "fileManagerDeleteTemporaryUploads",
    "activityLogSweepStaleValues"
];

const createChain = (params: ChainParams = {}) => {
    const definitions = params.definitions ?? ALL_DEFINITIONS;
    const trigger = vi.fn(params.trigger ?? (async () => Result.ok({})));
    const daily = vi.fn(async () => params.daily ?? { triggered: [], failed: [] });
    const scope = {
        resolve: (abstraction: unknown) => {
            if (isSameAbstraction(abstraction, TriggerScheduledTasksUseCase)) {
                return { execute: daily };
            }
            expect(abstraction).toBe(TaskService);
            return { trigger };
        },
        resolveAll: (abstraction: unknown) => {
            expect(abstraction).toBe(TaskDefinition);
            return definitions.map(id => {
                return { id };
            });
        }
    };
    const container = new Container();
    registerInboundInputTypes(container);
    container.registerInstance(TenantScopes, {
        withRootTenant: async (cb: (scope: unknown) => Promise<unknown>) => {
            return cb(scope);
        }
    } as unknown as TenantScopes.Interface);
    container.registerInstance(Logger, { error: vi.fn() } as unknown as Logger.Interface);

    const handlers = container.resolveAll(EventBridgeInputHandler);
    const end = vi.fn(async () => ({ success: false, message: "Nobody handled it." }));

    const dispatch = (detailType: string) => {
        const ctx = {
            input: { source: "webiny.events", "detail-type": detailType, detail: {} },
            metadata: {}
        } as any;
        const run = (index: number): Promise<any> => {
            const handler = handlers[index];
            if (!handler) {
                return end();
            }
            return handler.execute(ctx, () => run(index + 1));
        };
        return run(0);
    };

    return { handlers, trigger, daily, end, dispatch };
};

describe("Scheduled EventBridge rules", () => {
    it("every handler is in the chain", () => {
        expect(createChain().handlers).toHaveLength(2);
    });

    it("WebinyDailyTasks starts the daily tasks", async () => {
        const chain = createChain();

        const result = await chain.dispatch("WebinyDailyTasks");

        expect(result).toEqual({ success: true });
        expect(chain.daily).toHaveBeenCalledTimes(1);
        expect(chain.daily).toHaveBeenCalledWith("daily");
        expect(chain.end).not.toHaveBeenCalled();
    });

    it("WebinyActivityLogSweep starts the activityLogSweepStaleValues task", async () => {
        const chain = createChain();

        const result = await chain.dispatch("WebinyActivityLogSweep");

        expect(result).toEqual({ success: true });
        expect(chain.daily).not.toHaveBeenCalled();
        expect(chain.trigger).toHaveBeenCalledTimes(1);
        expect(chain.trigger).toHaveBeenCalledWith({ definition: "activityLogSweepStaleValues" });
    });

    it("an event no handler owns reaches the end of the chain", async () => {
        const chain = createChain();

        await chain.dispatch("SomethingElse");

        expect(chain.trigger).not.toHaveBeenCalled();
        expect(chain.daily).not.toHaveBeenCalled();
        expect(chain.end).toHaveBeenCalledTimes(1);
    });
});

describe("Daily tasks rule", () => {
    it("reports the daily tasks that could not be started", async () => {
        const chain = createChain({
            daily: {
                triggered: ["hcmsEntriesEmptyTrashBins"],
                failed: [
                    {
                        definition: "fileManagerDeleteTemporaryUploads",
                        error: new Error("Missing TaskService.") as any
                    }
                ]
            }
        });

        const result = await chain.dispatch("WebinyDailyTasks");

        expect(result).toEqual({
            success: false,
            message: "Could not start the daily tasks: fileManagerDeleteTemporaryUploads."
        });
    });
});

describe("Activity log sweep rule", () => {
    it("succeeds without starting anything when the activity log is off", async () => {
        const chain = createChain({
            definitions: ["hcmsEntriesEmptyTrashBins"]
        });

        const result = await chain.dispatch("WebinyActivityLogSweep");

        expect(result).toEqual({
            success: true,
            message: "The activity log is not enabled, so there is nothing to sweep."
        });
        expect(chain.trigger).not.toHaveBeenCalled();
        expect(chain.end).not.toHaveBeenCalled();
    });

    it("reports a sweep that could not be started", async () => {
        const failure = new Error("Missing TaskService.");
        const chain = createChain({
            trigger: async () => Result.fail(failure)
        });

        const result = await chain.dispatch("WebinyActivityLogSweep");

        expect(result).toEqual({ success: false, message: "Missing TaskService." });
        expect(chain.end).not.toHaveBeenCalled();
    });
});
