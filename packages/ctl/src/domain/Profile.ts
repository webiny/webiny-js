import { z } from "zod";
import { ApiUrl } from "./ApiUrl.js";
import { ProfileName } from "./ProfileName.js";
import { LoginInstruction } from "./LoginInstruction.js";
import type { AuthorizationServerMetadata } from "./AuthorizationServerMetadata.js";
import type { CurrentSession } from "./CurrentSession.js";
import type { SessionIdentity } from "./CurrentSession.js";
import type { SessionTenant } from "./CurrentSession.js";

export type CredentialStoreKind = "keychain" | "file";

const storedSchema = z.object({
    name: z.string(),
    apiUrl: z.string(),
    tenant: z.object({ id: z.string(), name: z.string() }),
    issuer: z.string(),
    tokenEndpoint: z.string(),
    revocationEndpoint: z.string().nullable(),
    identity: z
        .object({ id: z.string(), displayName: z.string(), email: z.string().nullable() })
        .nullable(),
    grantExpiresAt: z.string().nullable(),
    credentialStore: z.enum(["keychain", "file"]),
    loggedInAt: z.string()
});

export type StoredProfile = z.infer<typeof storedSchema>;

interface CreateProfileParams {
    name: ProfileName;
    apiUrl: ApiUrl;
    metadata: AuthorizationServerMetadata;
    session: CurrentSession;
    credentialStore: CredentialStoreKind;
    now: number;
}

/**
 * One login to one deployment, in one tenant: what `--profile` selects. Profiles are keyed by API
 * URL and tenant, so logging in to the same pair again replaces the login instead of adding one.
 * The tokens themselves are in the credential store, never here.
 */
export class Profile {
    private constructor(private readonly data: StoredProfile) {}

    static create(params: CreateProfileParams): Profile {
        return new Profile({
            name: params.name.toString(),
            apiUrl: params.apiUrl.toString(),
            tenant: params.session.tenant,
            issuer: params.metadata.issuer,
            tokenEndpoint: params.metadata.tokenEndpoint,
            revocationEndpoint: params.metadata.revocationEndpoint,
            identity: params.session.identity,
            grantExpiresAt: params.session.grantExpiresAt,
            credentialStore: params.credentialStore,
            loggedInAt: new Date(params.now).toISOString()
        });
    }

    // `null` when the stored record isn't a profile, e.g. written by another version.
    static fromStored(json: unknown): Profile | null {
        const parsed = storedSchema.safeParse(json);
        if (!parsed.success) {
            return null;
        }
        const apiUrl = ApiUrl.parse(parsed.data.apiUrl);
        const name = ProfileName.parse(parsed.data.name);
        if (apiUrl.isFail() || name.isFail()) {
            return null;
        }
        return new Profile(parsed.data);
    }

    get name(): ProfileName {
        // Checked in `fromStored` and `create`.
        return ProfileName.parse(this.data.name).value;
    }

    get apiUrl(): ApiUrl {
        // Checked in `fromStored` and `create`.
        return ApiUrl.parse(this.data.apiUrl).value;
    }

    get tenant(): SessionTenant {
        return this.data.tenant;
    }

    get identity(): SessionIdentity | null {
        return this.data.identity;
    }

    get tokenEndpoint(): string {
        return this.data.tokenEndpoint;
    }

    get revocationEndpoint(): string | null {
        return this.data.revocationEndpoint;
    }

    get credentialStore(): CredentialStoreKind {
        return this.data.credentialStore;
    }

    get grantExpiresAt(): string | null {
        return this.data.grantExpiresAt;
    }

    // Whether this profile is the login to that deployment and tenant.
    isFor(apiUrl: ApiUrl, tenant: string): boolean {
        return this.apiUrl.equals(apiUrl) && this.data.tenant.id === tenant;
    }

    // Known locally, without asking the server: the grant's absolute lifetime has run out.
    grantHasExpired(now: number): boolean {
        if (this.data.grantExpiresAt === null) {
            return false;
        }
        return Date.parse(this.data.grantExpiresAt) <= now;
    }

    // The same profile with what the API just said about the login.
    withSession(session: CurrentSession): Profile {
        return new Profile({
            ...this.data,
            tenant: session.tenant,
            identity: session.identity,
            grantExpiresAt: session.grantExpiresAt
        });
    }

    loginInstruction(): LoginInstruction {
        return LoginInstruction.forProfile(this.name, this.apiUrl, this.data.tenant.id);
    }

    toStored(): StoredProfile {
        return { ...this.data };
    }

    // What `profiles list` and `status` print.
    toJSON() {
        return {
            name: this.data.name,
            apiUrl: this.data.apiUrl,
            tenant: this.data.tenant,
            identity: this.data.identity,
            grantExpiresAt: this.data.grantExpiresAt,
            credentialStore: this.data.credentialStore,
            loggedInAt: this.data.loggedInAt
        };
    }
}
