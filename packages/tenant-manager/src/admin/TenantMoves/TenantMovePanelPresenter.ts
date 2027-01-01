import { makeAutoObservable } from "mobx";
import { observableRef } from "mobx";
import { DateFormatter } from "@webiny/app-admin/features/dateFormatter/abstractions.js";
import { Result } from "@webiny/feature/admin";
import { DeclaredStorages } from "~/admin/domain/DeclaredStorages.js";
import type { TenantMove } from "~/admin/domain/TenantMove.js";
import { LiveUpdates } from "~/admin/LiveUpdates/abstractions.js";
import { TenantStoragesRepository } from "~/admin/TenantStorages/abstractions.js";
import type { TenantEntry } from "~/admin/types.js";
import { Tenant } from "~/shared/Tenant.js";
import { TenantMovePanelPresenter as PresenterAbstraction } from "./abstractions.js";
import { TenantMovesRepository } from "./abstractions.js";
import { MoveDescription } from "./MoveDescription.js";
import { MoveUpdates } from "./MoveUpdates.js";
import type { RefreshOutcome } from "~/admin/shared/RepeatedRefresh.js";
import type { RefreshRequest } from "~/admin/shared/RepeatedRefresh.js";

/* Asking again changes nothing about these. */
const FINAL_ERRORS = [
    "Security/Identity/NotAuthorized",
    "TenantManager/TenantMove/NotFound"
] as const;

interface Request {
    kind: "cancel" | "tryAgain";
}

type Internals = "moves" | "storages" | "dates" | "tenant" | "request" | "updates";

class TenantMovePanelPresenterImpl implements PresenterAbstraction.Interface {
    private tenant: Tenant | null = null;
    private error: string | null = null;
    /* What root asked for, until the API has answered. */
    private request: Request | null = null;
    private updates: MoveUpdates;

    constructor(
        private moves: TenantMovesRepository.Interface,
        private storages: TenantStoragesRepository.Interface,
        private dates: DateFormatter.Interface,
        liveUpdates: LiveUpdates.Interface
    ) {
        this.updates = new MoveUpdates(liveUpdates, request => this.refresh(request));
        makeAutoObservable<this, Internals>(this, {
            moves: false,
            storages: false,
            dates: false,
            tenant: observableRef,
            request: observableRef,
            updates: false
        });
    }

    get vm(): PresenterAbstraction.ViewModel {
        const { move, description } = this;
        return {
            open: this.tenant !== null,
            title: `Move of "${this.tenant?.values.name ?? ""}"`,
            isLoading: this.tenant !== null && !move && this.error === null,
            error: this.error,
            move: description?.toVm() ?? null,
            canCancel: move?.canBeCanceled() ?? false,
            isCanceling: this.request?.kind === "cancel",
            cancelConsequence: description?.cancelConsequence ?? "",
            canTryAgain: this.canTryAgain,
            isTryingAgain: this.request?.kind === "tryAgain"
        };
    }

    open(entry: TenantEntry): void {
        this.close();
        this.tenant = Tenant.from({ id: entry.entryId, values: entry.values });
        this.updates.start();
    }

    close(): void {
        this.updates.stop();
        this.tenant = null;
        this.error = null;
        this.request = null;
    }

    async cancel(): TenantMovesRepository.Return {
        return this.send("cancel", move => this.moves.cancel(move));
    }

    async tryAgain(): TenantMovesRepository.Return {
        return this.send("tryAgain", move => this.moves.retry(move));
    }

    private get move(): TenantMove | undefined {
        return this.tenant ? this.moves.getMove(this.tenant.id) : undefined;
    }

    private get declared(): DeclaredStorages {
        return DeclaredStorages.from(this.storages.getData()?.storages ?? []);
    }

    private get canTryAgain(): boolean {
        const { tenant, move } = this;
        if (!tenant || !move) {
            return false;
        }
        return move.canBeTriedAgain(this.declared.hasTargetsFor(tenant));
    }

    private get description(): MoveDescription | null {
        const { move } = this;
        if (!move) {
            return null;
        }
        return MoveDescription.of({
            move,
            followed: this.moves.getFollowed(move.tenantId),
            storages: this.declared,
            dates: this.dates,
            now: Date.now()
        });
    }

    private async send(
        kind: Request["kind"],
        ask: (move: TenantMove) => TenantMovesRepository.Return
    ): TenantMovesRepository.Return {
        const { move } = this;
        if (!move || this.request) {
            return Result.ok();
        }
        const request: Request = { kind };
        this.request = request;
        const result = await ask(move);
        this.endRequest(request);
        return result;
    }

    /* By now the panel can show another tenant, with a request of its own. */
    private endRequest(request: Request): void {
        if (this.request === request) {
            this.request = null;
        }
    }

    /* Once a move has ended and that was read too, nothing changes unless somebody starts another one. */
    private refresh({ everything, isStopped }: RefreshRequest): Promise<RefreshOutcome> | null {
        const { tenant, move } = this;
        if (!tenant) {
            return null;
        }
        const followed = this.moves.getFollowed(tenant.id);
        const isComplete = move && followed && !followed.isBehind(move);
        return isComplete && !everything ? null : this.follow(tenant.id, isStopped);
    }

    private async follow(tenantId: string, isStopped: () => boolean): Promise<RefreshOutcome> {
        const result = await this.moves.follow(tenantId);
        if (isStopped()) {
            return "done";
        }
        if (result.isOk()) {
            this.showError(null);
            return "done";
        }
        const { error } = result;
        this.showError(error.message);
        return FINAL_ERRORS.some(code => error.is(code)) ? "refused" : "failed";
    }

    private showError(message: string | null): void {
        this.error = message;
    }
}

export const TenantMovePanelPresenter = PresenterAbstraction.createImplementation({
    implementation: TenantMovePanelPresenterImpl,
    dependencies: [TenantMovesRepository, TenantStoragesRepository, DateFormatter, LiveUpdates]
});
