import type { TenantMoveRecord } from "~/shared/TenantMoveRecord.js";
import type { TenantMoveStepName } from "~/shared/TenantMoveRecord.js";
import { CopiedData } from "./CopiedData.js";

/* What the tenants list needs to know about a move. */
export type TenantMoveSummary = Pick<
    TenantMoveRecord,
    | "id"
    | "tenantId"
    | "source"
    | "target"
    | "status"
    | "startedOn"
    | "requestedOn"
    | "switchedOn"
    | "finishedOn"
    | "steps"
    | "copied"
    | "roundCount"
    | "error"
>;

/*
 * - `waiting`: the move will get to it.
 * - `notReached`: the move ended before it.
 */
export type MoveStepStatus = "done" | "running" | "failed" | "canceled" | "waiting" | "notReached";

export interface MoveStep {
    name: TenantMoveStepName;
    status: MoveStepStatus;
    startedOn: string | null;
    finishedOn: string | null;
}

const STEPS: TenantMoveStepName[] = ["check", "copy", "verify", "access", "switch", "catchUp"];

/* A tenant's latest move to another storage, as far as the admin knows. */
export class TenantMove {
    private constructor(private readonly record: TenantMoveSummary) {}

    static from(record: TenantMoveSummary): TenantMove {
        return new TenantMove(record);
    }

    get id(): string {
        return this.record.id;
    }

    get tenantId(): string {
        return this.record.tenantId;
    }

    get source(): string {
        return this.record.source;
    }

    get target(): string {
        return this.record.target;
    }

    get startedOn(): string {
        return this.record.startedOn;
    }

    /* `null` while it runs, also when it ended before and was tried again. */
    get endedOn(): string | null {
        return this.isRunning() ? null : this.record.finishedOn;
    }

    get copied(): CopiedData {
        return CopiedData.from(this.record.copied);
    }

    /* Where it is, or where it ended. */
    get currentStep(): TenantMoveStepName {
        return this.record.steps.at(-1)?.name ?? STEPS[0];
    }

    /* All the steps of a move, also the ones it didn't get to. */
    listSteps(): MoveStep[] {
        return STEPS.map(name => {
            const step = this.record.steps.find(step => step.name === name);
            if (!step) {
                const status = this.isRunning() ? "waiting" : "notReached";
                return { name, status, startedOn: null, finishedOn: null };
            }
            const { startedOn, finishedOn } = step;
            return {
                name,
                status: finishedOn ? "done" : this.openStepStatus,
                startedOn,
                finishedOn
            };
        });
    }

    isRunning(): boolean {
        return this.record.status === "running";
    }

    isCanceled(): boolean {
        return this.record.status === "canceled";
    }

    isFinished(): boolean {
        return this.record.status === "finished";
    }

    /* Until the switch begins. The API has the last word. */
    canBeCanceled(): boolean {
        return this.isRunning() && !this.isSwitched() && this.currentStep !== "switch";
    }

    /* Everything that was changed on the old storage during the copy is on the new one. */
    hasChangesOfCopy(): boolean {
        return this.record.roundCount > 0;
    }

    /*
     * It ended in the middle of the switch, so nobody knows yet on which storage the tenant runs. Trying
     * again finds out, and completes the switch.
     */
    isSwitchUncertain(): boolean {
        return this.isFailed() && !this.isSwitched() && this.currentStep === "switch";
    }

    /* Trying it again goes on with it. Otherwise it starts over, with a new move. */
    isContinuable(): boolean {
        return this.isFailed() && (this.isSwitched() || this.isSwitchUncertain());
    }

    /* Starting over needs a storage to move the tenant to, and the deploy can have none left. */
    canBeTriedAgain(hasTargets: boolean): boolean {
        return this.isFailed() && (this.isContinuable() || hasTargets);
    }

    /* The tenant runs on the new storage. */
    isSwitched(): boolean {
        return this.record.switchedOn !== null;
    }

    /* While it is, the tenant can't be moved again: it's running, or its new storage lacks changes. */
    isUnfinished(): boolean {
        return this.isRunning() || this.isContinuable();
    }

    /* Why it failed, or `null` when it didn't. */
    getFailure(): string | null {
        return this.isFailed() ? (this.record.error?.message ?? "The move failed.") : null;
    }

    /*
     * Whether an answer of the API is news. It can be older than what is known: it was asked for before
     * a move was started or tried again, or the API read something that is a moment behind.
     */
    isReplacedBy(answer: TenantMove): boolean {
        if (answer.id !== this.id) {
            return Date.parse(answer.record.startedOn) > Date.parse(this.record.startedOn);
        }
        const newerBy = Date.parse(answer.record.requestedOn) - Date.parse(this.record.requestedOn);
        if (newerBy !== 0) {
            return newerBy > 0;
        }
        // By itself, a move only gets further.
        return this.isFinished() ? answer.isFinished() : answer.isSwitched() || !this.isSwitched();
    }

    private get openStepStatus(): MoveStepStatus {
        const { status } = this.record;
        return status === "finished" ? "done" : status;
    }

    private isFailed(): boolean {
        return this.record.status === "failed";
    }
}
