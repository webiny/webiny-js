import { readdirSync } from "node:fs";
import { readFileSync } from "node:fs";
import { statSync } from "node:fs";
import { join } from "node:path";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ReviewApprovedEventHandler } from "@webiny/api-workflows/features/review/ApproveReviewStep/index.js";
import { ReviewStepApprovedEventHandler } from "@webiny/api-workflows/features/review/ApproveReviewStep/index.js";
import { ReviewCancelledEventHandler } from "@webiny/api-workflows/features/review/CancelReview/index.js";
import { ReviewOverriddenEventHandler } from "@webiny/api-workflows/features/review/OverrideReview/index.js";
import { ReviewStepReassignedEventHandler } from "@webiny/api-workflows/features/review/ReassignReviewStep/index.js";
import { ReviewStepRejectedEventHandler } from "@webiny/api-workflows/features/review/RejectReviewStep/index.js";
import { ReviewRequestedEventHandler } from "@webiny/api-workflows/features/review/RequestReview/index.js";
import { ReviewStepRestartedEventHandler } from "@webiny/api-workflows/features/review/RestartReviewStep/index.js";
import { ReviewStepReachedEventHandler } from "@webiny/api-workflows/features/review/ReviewStepReacher/events.js";
import { ReviewStepFailedEventHandler } from "@webiny/api-workflows/features/review/shared/events.js";
import { ReviewStepStartedEventHandler } from "@webiny/api-workflows/features/review/StartReviewStep/index.js";
import { ReviewStepTakenOverEventHandler } from "@webiny/api-workflows/features/review/TakeOverReviewStep/index.js";
import { minimalContainer } from "../captureEntryActivity/minimalContainer.js";

/*
 * The entry coverage guard, extended to the workflows app. Same failure it exists to catch: a new
 * review event appears upstream, nobody subscribes, and the timeline quietly stops describing
 * reviews. Every event the workflows app declares must be captured below or opted out with a
 * reason; a review event can only be opted out by name.
 *
 * Reviews have no delete event: a review is deleted with its revision or its entry, whose own
 * records cover it.
 */

/** Every captured event, with the handler abstraction the activity log registers for it. */
const CAPTURED_EVENTS: Record<string, unknown> = {
    "Workflows/Review/Requested": ReviewRequestedEventHandler,
    "Workflows/Review/StepReached": ReviewStepReachedEventHandler,
    "Workflows/Review/StepStarted": ReviewStepStartedEventHandler,
    "Workflows/Review/StepTakenOver": ReviewStepTakenOverEventHandler,
    "Workflows/Review/StepReassigned": ReviewStepReassignedEventHandler,
    "Workflows/Review/StepApproved": ReviewStepApprovedEventHandler,
    // Also records the review's rejection: there is no event of its own for it.
    "Workflows/Review/StepRejected": ReviewStepRejectedEventHandler,
    "Workflows/Review/StepFailed": ReviewStepFailedEventHandler,
    "Workflows/Review/StepRestarted": ReviewStepRestartedEventHandler,
    "Workflows/Review/Cancelled": ReviewCancelledEventHandler,
    "Workflows/Review/Approved": ReviewApprovedEventHandler,
    "Workflows/Review/Overridden": ReviewOverriddenEventHandler
};

interface OptOutRule {
    matches: (eventType: string) => boolean;
    label: string;
    reason: string;
}

const OPT_OUT_RULES: OptOutRule[] = [
    {
        matches: eventType => eventType.startsWith("Workflows/Workflow/"),
        label: "workflow definitions",
        reason:
            "Creating, changing or deleting a workflow is configuration of the review process, " +
            "not activity on any entry, so there is no timeline to record it on."
    }
];

const WORKFLOWS_SRC = join(import.meta.dirname, "../../../../../api-workflows/src");

const EVENT_TYPE = /eventType\s*=\s*"(Workflows\/[^"]+)"/g;

const declaredEventTypes = (): string[] => {
    const types = new Set<string>();

    const walk = (dir: string): void => {
        for (const name of readdirSync(dir)) {
            const path = join(dir, name);

            if (statSync(path).isDirectory()) {
                if (name !== "__tests__") {
                    walk(path);
                }
                continue;
            }

            if (!name.endsWith(".ts")) {
                continue;
            }

            for (const match of readFileSync(path, "utf8").matchAll(EVENT_TYPE)) {
                types.add(match[1]!);
            }
        }
    };

    walk(WORKFLOWS_SRC);

    return [...types].sort();
};

const optOutFor = (eventType: string) => OPT_OUT_RULES.find(rule => rule.matches(eventType));

const isCaptured = (eventType: string) => Object.hasOwn(CAPTURED_EVENTS, eventType);

describe("the scan itself", () => {
    it("finds the workflows events, so the guard cannot pass vacuously", () => {
        const types = declaredEventTypes();

        expect(types.length).toBeGreaterThan(12);
        expect(types).toContain("Workflows/Review/StepApproved");
    });
});

describe("every workflows event is captured or opted out", () => {
    const eventTypes = declaredEventTypes();

    it.each(eventTypes)("%s is captured or opted out, not both", eventType => {
        const optedOut = optOutFor(eventType) !== undefined;

        expect(
            isCaptured(eventType) !== optedOut,
            `"${eventType}" must be either captured or opted out. If the workflows app gained a ` +
                `review event, add a handler and list it in CAPTURED_EVENTS.`
        ).toBe(true);
    });

    it("has no stale entries in CAPTURED_EVENTS", () => {
        expect(Object.keys(CAPTURED_EVENTS).filter(type => !eventTypes.includes(type))).toEqual([]);
    });

    it("captures every review event", () => {
        const reviewEvents = eventTypes.filter(type => type.startsWith("Workflows/Review/"));

        expect(Object.keys(CAPTURED_EVENTS).sort()).toEqual(reviewEvents.sort());
    });

    it("gives every opt-out a reason", () => {
        for (const rule of OPT_OUT_RULES) {
            expect(rule.reason.length).toBeGreaterThan(40);
            expect(rule.label).toBeTruthy();
        }
    });

    it.each(Object.keys(CAPTURED_EVENTS))("%s has a handler registered", eventType => {
        // The declaration above is only coverage if the extension really registers the handler.
        const container = minimalContainer();
        const handlers = container.resolveAll(CAPTURED_EVENTS[eventType] as never);

        expect(handlers.length).toBeGreaterThan(0);
    });
});
