import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { ResolveAiCapabilityUseCase } from "@webiny/ai-powerups/api/features/Capabilities/index.js";
import { CapabilityModelAvailability } from "~/api/features/summariseActivity/CapabilityModelAvailability.js";
import { SummaryModelAvailability } from "~/api/features/summariseActivity/index.js";

const availability = (execute?: () => Promise<unknown>) => {
    const container = new Container();
    const spy = vi.fn(execute ?? (async () => Result.ok({})));

    if (execute !== undefined) {
        container.registerInstance(ResolveAiCapabilityUseCase, { execute: spy } as never);
    }
    container.register(CapabilityModelAvailability);

    return { availability: container.resolve(SummaryModelAvailability), execute: spy };
};

describe("whether a summary model can be reached", () => {
    it("is when the capability resolves", async () => {
        const { availability: subject, execute } = availability(async () => Result.ok({}));

        await expect(subject.isAvailable()).resolves.toBe(true);
        expect(execute).toHaveBeenCalledWith("cmsActivityLogSummary");
    });

    it("isn't when AI Power-Ups isn't registered", async () => {
        const { availability: subject } = availability();

        await expect(subject.isAvailable()).resolves.toBe(false);
    });

    it("isn't when no model is configured", async () => {
        const { availability: subject } = availability(async () => {
            return Result.fail(new Error("No AI provider configured."));
        });

        await expect(subject.isAvailable()).resolves.toBe(false);
    });

    it("isn't when resolving throws", async () => {
        const { availability: subject } = availability(async () => {
            throw new Error("settings unreadable");
        });

        await expect(subject.isAvailable()).resolves.toBe(false);
    });

    it("is asked once, however many saves ask", async () => {
        const { availability: subject, execute } = availability(async () => Result.ok({}));

        await subject.isAvailable();
        await subject.isAvailable();

        expect(execute).toHaveBeenCalledTimes(1);
    });
});
