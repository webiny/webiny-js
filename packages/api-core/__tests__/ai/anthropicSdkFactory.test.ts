import { Container } from "@webiny/di";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { AiModelCatalog } from "~/features/ai/abstractions.js";
import { AiModelRegistry as Registry } from "~/features/ai/abstractions.js";
import { AiModelRegistry } from "~/features/ai/AiModelRegistry.js";
import { AnthropicSdkFactory } from "~/features/ai/AnthropicSdkFactory.js";

describe("Anthropic model retirements", () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    it.each(["fallback", "catalog"])("honors shutdown dates in the %s", async source => {
        const provider = {
            id: "anthropic",
            name: "Anthropic",
            models: [
                { id: "claude-sonnet-4-5", name: "Sonnet" },
                { id: "claude-sonnet-4-5-20250929", name: "Sonnet snapshot" },
                { id: "claude-opus-4-5", name: "Opus" },
                { id: "claude-opus-4-5-20251101", name: "Opus snapshot" },
                { id: "claude-haiku-4-5", name: "Haiku" },
                { id: "catalog-only", name: "New model" }
            ]
        };
        const container = new Container();
        container.register(AnthropicSdkFactory);
        container.registerInstance(AiModelCatalog, {
            listProviders: async () => (source === "catalog" ? [provider] : undefined)
        });
        container.register(AiModelRegistry);
        const registry = container.resolve(Registry);

        vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-01-21T23:59:59Z") });
        const before = await registry.listModels();
        const ids = before.map(m => m.modelId);
        expect(ids).not.toContain("claude-sonnet-4-5");
        expect(ids).not.toContain("claude-sonnet-4-5-20250929");
        expect(ids).toContain("claude-opus-4-5");

        vi.setSystemTime(new Date("2027-01-22"));
        const after = await registry.listModels();
        const remaining = after.map(m => m.modelId);
        expect(remaining).not.toContain("claude-opus-4-5");
        expect(remaining).not.toContain("claude-opus-4-5-20251101");
        expect(remaining).toContain("claude-haiku-4-5");
        if (source === "catalog") {
            expect(remaining).toContain("catalog-only");
        }
    });
});
