import type { DataSyncRecord } from "~/shared/DataSyncRecord.js";

/*
 * What one open page tells its user about the tenant's data sync, going by every answer of the API since
 * the page was loaded. That a sync has finished only matters to a page that was loaded before that: a
 * later one shows the latest content already.
 */
export class FollowedDataSync {
    private constructor(
        private readonly shown: DataSyncRecord | null,
        /* The sync that had finished before the page was loaded. */
        private readonly finishedBeforeId: string | null
    ) {}

    /*
     * `sync` has to be read before the page can open any content. When that failed, it's
     * `undefined`: then a finished one is shown, because the page may have been loaded before that.
     */
    static atPageLoad(sync: DataSyncRecord | null | undefined): FollowedDataSync {
        if (sync?.status === "finished") {
            return new FollowedDataSync(null, sync.id);
        }
        return new FollowedDataSync(sync ?? null, null);
    }

    after(answer: DataSyncRecord | null): FollowedDataSync {
        if (answer) {
            return answer.id === this.finishedBeforeId ? this : this.show(answer);
        }
        /*
         * No sync any more, because another move has started. That's only possible once this sync has
         * finished, and whoever still has to reload for it has to do so now too.
         */
        return this.shown ? this.show({ id: this.shown.id, status: "finished" }) : this;
    }

    getShown(): DataSyncRecord | null {
        return this.shown;
    }

    private show(record: DataSyncRecord): FollowedDataSync {
        return new FollowedDataSync(record, this.finishedBeforeId);
    }
}
