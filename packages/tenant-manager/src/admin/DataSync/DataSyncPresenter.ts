import { makeAutoObservable } from "mobx";
import { CurrentTenantRepository } from "~/admin/CurrentTenant/abstractions.js";
import { LiveUpdates } from "~/admin/LiveUpdates/abstractions.js";
import { RefreshDemand } from "~/admin/domain/RefreshDemand.js";
import { RepeatedRefresh } from "~/admin/shared/RepeatedRefresh.js";
import type { RefreshOutcome } from "~/admin/shared/RepeatedRefresh.js";
import type { DataSyncStatus } from "~/shared/DataSyncRecord.js";
import { DATA_SYNC_CHANGED_ACTION } from "~/shared/liveUpdateActions.js";
import { DataSyncPresenter as PresenterAbstraction } from "./abstractions.js";
import { DataSyncRepository } from "./abstractions.js";

const ASK_EVERY_MS = 30_000;
/* While the API tells the page about changes. */
const REST_MS = 5 * 60_000;

type StatusBanner = Omit<PresenterAbstraction.Banner, "id">;

const BANNERS: Record<DataSyncStatus, StatusBanner> = {
    running: {
        variant: "warning",
        message:
            "Data sync in progress. You can add new content, but please wait before changing existing content.",
        dismissible: false,
        canReload: false
    },
    failed: {
        variant: "error",
        message:
            "Data sync stopped. Some recent changes are missing here. Please contact your administrator.",
        dismissible: false,
        canReload: false
    },
    // As severe as a running one: somebody who misses it can save old content over the new one.
    finished: {
        variant: "warning",
        message: "Data sync finished. Reload to see the latest content.",
        dismissible: true,
        canReload: true
    }
};

class DataSyncPresenterImpl implements PresenterAbstraction.Interface {
    private updates: RepeatedRefresh;

    constructor(
        private repository: DataSyncRepository.Interface,
        private currentTenant: CurrentTenantRepository.Interface,
        liveUpdates: LiveUpdates.Interface
    ) {
        this.updates = new RepeatedRefresh({
            refresh: () => this.refresh(),
            everyMs: ASK_EVERY_MS,
            restMs: REST_MS,
            liveUpdates,
            messages: { [DATA_SYNC_CHANGED_ACTION]: RefreshDemand.ofEverything().asNews() }
        });
        makeAutoObservable<this, "updates" | "repository" | "currentTenant">(this, {
            updates: false,
            repository: false,
            currentTenant: false
        });
    }

    get vm(): PresenterAbstraction.ViewModel {
        const sync = this.repository.getShown();
        if (!sync) {
            return { banner: null };
        }
        // An id of its own for each status: closing one must not hide a later one.
        const id = `data-sync-${sync.id}-${sync.status}`;
        return { banner: { id, ...BANNERS[sync.status] } };
    }

    init(): void {
        if (!this.currentTenant.isDataSyncPossible()) {
            return;
        }
        // Usually the page has just read it, along with the tenant.
        const isKnown = this.currentTenant.getDataSyncAtPageLoad() !== undefined;
        this.updates.start(isKnown ? "later" : "now");
    }

    dispose(): void {
        this.updates.stop();
    }

    reload = (): void => {
        window.location.reload();
    };

    private refresh(): Promise<RefreshOutcome> | null {
        return navigator.onLine ? this.load() : null;
    }

    private async load(): Promise<RefreshOutcome> {
        const result = await this.repository.load();
        if (result.isOk()) {
            return "done";
        }
        return result.error.is("Security/Identity/NotAuthorized") ? "refused" : "failed";
    }
}

export const DataSyncPresenter = PresenterAbstraction.createImplementation({
    implementation: DataSyncPresenterImpl,
    dependencies: [DataSyncRepository, CurrentTenantRepository, LiveUpdates]
});
