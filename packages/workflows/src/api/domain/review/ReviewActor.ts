import { AuthenticatedIdentity } from "@webiny/api-core/features/security/IdentityContext/index.js";
import type { Actor } from "./types.js";

export interface ReviewActorRecipient {
    id: string;
}

export class ReviewActor {
    private constructor(private readonly actor: Actor) {}

    static from(actor: Actor): ReviewActor {
        return new ReviewActor(actor);
    }

    // The actor of an AI step: the requester's id and name with the `ai` type, so the step's
    // owner, its approve and reject facts and its `fail` facts say who the AI acts for.
    // `identityType` is omitted: an AI step is not an identity.
    static aiFor(requester: Actor): Actor {
        return {
            type: "ai",
            id: requester.id,
            displayName: requester.displayName
        };
    }

    // The actor of an automation step: the requester's id and name with the `automation` type.
    // `identityType` is omitted: an automation is not an identity.
    static automationFor(requester: Actor): Actor {
        return {
            type: "automation",
            id: requester.id,
            displayName: requester.displayName
        };
    }

    // The identity an automation step runs as: the review's requester, with the requester's
    // identity type (`admin` when it has none) and tenant access. The trigger and the run handler
    // both use it, so the task's `createdBy` and the handler's identity match.
    toRequesterIdentity(): AuthenticatedIdentity {
        return new AuthenticatedIdentity({
            id: this.actor.id,
            displayName: this.actor.displayName,
            type: this.actor.identityType ?? "admin",
            context: { canAccessTenant: true }
        });
    }

    // How a message names an actor: a person by their display name (a blank name reads "A user"),
    // an AI step or an automation by the step title, never by the model's or the automation's own
    // name.
    nameIn(stepTitle: string): string {
        if (this.actor.type !== "user") {
            return stepTitle;
        }
        const name = this.actor.displayName.trim();
        return name === "" ? "A user" : name;
    }

    // Nobody is told about their own action, but only a person's. An AI or an automation actor
    // carries the requester's id, so it never drops the requester: the requester still hears that
    // the AI rejected the review. Returns a new array.
    withoutSelf<T extends ReviewActorRecipient>(recipients: T[]): T[] {
        if (this.actor.type !== "user") {
            return [...recipients];
        }
        return recipients.filter(recipient => recipient.id !== this.actor.id);
    }
}
