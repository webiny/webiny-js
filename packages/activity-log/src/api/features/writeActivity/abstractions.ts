import { createAbstraction } from "@webiny/feature/api";
import type { ActivityRecord } from "~/api/domain/ActivityRecord.js";
import type { Changeset } from "~/api/domain/Changeset.js";
import type { EntryTarget } from "~/api/domain/EntryTarget.js";
import type { ActivityAction } from "~/api/domain/types.js";
import type { ActivityActor } from "~/api/domain/ActivityActor.js";
import type { ActivitySubject } from "~/api/domain/types.js";

export interface IWriteActivityParams {
    target: EntryTarget;
    action: ActivityAction;
    /**
     * Who acted, when a server-built domain fact names them, such as a review event's actor: an AI
     * or automation step acts inside a background task, where the request's identity is not the
     * actor. Never anything a client can set. The request's identity otherwise.
     */
    actor?: ActivityActor;
    /** Supplied when several records describe one operation; generated otherwise. */
    correlationId?: string;
    /** Omitted for an action that changes no field values. */
    changeset?: Changeset;
    /** The part of the target the action was about, such as a review step. */
    subject?: ActivitySubject;
    /** Whether the actor attached a note. The note itself is never passed in. */
    hasNote?: boolean;
}

/**
 * Writes one record, attributed to the acting identity and labelled with where the write came from.
 *
 * Never throws and never rejects. Event handlers run inline and awaited inside the CMS write, so a
 * rejection here would fail a save that is already stored. Returns the stored record, or `null`
 * when the write failed; the failure is logged.
 */
export interface IActivityWriter {
    write(params: IWriteActivityParams): Promise<ActivityRecord | null>;
}

export const ActivityWriter = createAbstraction<IActivityWriter>("ActivityLog/ActivityWriter");

export namespace ActivityWriter {
    export type Interface = IActivityWriter;
    export type Params = IWriteActivityParams;
}

/**
 * Where a write came from: `task:<definition id>` inside a background task, the identity's type
 * (`admin`, `api-key`) for a signed-in caller, `system` for neither.
 */
export interface IActivitySourceResolver {
    resolve(): string;
}

export const ActivitySourceResolver = createAbstraction<IActivitySourceResolver>(
    "ActivityLog/ActivitySourceResolver"
);

export namespace ActivitySourceResolver {
    export type Interface = IActivitySourceResolver;
}
