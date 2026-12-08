import { Expiry } from "./Expiry.js";
import type {
    DeviceAuthorizationDto,
    DeviceAuthorizationStatus,
    StoredDeviceAuthorizationDto
} from "./types.js";

export interface CreateDeviceAuthorizationParams {
    // The hash of the device code the device polls with; the login is stored under it.
    deviceCodeHash: string;
    // Normalized: upper case, no separator.
    userCode: string;
    clientId: string;
    scope: string;
    // The resource the token will be for (RFC 8707), or `null` for the API itself.
    resource: string | null;
    // Seconds the device waits between polls.
    interval: number;
    now: number;
    // Seconds.
    lifetime: number;
}

/** A device login (RFC 8628): a device waiting for the user to approve or deny it in Admin. */
export class DeviceAuthorization {
    private constructor(private readonly dto: DeviceAuthorizationDto) {}

    /** A new login, pending until the user decides or its lifetime runs out. */
    static create(params: CreateDeviceAuthorizationParams): DeviceAuthorization {
        return new DeviceAuthorization({
            deviceCodeHash: params.deviceCodeHash,
            userCode: params.userCode,
            clientId: params.clientId,
            scope: params.scope,
            resource: params.resource,
            status: "pending",
            grantId: null,
            interval: params.interval,
            lastPolledAt: null,
            createdAt: params.now,
            expiresAt: params.now + params.lifetime * 1000
        });
    }

    /**
     * A login as storage holds it. One stored before resources is for the API itself (`resource`
     * `null`), and a missing value is `null`.
     */
    static fromStored(stored: StoredDeviceAuthorizationDto): DeviceAuthorization {
        return new DeviceAuthorization({
            ...stored,
            resource: stored.resource ?? null,
            grantId: stored.grantId ?? null,
            lastPolledAt: stored.lastPolledAt ?? null
        });
    }

    get deviceCodeHash(): string {
        return this.dto.deviceCodeHash;
    }

    /** Normalized: upper case, no separator. */
    get userCode(): string {
        return this.dto.userCode;
    }

    get clientId(): string {
        return this.dto.clientId;
    }

    get scope(): string {
        return this.dto.scope;
    }

    /** The resource the token will be for, its audience; `null` for the API itself. */
    get resource(): string | null {
        return this.dto.resource;
    }

    get status(): DeviceAuthorizationStatus {
        return this.dto.status;
    }

    /** The grant the user gave; set once approved. */
    get grantId(): string | null {
        return this.dto.grantId;
    }

    /** Seconds the device waits between polls. */
    get interval(): number {
        return this.dto.interval;
    }

    get lastPolledAt(): number | null {
        return this.dto.lastPolledAt;
    }

    get createdAt(): number {
        return this.dto.createdAt;
    }

    get expiresAt(): number {
        return this.dto.expiresAt;
    }

    /** Whether it no longer counts at `now` (ms). Storage may not have deleted it yet. */
    hasExpired(now: number): boolean {
        return Expiry.at(this.dto.expiresAt).hasPassed(now);
    }

    toDto(): DeviceAuthorizationDto {
        return { ...this.dto };
    }
}
