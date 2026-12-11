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
import { registerInboundInputTypes } from "~/composition/registerInboundInputTypes.js";

interface ChainParams {
    /** The task definitions the root tenant's scope has: the activity log's only when it's on. */
    definitions?: string[];
    trigger?: () => Promise<Result<unknown, any>>;
}

const ALL_DEFINITIONS = [
    "hcmsEntriesEmptyTrashBins",
    "fileManagerDeleteTemporaryUploads",
    "activityLogSweepStaleValues"
];

const createChain = (params: ChainParams = {}) => {
    const definitions = params.definitions ?? ALL_DEFINITIONS;
    const trigger = vi.fn(params.trigger ?? (async () => Result.ok({})));
    const scope = {
        resolve: (abstraction: unknown) => {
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

    return { handlers, trigger, end, dispatch };
};

describe("Scheduled EventBridge rules", () => {
    it("every handler is in the chain", () => {
        expect(createChain().handlers).toHaveLength(3);
    });

    it.each([
        ["WebinyEmptyTrashBin", "hcmsEntriesEmptyTrashBins"],
        ["WebinyDeleteTemporaryUploads", "fileManagerDeleteTemporaryUploads"],
        ["WebinyActivityLogSweep", "activityLogSweepStaleValues"]
    ])("%s starts the %s task", async (detailType, definition) => {
        const chain = createChain();

        const result = await chain.dispatch(detailType);

        expect(result).toEqual({ success: true });
        expect(chain.trigger).toHaveBeenCalledTimes(1);
        expect(chain.trigger).toHaveBeenCalledWith({ definition });
    });

    it("an event no handler owns reaches the end of the chain", async () => {
        const chain = createChain();

        await chain.dispatch("SomethingElse");

        expect(chain.trigger).not.toHaveBeenCalled();
        expect(chain.end).toHaveBeenCalledTimes(1);
    });
});

describe("Activity log sweep rule", () => {
    it("succeeds without starting anything when the activity log is off", async () => {
        const chain = createChain({
            definitions: ["hcmsEntriesEmptyTrashBins", "fileManagerDeleteTemporaryUploads"]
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
