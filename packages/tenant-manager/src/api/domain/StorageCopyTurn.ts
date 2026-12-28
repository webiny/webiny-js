type Phase = "copying" | "ended" | "switching";

/*
 * Which of a tenant's copies is the latest one, and who may work on it. Root has one per tenant, and
 * it's only replaced by a write that names the value it had. So of a new copy, the copy's own task and
 * a switch, only one goes ahead. Stored as a string, because such a write can't compare objects.
 */
export class StorageCopyTurn {
    private constructor(
        readonly copyId: string,
        private readonly phase: Phase,
        /* When the switch started. */
        private readonly switchedAt: number | null
    ) {}

    /* The copy's task may change the target. */
    static copying(copyId: string): StorageCopyTurn {
        return new StorageCopyTurn(copyId, "copying", null);
    }

    /* The copy is finished or failed: its task may no longer change anything. */
    static ended(copyId: string): StorageCopyTurn {
        return new StorageCopyTurn(copyId, "ended", null);
    }

    static switching(copyId: string, now: Date): StorageCopyTurn {
        return new StorageCopyTurn(copyId, "switching", now.getTime());
    }

    static parse(value: string): StorageCopyTurn {
        const [copyId, phase, switchedAt] = value.split("|");
        return new StorageCopyTurn(
            copyId,
            phase as Phase,
            switchedAt === undefined ? null : Number(switchedAt)
        );
    }

    hasSwitchStartedSince(time: number): boolean {
        return this.switchedAt !== null && this.switchedAt > time;
    }

    toString(): string {
        const parts = [this.copyId, this.phase];
        if (this.switchedAt !== null) {
            parts.push(String(this.switchedAt));
        }
        return parts.join("|");
    }
}
