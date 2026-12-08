import type { ConnectionDto } from "./types.js";

const DATE_FORMAT = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });

/**
 * A connection as the Connected apps pages describe it: which app, for whom, where, and since when.
 */
export class Connection {
    private constructor(private readonly dto: ConnectionDto) {}

    static fromDto(dto: ConnectionDto): Connection {
        return new Connection(dto);
    }

    get id(): string {
        return this.dto.id;
    }

    get clientName(): string {
        return this.dto.clientName;
    }

    /** The host the app sends the user back to after approval, or that it's a device login. */
    describeReturnsTo(): string {
        if (!this.dto.redirectHost) {
            return "Device login";
        }
        return this.dto.redirectHost;
    }

    /** The user it acts for: their name, and their email when it adds something. */
    describeUser(): string {
        const { displayName, email } = this.dto.user;
        if (!email || email === displayName) {
            return displayName;
        }
        return `${displayName} (${email})`;
    }

    /** The tenants it covers, by name. */
    describeTenants(): string {
        if (this.dto.tenants.length === 0) {
            return "No tenants";
        }
        return this.dto.tenants.map(tenant => tenant.name).join(", ");
    }

    /** The name of `tenantId` among its tenants, or the id when it isn't one of them. */
    tenantName(tenantId: string): string {
        const tenant = this.dto.tenants.find(candidate => candidate.id === tenantId);
        return tenant ? tenant.name : tenantId;
    }

    /** Whether it covers tenants other than `tenantId`, so revoking there leaves it working. */
    coversOtherThan(tenantId: string): boolean {
        return this.dto.tenants.some(tenant => tenant.id !== tenantId);
    }

    /** When it was approved. */
    describeApproved(): string {
        return DATE_FORMAT.format(new Date(this.dto.createdAt));
    }

    /** When it last got new tokens, or that it hasn't yet. */
    describeLastUsed(): string {
        if (!this.dto.lastUsedAt) {
            return "Not used yet";
        }
        return DATE_FORMAT.format(new Date(this.dto.lastUsedAt));
    }

    /** When the connection ends, at the latest. */
    describeExpiry(): string {
        return DATE_FORMAT.format(new Date(this.dto.expiresAt));
    }
}
