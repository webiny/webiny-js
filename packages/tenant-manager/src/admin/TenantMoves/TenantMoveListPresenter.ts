import { makeAutoObservable } from "mobx";
import { observable } from "mobx";
import { reaction } from "mobx";
import type { IReactionDisposer } from "mobx";
import { Result } from "@webiny/feature/admin";
import { ContentEntriesCacheProvider } from "@webiny/app-headless-cms/features/contentEntry/abstractions.js";
import { DeclaredStorages } from "~/admin/domain/DeclaredStorages.js";
import { RefreshPace } from "~/admin/domain/RefreshPace.js";
import { TenantStoragesRepository } from "~/admin/TenantStorages/abstractions.js";
import type { TenantEntry } from "~/admin/types.js";
import { MAX_TENANTS_PER_MOVES_REQUEST } from "~/shared/constants.js";
import { TENANT_MODEL_ID } from "~/shared/constants.js";
import { Tenant } from "~/shared/Tenant.js";
import type { TenantValues } from "~/shared/Tenant.js";
import { TenantMovesRepository } from "./abstractions.js";
import { TenantMoveListPresenter as PresenterAbstraction } from "./abstractions.js";

type Machinery =
    | "moves"
    | "storages"
    | "cacheProvider"
    | "timer"
    | "stopFollowing"
    | "refreshing"
    | "pace"
    | "generation"
    | "loadedIds"
    | "tryingAgain";

class TenantMoveListPresenterImpl implements PresenterAbstraction.Interface {
    private timer: ReturnType<typeof setInterval> | null = null;
    private stopFollowing: IReactionDisposer | null = null;
    private refreshing = false;
    private pace = RefreshPace.start();
    private generation = 0;
    private loadedIds = new Set<string>();
    private tryingAgain = observable.set<string>();

    constructor(
        private moves: TenantMovesRepository.Interface,
        private storages: TenantStoragesRepository.Interface,
        private cacheProvider: ContentEntriesCacheProvider.Interface
    ) {
        makeAutoObservable<this, Machinery>(this, {
            moves: false,
            storages: false,
            cacheProvider: false,
            timer: false,
            stopFollowing: false,
            refreshing: false,
            pace: false,
            generation: false,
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
            () => this.refresh(),
            { fireImmediately: true }
        );
        this.timer = setInterval(() => this.refresh(), RefreshPace.NORMAL_MS);
    }

    dispose(): void {
        this.stopFollowing?.();
        this.stopFollowing = null;
        if (this.timer) {
            clearInterval(this.timer);
            this.timer = null;
        }
        this.generation++;
        this.refreshing = false;
        this.pace = RefreshPace.start();
        this.loadedIds.clear();
    }

    getState(entry: TenantEntry): PresenterAbstraction.State | null {
        const tenant = this.toTenant(entry);
        const move = this.moves.getMove(tenant.id);
        if (!move || !tenant.isMovable()) {
            return null;
        }

        const target = this.declared.labelOf(move.target);
        const source = this.declared.labelOf(move.source);
        const failure = move.getFailure();
        if (failure !== null) {
            return {
                status: "failed",
                label: move.isSwitched() ? "Catching up failed" : `Move to ${target} failed`,
                detail: failure,
                canTryAgain: move.isSwitched() || this.hasTargets(tenant),
                isTryingAgain: this.tryingAgain.has(tenant.id)
            };
        }
        if (!move.isRunning()) {
            return null;
        }
        const state = { canTryAgain: false, isTryingAgain: false };
        if (!move.isSwitched()) {
            return { ...state, status: "moving", label: `Moving to ${target}`, detail: null };
        }
        return {
            ...state,
            status: "catchingUp",
            label: "Catching up",
            detail: `The latest changes are still arriving from ${source}.`
        };
    }

    canBeMoved(entry: TenantEntry): boolean {
        return this.hasTargets(this.toTenant(entry));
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
        if (result.isFail()) {
            // Someone else may have tried it again, or moved the tenant meanwhile.
            await this.moves.load([entryId]);
        }
        this.endTryingAgain(entryId);
        return result;
    }

    private endTryingAgain(tenantId: string): void {
        this.tryingAgain.delete(tenantId);
    }

    private toTenant(entry: TenantEntry): Tenant {
        return Tenant.from({ id: entry.entryId, values: entry.values });
    }

    private hasTargets(tenant: Tenant): boolean {
        return this.declared.listTargetsFor(tenant).length > 0;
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
     * Asks only for the tenants just listed and the ones being moved: the others don't change by
     * themselves.
     */
    private async refresh(): Promise<void> {
        if (this.refreshing || !this.pace.allowsAt(Date.now())) {
            return;
        }
        const ids = this.movableIds.filter(
            id => !this.loadedIds.has(id) || this.moves.getMove(id)?.isRunning()
        );
        if (!ids.length) {
            return;
        }

        this.refreshing = true;
        const generation = this.generation;
        const pace = await this.loadInParts(ids);
        if (generation === this.generation) {
            this.refreshing = false;
            this.pace = pace;
        }
    }

    /* A part that fails doesn't hold back the others, and only its tenants are asked for again. */
    private async loadInParts(ids: string[]): Promise<RefreshPace> {
        const generation = this.generation;
        let hasFailed = false;
        for (let start = 0; start < ids.length; start += MAX_TENANTS_PER_MOVES_REQUEST) {
            const part = ids.slice(start, start + MAX_TENANTS_PER_MOVES_REQUEST);
            const result = await this.moves.load(part);
            if (generation !== this.generation) {
                break;
            }
            if (result.isOk()) {
                part.forEach(id => this.loadedIds.add(id));
                continue;
            }
            if (result.error.is("Security/Identity/NotAuthorized")) {
                return this.pace.stop();
            }
            hasFailed = true;
        }
        return hasFailed ? this.pace.slowDown(Date.now()) : RefreshPace.start();
    }
}

export const TenantMoveListPresenter = PresenterAbstraction.createImplementation({
    implementation: TenantMoveListPresenterImpl,
    dependencies: [TenantMovesRepository, TenantStoragesRepository, ContentEntriesCacheProvider]
});
