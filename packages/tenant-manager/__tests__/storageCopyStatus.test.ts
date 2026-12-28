import { describe, expect, it } from "vitest";
import { StorageCopyStatus } from "~/shared/StorageCopyStatus.js";
import type { StorageCopyStatusValue } from "~/shared/StorageCopyStatus.js";

const meaningOf = (value: StorageCopyStatusValue) => {
    const status = StorageCopyStatus.from(value);
    return {
        unfinished: status.isUnfinished(),
        waitingForSwitch: status.isWaitingForSwitch(),
        failed: status.isFailed(),
        used: status.isUsed()
    };
};

const none = { unfinished: false, waitingForSwitch: false, failed: false, used: false };

describe("StorageCopyStatus", () => {
    it("means exactly one thing", () => {
        expect(meaningOf("copying")).toEqual({ ...none, unfinished: true });
        expect(meaningOf("copied")).toEqual({ ...none, waitingForSwitch: true });
        expect(meaningOf("failed")).toEqual({ ...none, failed: true });
        expect(meaningOf("switched")).toEqual({ ...none, used: true });
    });
});
