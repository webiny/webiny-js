import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { EntryAfterDeleteMultipleEventHandler } from "@webiny/api-headless-cms/features/contentEntry/DeleteMultipleEntries/index.js";
import { EntryActivityRecorder } from "~/api/features/captureEntryActivity/abstractions.js";
import { RecordEntriesDeletedInBulk } from "~/api/features/captureEntryActivity/RecordEntriesDeletedInBulk.js";

/*
 * A bulk delete writes one record per entry inside the request, so how long the request waits
 * here is what is under test: writes overlap, but never more than a small bound at once.
 */

const BOUND = 10;

const subject = () => {
    const recorded: string[] = [];
    const correlationIds = new Set<string>();
    let inFlight = 0;
    let peak = 0;

    const recorder: EntryActivityRecorder.Interface = {
        async record(params) {
            inFlight++;
            peak = Math.max(peak, inFlight);
            await new Promise(resolve => setTimeout(resolve, 1));
            recorded.push(params.entry.id);
            correlationIds.add(params.correlationId ?? "");
            inFlight--;
        }
    };

    const container = new Container();
    container.registerInstance(EntryActivityRecorder, recorder);
    container.register(RecordEntriesDeletedInBulk);

    const [handler] = container.resolveAll(EntryAfterDeleteMultipleEventHandler);

    const deleteInBulk = async (count: number) => {
        const entries = Array.from({ length: count }, (_, i) => ({ id: `e-${i}` }));
        await handler!.handle({ payload: { model: { modelId: "article" }, entries } } as never);
    };

    return { deleteInBulk, recorded, correlationIds, peak: () => peak };
};

describe("recording a bulk delete", () => {
    it("records every entry under one correlation id", async () => {
        const { deleteInBulk, recorded, correlationIds } = subject();

        await deleteInBulk(25);

        expect([...recorded].sort()).toEqual(Array.from({ length: 25 }, (_, i) => `e-${i}`).sort());
        expect(correlationIds.size).toBe(1);
    });

    it("overlaps the writes, up to the bound and no further", async () => {
        const { deleteInBulk, peak } = subject();

        await deleteInBulk(35);

        expect(peak()).toBe(BOUND);
    });
});
