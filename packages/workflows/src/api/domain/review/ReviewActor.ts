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

    static aiFor(requester: Actor): Actor {
        return {
            type: "ai",
            id: requester.id,
            displayName: requester.displayName
        };
    }

    static automationFor(requester: Actor): Actor {
        return {
            type: "automation",
            id: requester.id,
            displayName: requester.displayName
        };
    }

    toRequesterIdentity(): AuthenticatedIdentity {
        return new AuthenticatedIdentity({
            id: this.actor.id,
            displayName: this.actor.displayName,
            type: this.actor.identityType ?? "admin",
            context: { canAccessTenant: true }
        });
    }

    nameIn(stepTitle: string): string {
        if (this.actor.type !== "user") {
            return stepTitle;
        }
        const name = this.actor.displayName.trim();
        return name === "" ? "A user" : name;
    }

    withoutSelf<T extends ReviewActorRecipient>(recipients: T[]): T[] {
        if (this.actor.type !== "user") {
            return [...recipients];
        }
        return recipients.filter(recipient => recipient.id !== this.actor.id);
    }
}
