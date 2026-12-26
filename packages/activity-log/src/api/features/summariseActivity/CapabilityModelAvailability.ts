import { ResolveAiCapabilityUseCase } from "@webiny/ai-powerups/api/features/Capabilities/index.js";
import { ACTIVITY_LOG_SUMMARY_CAPABILITY_ID } from "./ActivityLogSummaryCapability.js";
import { SummaryModelAvailability as Abstraction } from "./abstractions.js";

/**
 * Whether the summary capability resolves to a model, asked once per request.
 *
 * Asked on the write path, inside an entry save. Resolving the capability reads settings and
 * decrypts every connection's key, and nothing below remembers the answer, so it is remembered here
 * for the request. Registered per request, so a change of settings applies to the next one.
 */
class CapabilityModelAvailabilityImpl implements Abstraction.Interface {
    private answer: Promise<boolean> | undefined;

    /**
     * Optional, because AI Power-Ups registers nothing when it is off. A required dependency would
     * fail every entry save, since it is resolved before any guard here can run.
     */
    constructor(private readonly resolveCapability?: ResolveAiCapabilityUseCase.Interface) {}

    isAvailable(): Promise<boolean> {
        if (!this.answer) {
            this.answer = this.resolve();
        }
        return this.answer;
    }

    private async resolve(): Promise<boolean> {
        if (!this.resolveCapability) {
            return false;
        }

        try {
            const resolved = await this.resolveCapability.execute(
                ACTIVITY_LOG_SUMMARY_CAPABILITY_ID
            );
            return resolved.isOk();
        } catch {
            return false;
        }
    }
}

export const CapabilityModelAvailability = Abstraction.createImplementation({
    implementation: CapabilityModelAvailabilityImpl,
    dependencies: [[ResolveAiCapabilityUseCase, { optional: true }]]
});
