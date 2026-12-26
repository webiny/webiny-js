import type { AiSdkToolDefinition } from "./abstractions.js";

/**
 * Where a tool is offered, read from its `availableIn`. A tool that names no surface is offered on
 * every one, so registering a tool once is enough for the assistant and MCP clients alike.
 */
export class AiSdkToolAvailability {
    private constructor(private readonly surfaces: readonly AiSdkToolDefinition.Surface[] | null) {}

    static of(tool: AiSdkToolDefinition.Interface): AiSdkToolAvailability {
        return new AiSdkToolAvailability(tool.availableIn ?? null);
    }

    isAvailableIn(surface: AiSdkToolDefinition.Surface): boolean {
        if (this.surfaces === null) {
            return true;
        }
        return this.surfaces.includes(surface);
    }
}
