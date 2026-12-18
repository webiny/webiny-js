import type { Grant } from "./Grant.js";

/** How an actor is kept on the identity's `context.oauth`. */
export interface OAuthActorData {
    clientId: string;
    clientName: string;
    grantId: string;
}

interface IdentityWithContext {
    context?: Record<string, any>;
}

/**
 * Who is acting when a request carries a Webiny access token: a client, on behalf of the identity.
 * Kept on the identity's `context.oauth`, next to the identity itself, so audit records and the
 * OAuth mutations can tell a client's request from the user's own.
 */
export class OAuthActor {
    private constructor(private readonly data: OAuthActorData) {}

    /** The client a grant lets in, acting for the grant's identity. */
    static forGrant(grant: Grant): OAuthActor {
        return new OAuthActor({
            clientId: grant.clientId,
            clientName: grant.clientName,
            grantId: grant.id
        });
    }

    /** The client acting for this identity, or `null` when the user is acting themselves. */
    static fromIdentity(identity: IdentityWithContext): OAuthActor | null {
        const actor = identity.context?.oauth;
        if (!actor || typeof actor.grantId !== "string") {
            return null;
        }
        return new OAuthActor({
            clientId: actor.clientId,
            clientName: actor.clientName,
            grantId: actor.grantId
        });
    }

    get clientId(): string {
        return this.data.clientId;
    }

    get clientName(): string {
        return this.data.clientName;
    }

    get grantId(): string {
        return this.data.grantId;
    }

    /** What goes on the identity's `context.oauth`. */
    toData(): OAuthActorData {
        return { ...this.data };
    }
}
