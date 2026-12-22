import { createAbstraction } from "@webiny/feature/api";
import type { EntryTarget } from "~/api/domain/EntryTarget.js";

/**
 * Schedules the removal of permanently deleted entries' records, in the background.
 *
 * Never throws and never rejects: it runs inside the delete, and a failure to schedule cleanup must
 * not turn a finished deletion into an error. A dropped schedule leaves orphaned records, which is
 * logged.
 */
export interface IActivityPurgeScheduler {
    schedule(targets: EntryTarget[]): Promise<void>;
}

export const ActivityPurgeScheduler = createAbstraction<IActivityPurgeScheduler>(
    "ActivityLog/ActivityPurgeScheduler"
);

export namespace ActivityPurgeScheduler {
    export type Interface = IActivityPurgeScheduler;
}
