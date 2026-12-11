/**
 * The daily EventBridge rules all invoke the same Lambda, so every EventBridge handler sees every
 * rule's event. Each handler must pass an event that isn't its own on to the next one, or the
 * handlers after it never see theirs.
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
import { BulkActionsEventBridgeLambdaHandlerFeature } from "@webiny/api-headless-cms-bulk-actions-aws";
import { DeleteTemporaryUploadsEventBridgeFeature } from "@webiny/api-file-manager-s3";

const createChain = () => {
    const trigger = vi.fn(async () => Result.ok({}));
    const container = new Container();
    container.registerInstance(TenantScopes, {
        withRootTenant: async (cb: (scope: unknown) => Promise<unknown>) => {
            return cb({
                resolve: (abstraction: unknown) => {
                    expect(abstraction).toBe(TaskService);
                    return { trigger };
                }
            });
        }
    } as unknown as TenantScopes.Interface);
    // In the order registerInboundInputTypes registers them.
    BulkActionsEventBridgeLambdaHandlerFeature.register(container);
    DeleteTemporaryUploadsEventBridgeFeature.register(container);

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

describe("Daily EventBridge rules", () => {
    it("both handlers are in the chain", () => {
        expect(createChain().handlers).toHaveLength(2);
    });

    it.each([
        ["WebinyEmptyTrashBin", "hcmsEntriesEmptyTrashBins"],
        ["WebinyDeleteTemporaryUploads", "fileManagerDeleteTemporaryUploads"]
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
