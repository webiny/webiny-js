import type { DateFormatter } from "@webiny/app-admin/features/dateFormatter/abstractions.js";
import type { DeclaredStorages } from "~/admin/domain/DeclaredStorages.js";
import { Duration } from "~/admin/domain/Duration.js";
import type { FollowedMove } from "~/admin/domain/FollowedMove.js";
import type { MoveStep } from "~/admin/domain/TenantMove.js";
import type { MoveStepStatus } from "~/admin/domain/TenantMove.js";
import type { TenantMove } from "~/admin/domain/TenantMove.js";
import type { TenantMoveRoundChanges } from "~/shared/TenantMoveRecord.js";
import type { IMoveCatchUpVm } from "./abstractions.js";
import type { IMoveCopyVm } from "./abstractions.js";
import type { IMoveNoticeVm } from "./abstractions.js";
import type { IMoveOutcomeVm } from "./abstractions.js";
import type { IMoveStepVm } from "./abstractions.js";
import type { IMoveVm } from "./abstractions.js";
import { STEP_LABELS } from "./stepTexts.js";

const STATUS_LABELS: Record<MoveStepStatus, string> = {
    done: "Done",
    running: "Running",
    failed: "Failed",
    canceled: "Canceled",
    waiting: "Waiting",
    notReached: "Not reached"
};

const WITH_SECONDS: Intl.DateTimeFormatOptions = { second: "2-digit" };

const TIME_ONLY: Intl.DateTimeFormatOptions = {
    ...WITH_SECONDS,
    year: undefined,
    month: undefined,
    day: undefined
};

interface MoveDescriptionParams {
    move: TenantMove;
    /* `undefined` until it's loaded. */
    followed: FollowedMove | undefined;
    storages: DeclaredStorages;
    dates: DateFormatter.Interface;
    now: number;
}

/* A tenant's move in words. */
export class MoveDescription {
    private readonly source: string;
    private readonly target: string;

    private constructor(private readonly params: MoveDescriptionParams) {
        const { move, storages } = params;
        this.source = storages.labelOf(move.source);
        this.target = storages.labelOf(move.target);
    }

    static of(params: MoveDescriptionParams): MoveDescription {
        return new MoveDescription(params);
    }

    get cancelConsequence(): string {
        return `The tenant stays on ${this.source}. What was copied so far is left on ${this.target}, unused, until a later move there replaces it.`;
    }

    toVm(): IMoveVm {
        return {
            route: `${this.source} → ${this.target}`,
            runsOn: this.runsOn,
            period: this.period,
            outcome: this.outcome,
            steps: this.params.move.listSteps().map(step => this.describeStep(step)),
            copy: this.copy,
            catchUp: this.catchUp,
            notices: [this.conflicts, this.unrecognised, this.missingModels].filter(
                notice => notice !== null
            )
        };
    }

    private get runsOn(): string | null {
        const { move } = this.params;
        if (move.isSwitchUncertain()) {
            return null;
        }
        return move.isSwitched() ? this.target : this.source;
    }

    private get period(): string {
        const { move, dates } = this.params;
        const started = `Started ${dates.format(move.startedOn)}`;
        return move.finishedOn && !move.isRunning()
            ? `${started}, ended ${dates.format(move.finishedOn)}`
            : started;
    }

    private get outcome(): IMoveOutcomeVm {
        const { move } = this.params;
        const failure = move.getFailure();
        if (failure !== null) {
            return { type: "danger", reason: failure, ...this.describeFailure() };
        }
        if (move.status === "canceled") {
            return {
                type: "warning",
                title: "The move was canceled",
                text: `The tenant stays on ${this.source}. Nothing changed for it.`,
                reason: null
            };
        }
        if (move.status === "finished") {
            return {
                type: "success",
                title: "The move is finished",
                text: `The tenant runs on ${this.target}. Its old data stays on ${this.source}, and nothing uses it any more.`,
                reason: null
            };
        }
        return move.isSwitched()
            ? {
                  type: "info",
                  title: "The tenant was switched and is catching up",
                  text: `It runs on ${this.target} and can be used.`,
                  reason: null
              }
            : {
                  type: "info",
                  title: "The tenant is being moved",
                  text: `It can be used during the move. It runs on ${this.source} until everything is copied and checked, and then switches to ${this.target} by itself.`,
                  reason: null
              };
    }

    private describeFailure(): Pick<IMoveOutcomeVm, "title" | "text"> {
        const { move } = this.params;
        if (move.isSwitched()) {
            return {
                title: "The move failed after the switch",
                text: `The tenant runs on ${this.target}, but some of the latest changes from ${this.source} can be missing. Try again to go on with this move.`
            };
        }
        if (move.isSwitchUncertain()) {
            return {
                title: "The move failed during the switch",
                text: `The tenant runs on ${this.source} or already on ${this.target}. Try again to find out and to complete the switch.`
            };
        }
        return {
            title: "The move failed before the switch",
            text: `The tenant still runs on ${this.source}, and nothing changed for it. Try again to start over.`
        };
    }

    private describeStep({ name, status, startedOn, finishedOn }: MoveStep): IMoveStepVm {
        const step = { name, label: STEP_LABELS[name], status, statusLabel: STATUS_LABELS[status] };
        if (startedOn === null) {
            return { ...step, time: null };
        }
        const start = this.formatTime(startedOn);
        const time = finishedOn
            ? `${start}, took ${Duration.between(startedOn, finishedOn)}`
            : `since ${start}`;
        return { ...step, time: finishedOn || status === "running" ? time : start };
    }

    private get copy(): IMoveCopyVm | null {
        const { copied } = this.params.move;
        if (copied.isEmpty()) {
            return null;
        }
        return {
            percent: copied.percent,
            amount: `${this.describeAmount(copied.done, copied.total)} records`,
            kinds: copied.kinds.map(({ kind, label, done, total }) => ({
                kind,
                label,
                amount: this.describeAmount(done, total)
            }))
        };
    }

    private describeAmount(done: number, total: number | null): string {
        const count = done.toLocaleString();
        return total === null ? count : `${count} of ${total.toLocaleString()}`;
    }

    private get catchUp(): IMoveCatchUpVm | null {
        const { move, followed } = this.params;
        if (!move.isSwitched()) {
            return null;
        }
        const rounds = followed?.listRounds() ?? [];
        const count = rounds.at(0)?.number ?? 0;
        return {
            arrival: this.arrival,
            duration: this.catchUpDuration,
            waitingTasks: this.waitingTasks,
            rounds: rounds.map(({ number, startedOn, changes }) => ({
                number,
                time: this.formatTime(startedOn),
                changes: this.describeChanges(changes)
            })),
            roundsNote:
                count > rounds.length ? `The last ${rounds.length} of ${count} rounds.` : null
        };
    }

    private get arrival(): IMoveCatchUpVm["arrival"] {
        const { move, followed } = this.params;
        if (!move.hasChangesOfCopy()) {
            return {
                type: "warning",
                text: `Changes made during the copy haven't arrived from ${this.source} yet. Until then, an edited record shows its old content, a new one is missing, and a deleted one is back.`
            };
        }
        const hasConflicts = (followed?.conflicts.count ?? 0) > 0;
        const exception = hasConflicts ? ", except for the ones listed under conflicts" : "";
        return { type: "success", text: `Changes made during the copy have arrived${exception}.` };
    }

    private get catchUpDuration(): string | null {
        const { move, followed, now } = this.params;
        if (!move.isRunning() || !followed) {
            return null;
        }
        const { catchesUpUntil } = followed;
        const reason = `because work that started before the switch can still write to ${this.source}`;
        if (catchesUpUntil === null) {
            return `It goes on catching up for a while, ${reason}.`;
        }
        return now < Date.parse(catchesUpUntil)
            ? `It goes on catching up until ${this.formatTime(catchesUpUntil)} at least, ${reason}.`
            : "It ends after the next round that finds nothing new, once no work from before the switch is running.";
    }

    private get waitingTasks(): string | null {
        const { move, followed } = this.params;
        const count = followed?.waitingTasks ?? 0;
        if (count === 0) {
            return null;
        }
        const tasks =
            count === 1
                ? "1 background task of the tenant waits"
                : `${count} background tasks of the tenant wait`;
        return move.isRunning()
            ? `${tasks} until the changes from ${this.source} have arrived.`
            : `${tasks} until the move is tried again.`;
    }

    private describeChanges(changes: TenantMoveRoundChanges[]): string {
        const { copied } = this.params.move;
        const kinds = changes.map(({ kind, added, changed, deleted }) => {
            const counts = [
                [added, "added"],
                [changed, "changed"],
                [deleted, "deleted"]
            ] as const;
            const parts = counts
                .filter(([count]) => count > 0)
                .map(([count, verb]) => `${count.toLocaleString()} ${verb}`);
            return `${copied.labelOf(kind)}: ${parts.join(", ")}`;
        });
        return kinds.join("; ") || "No changes";
    }

    private get conflicts(): IMoveNoticeVm | null {
        const { count, first } = this.params.followed?.conflicts ?? { count: 0, first: [] };
        return this.notice(count, {
            id: "conflicts",
            title: "Conflicts",
            explanation: `These changes from ${this.source} weren't carried over, because of what is on ${this.target} by now. ${this.target} keeps its version. The other one is still on ${this.source}.`,
            items: first.map(conflict => conflict.message)
        });
    }

    private get unrecognised(): IMoveNoticeVm | null {
        const unrecognised = this.params.followed?.report?.unrecognised;
        return this.notice(unrecognised?.count ?? 0, {
            id: "unrecognised",
            title: "Records that weren't copied",
            explanation: `No part of Webiny knows these records of the tenant, so they are only on ${this.source}. They can come from the project's own code.`,
            items: unrecognised?.examples ?? []
        });
    }

    private get missingModels(): IMoveNoticeVm | null {
        const models = this.params.followed?.report?.missingModels ?? [];
        return this.notice(models.length, {
            id: "missingModels",
            title: "Deleted models that still have entries",
            explanation:
                "The tenant has entries of these models, but the models no longer exist. The entries were copied as they are.",
            items: models
        });
    }

    private notice(count: number, notice: Omit<IMoveNoticeVm, "more">): IMoveNoticeVm | null {
        if (count === 0) {
            return null;
        }
        const others = count - notice.items.length;
        return {
            ...notice,
            title: `${notice.title} (${count.toLocaleString()})`,
            more: others > 0 ? `And ${others.toLocaleString()} more.` : null
        };
    }

    /* With the date when it isn't the day the move started. */
    private formatTime(date: string): string {
        const { move, dates } = this.params;
        const isFirstDay =
            new Date(date).toDateString() === new Date(move.startedOn).toDateString();
        return dates.format(date, isFirstDay ? TIME_ONLY : WITH_SECONDS);
    }
}
