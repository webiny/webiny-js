import { makeAutoObservable } from "mobx";
import { observable } from "mobx";
import { reaction } from "mobx";
import type { IReactionDisposer } from "mobx";
import { Result } from "@webiny/feature/admin";
import { ContentEntriesCacheProvider } from "@webiny/app-headless-cms/features/contentEntry/abstractions.js";
import { DeclaredStorages } from "~/admin/domain/DeclaredStorages.js";
import type { TenantMove } from "~/admin/domain/TenantMove.js";
import { LiveUpdates } from "~/admin/LiveUpdates/abstractions.js";
import { TenantStoragesRepository } from "~/admin/TenantStorages/abstractions.js";
import type { TenantEntry } from "~/admin/types.js";
import { MAX_TENANTS_PER_MOVES_REQUEST } from "~/shared/constants.js";
import { TENANT_MODEL_ID } from "~/shared/constants.js";
import { Tenant } from "~/shared/Tenant.js";
import type { TenantValues } from "~/shared/Tenant.js";
import { TenantMovesRepository } from "./abstractions.js";
import { TenantMoveListPresenter as PresenterAbstraction } from "./abstractions.js";
import type { RefreshOutcome } from "~/admin/shared/RepeatedRefresh.js";
import type { RefreshRequest } from "~/admin/shared/RepeatedRefresh.js";
import { MoveUpdates } from "./MoveUpdates.js";
import { STEP_ACTIVITIES } from "./stepTexts.js";

type Machinery =
    | "moves"
    | "storages"
    | "cacheProvider"
    | "updates"
    | "stopFollowing"
    | "loadedIds"
    | "tryingAgain";

class TenantMoveListPresenterImpl implements PresenterAbstraction.Interface {
    private updates: MoveUpdates;
    private stopFollowing: IReactionDisposer | null = null;
    private loadedIds = new Set<string>();
    private tryingAgain = observable.set<string>();

    constructor(
        private moves: TenantMovesRepository.Interface,
        private storages: TenantStoragesRepository.Interface,
        private cacheProvider: ContentEntriesCacheProvider.Interface,
        liveUpdates: LiveUpdates.Interface
    ) {
        this.updates = new MoveUpdates(liveUpdates, request => this.refresh(request));
        makeAutoObservable<this, Machinery>(this, {
            moves: false,
            storages: false,
            cacheProvider: false,
            updates: false,
            stopFollowing: false,
            loadedIds: false,
            tryingAgain: false
        });
    }

    init(): void {
        if (this.stopFollowing) {
            return;
        }
        this.stopFollowing = reaction(
            () => this.movableIds.join(","),
            () => this.updates.run()
        );
        this.updates.start();
    }

    dispose(): void {
        this.stopFollowing?.();
        this.stopFollowing = null;
        this.updates.stop();
        this.loadedIds.clear();
    }

    getState(entry: TenantEntry): PresenterAbstraction.State | null {
        const tenant = this.toTenant(entry);
        const move = this.moves.getMove(tenant.id);
        if (!move || !tenant.isMovable()) {
            return null;
        }

        const target = this.declared.labelOf(move.target);
        const failure = move.getFailure();
        if (failure !== null) {
            return {
                status: "failed",
                label: move.isSwitched() ? "Catching up failed" : `Move to ${target} failed`,
                detail: failure,
                canTryAgain: move.canBeTriedAgain(this.declared.hasTargetsFor(tenant)),
                isTryingAgain: this.tryingAgain.has(tenant.id)
            };
        }
        if (!move.isRunning()) {
            return null;
        }
        const isSwitched = move.isSwitched();
        return {
            status: isSwitched ? "catchingUp" : "moving",
            label: isSwitched ? "Catching up" : `Moving to ${target}`,
            detail: isSwitched ? this.describeCatchUp(move) : this.describeStep(move),
            canTryAgain: false,
            isTryingAgain: false
        };
    }

    hasMove(entry: TenantEntry): boolean {
        return this.moves.getMove(entry.entryId) !== undefined;
    }

    canBeMoved(entry: TenantEntry): boolean {
        return this.declared.hasTargetsFor(this.toTenant(entry));
    }

    hasUnfinishedMove(entry: TenantEntry): boolean {
        return this.moves.getMove(entry.entryId)?.isUnfinished() ?? false;
    }

    async tryAgain({ entryId }: TenantEntry): TenantMovesRepository.Return {
        const move = this.moves.getMove(entryId);
        if (!move || this.tryingAgain.has(entryId)) {
            return Result.ok();
        }
        this.tryingAgain.add(entryId);
        const result = await this.moves.retry(move);
        this.endTryingAgain(entryId);
        return result;
    }

    private endTryingAgain(tenantId: string): void {
        this.tryingAgain.delete(tenantId);
    }

    private describeStep(move: TenantMove): string {
        const activity = STEP_ACTIVITIES[move.currentStep];
        const { percent } = move.copied;
        return move.currentStep === "copy" && percent !== null
            ? `${activity}: ${percent}%`
            : activity;
    }

    private describeCatchUp(move: TenantMove): string {
        return move.hasChangesOfCopy()
            ? "Changes made during the copy have arrived."
            : `Changes made during the copy are still arriving from ${this.declared.labelOf(move.source)}.`;
    }

    private toTenant(entry: TenantEntry): Tenant {
        return Tenant.from({ id: entry.entryId, values: entry.values });
    }

    private get declared(): DeclaredStorages {
        return DeclaredStorages.from(this.storages.getData()?.storages ?? []);
    }

    private get movableIds(): string[] {
        const entries = this.cacheProvider.get(TENANT_MODEL_ID).getItems();
        const tenants = entries.map(entry =>
            Tenant.from({ id: entry.entryId, values: entry.values as TenantValues })
        );
        return tenants.filter(tenant => tenant.isMovable()).map(tenant => tenant.id);
    }

    /*
     * Usually asks only for the tenants just listed and the ones being moved: the others change only when
     * somebody starts a move.
     */
    private refresh({ everything, isStopped }: RefreshRequest): Promise<RefreshOutcome> | null {
        const ids = this.movableIds.filter(
            id => everything || !this.loadedIds.has(id) || this.moves.getMove(id)?.isRunning()
        );
        return ids.length ? this.loadInParts(ids, isStopped) : null;
    }

    /* A part that fails doesn't hold back the others, and only its tenants are asked for again. */
    private async loadInParts(ids: string[], isStopped: () => boolean): Promise<RefreshOutcome> {
        let outcome: RefreshOutcome = "done";
        for (let start = 0; start < ids.length; start += MAX_TENANTS_PER_MOVES_REQUEST) {
            const part = ids.slice(start, start + MAX_TENANTS_PER_MOVES_REQUEST);
            const result = await this.moves.load(part);
            if (isStopped()) {
                break;
            }
            if (result.isOk()) {
                part.forEach(id => this.loadedIds.add(id));
                continue;
            }
            if (result.error.is("Security/Identity/NotAuthorized")) {
                return "refused";
            }
            outcome = "failed";
        }
        return outcome;
    }
}

export const TenantMoveListPresenter = PresenterAbstraction.createImplementation({
    implementation: TenantMoveListPresenterImpl,
    dependencies: [
        TenantMovesRepository,
        TenantStoragesRepository,
        ContentEntriesCacheProvider,
        LiveUpdates
    ]
});
