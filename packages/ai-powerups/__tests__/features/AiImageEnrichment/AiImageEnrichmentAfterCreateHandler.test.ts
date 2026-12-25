import { describe, it, expect, vi } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { FileAfterCreateEventHandler } from "@webiny/api-file-manager/features/file/CreateFile/events.js";
import { TaskService } from "@webiny/api-core/features/task/TaskService/index.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { AiImageEnrichmentAfterCreateHandler } from "~/api/features/AiImageEnrichment/AiImageEnrichmentAfterCreateHandler.js";

const setup = () => {
    const trigger = vi.fn(async () => Result.ok({ id: "task-1" }));
    const container = new Container();
    container.registerInstance(TaskService, { trigger } as unknown as TaskService.Interface);
    container.registerInstance(Logger, { error: vi.fn() } as unknown as Logger.Interface);
    container.register(AiImageEnrichmentAfterCreateHandler);
    const [handler] = container.resolveAll(FileAfterCreateEventHandler);
    const created = (file: Record<string, unknown>) =>
        handler.handle({ payload: { file } } as unknown as FileAfterCreateEventHandler.Event);
    return { trigger, created };
};

describe("AiImageEnrichmentAfterCreateHandler", () => {
    it("starts enrichment for an uploaded image", async () => {
        const { trigger, created } = setup();

        await created({ id: "f1", type: "image/png", metadata: {} });

        expect(trigger).toHaveBeenCalledTimes(1);
    });

    it("skips an image created with metadata.aiImageEnrichment set to false", async () => {
        const { trigger, created } = setup();

        await created({ id: "f2", type: "image/png", metadata: { aiImageEnrichment: false } });

        expect(trigger).not.toHaveBeenCalled();
    });

    it("skips files that are not images", async () => {
        const { trigger, created } = setup();

        await created({ id: "f3", type: "application/pdf", metadata: {} });

        expect(trigger).not.toHaveBeenCalled();
    });
});
