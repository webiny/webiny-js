import { makeAutoObservable } from "mobx";
import { reaction } from "mobx";
import type { IReactionDisposer } from "mobx";
import { ContentEntriesCacheProvider } from "@webiny/app-headless-cms/features/contentEntry/abstractions.js";
import { DeclaredStorages } from "~/admin/domain/DeclaredStorages.js";
import { RefreshPace } from "~/admin/domain/RefreshPace.js";
import { TenantStoragesRepository } from "~/admin/TenantStorages/abstractions.js";
import type { TenantEntry } from "~/admin/types.js";
import { MAX_TENANTS_PER_COPIES_REQUEST } from "~/shared/constants.js";
import { TENANT_MODEL_ID } from "~/shared/constants.js";
import { Tenant } from "~/shared/Tenant.js";
import type { TenantValues } from "~/shared/Tenant.js";
import { StorageCopiesRepository } from "./abstractions.js";
import { StorageCopyListPresenter as PresenterAbstraction } from "./abstractions.js";

type Machinery =
    | "copies"
    | "storages"
    | "cacheProvider"
    | "timer"
    | "stopFollowing"
    | "refreshing"
    | "pace"
    | "generation"
    | "loadedIds";

class StorageCopyListPresenterImpl implements PresenterAbstraction.Interface {
    private timer: ReturnType<typeof setInterval> | null = null;
    private stopFollowing: IReactionDisposer | null = null;
    private refreshing = false;
    private pace = RefreshPace.start();
    private generation = 0;
    private loadedIds = new Set<string>();

    constructor(
        private copies: StorageCopiesRepository.Interface,
        private storages: TenantStoragesRepository.Interface,
        private cacheProvider: ContentEntriesCacheProvider.Interface
    ) {
        makeAutoObservable<this, Machinery>(this, {
            copies: false,
            storages: false,
            cacheProvider: false,
            timer: false,
            stopFollowing: false,
            refreshing: false,
            pace: false,
            generation: false,
            loadedIds: false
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
        const tenant = Tenant.from({ id: entry.entryId, values: entry.values });
        const copy = this.copies.getCopy(tenant.id);
        if (!copy || !tenant.isMovable() || copy.isUsed()) {
            return null;
        }

        const target = this.declared.labelOf(copy.target);
        const canCopyAgain = this.hasTargets(tenant);
        if (copy.isRunning()) {
            return {
                status: "copying",
                label: `Copying to ${target}`,
                detail: null,
                canSwitch: false,
                canCopyAgain: false
            };
        }
        if (copy.isWaitingForSwitch()) {
            return {
                status: "copied",
                label: `Copied to ${target}`,
                detail: "Waiting for the switch",
                canSwitch: true,
                canCopyAgain
            };
        }
        return {
            status: "failed",
            label: `Copy to ${target} failed`,
            detail: copy.getFailure(),
            canSwitch: false,
            canCopyAgain
        };
    }

    canBeMoved(entry: TenantEntry): boolean {
        return this.hasTargets(Tenant.from({ id: entry.entryId, values: entry.values }));
    }

    isBeingCopied(entry: TenantEntry): boolean {
        return this.copies.getCopy(entry.entryId)?.isRunning() ?? false;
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
     * Asks only for the tenants just listed and the ones being copied: the others don't change by
     * themselves.
     */
    private async refresh(): Promise<void> {
        if (this.refreshing || !this.pace.allowsAt(Date.now())) {
            return;
        }
        const ids = this.movableIds.filter(
            id => !this.loadedIds.has(id) || this.copies.getCopy(id)?.isRunning()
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
        for (let start = 0; start < ids.length; start += MAX_TENANTS_PER_COPIES_REQUEST) {
            const part = ids.slice(start, start + MAX_TENANTS_PER_COPIES_REQUEST);
            const result = await this.copies.load(part);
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

export const StorageCopyListPresenter = PresenterAbstraction.createImplementation({
    implementation: StorageCopyListPresenterImpl,
    dependencies: [StorageCopiesRepository, TenantStoragesRepository, ContentEntriesCacheProvider]
});
