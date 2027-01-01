import type { LiveUpdates } from "~/admin/LiveUpdates/abstractions.js";
import { RefreshDemand } from "~/admin/domain/RefreshDemand.js";
import { RepeatedRefresh } from "~/admin/shared/RepeatedRefresh.js";
import type { RefreshOutcome } from "~/admin/shared/RepeatedRefresh.js";
import type { RefreshRequest } from "~/admin/shared/RepeatedRefresh.js";
import { TENANT_MOVE_CHANGED_ACTION } from "~/shared/liveUpdateActions.js";
import { TENANT_MOVE_PROGRESSED_ACTION } from "~/shared/liveUpdateActions.js";
import { TENANT_MOVE_STARTED_ACTION } from "~/shared/liveUpdateActions.js";

type Refresh = (request: RefreshRequest) => Promise<RefreshOutcome> | null;

/* Keeps what root sees of moves up to date: the same for the tenants list and the panel. */
export class MoveUpdates extends RepeatedRefresh {
    constructor(liveUpdates: LiveUpdates.Interface, refresh: Refresh) {
        super({
            refresh,
            everyMs: 3000,
            // While the API tells the page about changes.
            restMs: 30_000,
            liveUpdates,
            messages: {
                // Nobody asks about a tenant that isn't being moved.
                [TENANT_MOVE_STARTED_ACTION]: RefreshDemand.ofEverything().asNews(),
                [TENANT_MOVE_CHANGED_ACTION]: RefreshDemand.ofChanges().asNews(),
                [TENANT_MOVE_PROGRESSED_ACTION]: RefreshDemand.ofChanges().asProgress()
            }
        });
    }
}
