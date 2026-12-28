import { createImplementation } from "@webiny/feature/api";
import { AiSdkFactory as AiSdkFactoryAbstraction } from "./abstractions.js";
import type { IAiSdk, IAiSdkModel } from "./abstractions.js";

const ANTHROPIC_MODELS: IAiSdkModel[] = [
    { id: "claude-fable-5-1", name: "Claude Fable 5.1" },
    { id: "claude-opus-5", name: "Claude Opus 5" },
    { id: "claude-sonnet-5", name: "Claude Sonnet 5" },
    { id: "claude-haiku-4-5", name: "Claude Haiku 4.5" },
    { id: "claude-fable-5", name: "Claude Fable 5" },
    { id: "claude-opus-4-8", name: "Claude Opus 4.8" },
    { id: "claude-opus-4-7", name: "Claude Opus 4.7" },
    { id: "claude-opus-4-6", name: "Claude Opus 4.6" },
    { id: "claude-sonnet-4-6", name: "Claude Sonnet 4.6" },
    { id: "claude-opus-4-5", name: "Claude Opus 4.5", deprecated: new Date("2026-11-23") }
];

class AnthropicSdkFactoryImpl implements AiSdkFactoryAbstraction.Interface {
    readonly id = "anthropic";
    readonly name = "Anthropic";
    readonly models = ANTHROPIC_MODELS;

    // https://platform.claude.com/docs/en/about-claude/model-deprecations
    readonly retirements = new Map([
        ["claude-sonnet-4-5", new Date("2026-11-30")],
        ["claude-sonnet-4-5-20250929", new Date("2026-11-30")],
        ["claude-opus-4-5", new Date("2027-01-22")],
        ["claude-opus-4-5-20251101", new Date("2027-01-22")]
    ]);

    async execute(apiKey?: string): Promise<IAiSdk> {
        const { createAnthropic } = await import("@ai-sdk/anthropic");
        const provider = createAnthropic({
            apiKey: apiKey ?? process.env.WEBINY_API_ANTHROPIC_API_KEY
        });
        return {
            languageModel: modelId => provider.chat(modelId)
        };
    }
}

export const AnthropicSdkFactory = createImplementation({
    abstraction: AiSdkFactoryAbstraction,
    implementation: AnthropicSdkFactoryImpl,
    dependencies: []
});
