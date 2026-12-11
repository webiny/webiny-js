import type { Identity } from "@webiny/api-core/features/security/IdentityContext/index.js";
import type { Actor } from "@webiny/api-workflows/domain/review/types.js";
import type { ActivityActorDto } from "./types.js";

/** The stored columns an actor is read back from. A record written without a name stores none. */
export interface StoredActivityActor {
    id: string;
    type: string;
    displayName: string | null | undefined;
}

/**
 * Who performed an activity: an identity acting through a request, or an actor a review fact names.
 *
 * Every way of arriving at one goes through a factory here, so the rules live once: a missing name
 * is an empty string, never null, and a review actor's type is its identity type when it has one.
 */
export class ActivityActor {
    private constructor(
        readonly id: string,
        readonly type: string,
        readonly displayName: string
    ) {}

    /**
     * The identity making the request. Its type (`admin`, `api-key`, `anonymous`) is the actor
     * type, so an entry save records who made it, never anything carried on the entry.
     */
    static fromIdentity(identity: Identity): ActivityActor {
        return new ActivityActor(identity.id, identity.type, identity.displayName ?? "");
    }

    /**
     * A user acting through the admin has the identity type the entry records carry (`admin`,
     * `api-key`). An AI or automation step is not an identity, so its actor type says which it is.
     */
    static fromReviewActor(actor: Actor): ActivityActor {
        return new ActivityActor(
            actor.id,
            actor.identityType ?? actor.type,
            actor.displayName ?? ""
        );
    }

    static fromStored(stored: StoredActivityActor): ActivityActor {
        return new ActivityActor(stored.id, stored.type, stored.displayName ?? "");
    }

    /**
     * The actor a reader without `activityLog.actor` sees: no identity at all, not even a stable
     * pseudonym. A pseudonym could be matched to a person by anyone who knows who did one of the
     * things on the timeline.
     */
    static redacted(): ActivityActor {
        return new ActivityActor("", "", "");
    }

    toDto(): ActivityActorDto {
        return { id: this.id, type: this.type, displayName: this.displayName };
    }
}
