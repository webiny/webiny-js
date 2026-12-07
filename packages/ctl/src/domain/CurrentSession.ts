import { z } from "zod";

const schema = z.object({
    identity: z.object({
        id: z.string(),
        displayName: z.string(),
        email: z.string().nullable().optional()
    }),
    tenant: z.object({
        id: z.string(),
        name: z.string()
    }),
    client: z.object({ id: z.string(), name: z.string() }).nullable().optional(),
    grant: z
        .object({
            id: z.string(),
            createdAt: z.string(),
            expiresAt: z.string()
        })
        .nullable()
        .optional()
});

export interface SessionIdentity {
    id: string;
    displayName: string;
    email: string | null;
}

export interface SessionTenant {
    id: string;
    name: string;
}

/** Who a token acts as, in which tenant, and until when: what the API says about the login. */
export class CurrentSession {
    private constructor(private readonly data: z.infer<typeof schema>) {}

    // `null` when the API's answer isn't a session.
    static parse(body: unknown): CurrentSession | null {
        const parsed = schema.safeParse(body);
        if (!parsed.success) {
            return null;
        }
        return new CurrentSession(parsed.data);
    }

    get identity(): SessionIdentity {
        return {
            id: this.data.identity.id,
            displayName: this.data.identity.displayName,
            email: this.data.identity.email ?? null
        };
    }

    get tenant(): SessionTenant {
        return { id: this.data.tenant.id, name: this.data.tenant.name };
    }

    // When the grant ends and the person has to log in through Admin again.
    get grantExpiresAt(): string | null {
        return this.data.grant?.expiresAt ?? null;
    }

    toJSON() {
        return {
            identity: this.identity,
            tenant: this.tenant,
            client: this.data.client ?? null,
            grant: this.data.grant ?? null
        };
    }
}
