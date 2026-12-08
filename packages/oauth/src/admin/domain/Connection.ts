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

    /** Where the app sends the user after approval, or that it's a device login. */
    describeReturnsTo(): string {
        if (!this.dto.redirectHost) {
            return "Device login";
        }
        return `Returns to ${this.dto.redirectHost}`;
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

    describeApproved(): string {
        return `Approved ${DATE_FORMAT.format(new Date(this.dto.createdAt))}`;
    }

    describeLastUsed(): string {
        if (!this.dto.lastUsedAt) {
            return "Not used yet";
        }
        return `Last used ${DATE_FORMAT.format(new Date(this.dto.lastUsedAt))}`;
    }

    describeExpiry(): string {
        return `Ends ${DATE_FORMAT.format(new Date(this.dto.expiresAt))}`;
    }
}
