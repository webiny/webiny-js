import { z } from "zod";
import { Result } from "@webiny/feature/api";
import { OAuthServerError } from "./errors.js";
import { DEFAULT_DEVICE_POLL_INTERVAL } from "./constants.js";
import { DEVICE_SLOW_DOWN_SECONDS } from "./constants.js";

// RFC 8628 §3.2.
const schema = z.object({
    device_code: z.string().min(1),
    user_code: z.string().min(1),
    verification_uri: z.string().url(),
    verification_uri_complete: z.string().url().optional(),
    expires_in: z.number().positive(),
    interval: z.number().nonnegative().optional()
});

interface DeviceAuthorizationData {
    deviceCode: string;
    userCode: string;
    verificationUri: string;
    verificationUriComplete: string | null;
    // Epoch milliseconds.
    expiresAt: number;
    // Seconds between polls.
    interval: number;
}

/** A device login in progress: the code the person enters on Admin's Device page, and the polling. */
export class DeviceAuthorization {
    private constructor(private readonly data: DeviceAuthorizationData) {}

    static fromResponse(body: unknown, now: number): Result<DeviceAuthorization, OAuthServerError> {
        const parsed = schema.safeParse(body);
        if (!parsed.success) {
            return Result.fail(
                OAuthServerError.invalidResponse(
                    "The device authorization endpoint answered without a device code and a user code."
                )
            );
        }
        return Result.ok(
            new DeviceAuthorization({
                deviceCode: parsed.data.device_code,
                userCode: parsed.data.user_code,
                verificationUri: parsed.data.verification_uri,
                verificationUriComplete: parsed.data.verification_uri_complete ?? null,
                expiresAt: now + parsed.data.expires_in * 1000,
                // An interval of 0 would poll the token endpoint in a tight loop until the code
                // expires, so anything below 1 second gets the default.
                interval:
                    parsed.data.interval && parsed.data.interval >= 1
                        ? parsed.data.interval
                        : DEFAULT_DEVICE_POLL_INTERVAL
            })
        );
    }

    get deviceCode(): string {
        return this.data.deviceCode;
    }

    get userCode(): string {
        return this.data.userCode;
    }

    get verificationUri(): string {
        return this.data.verificationUri;
    }

    // The page to open: the code is already filled in when the server sent a complete URI.
    get pageToOpen(): string {
        return this.data.verificationUriComplete ?? this.data.verificationUri;
    }

    get intervalMs(): number {
        return this.data.interval * 1000;
    }

    get expiresAt(): Date {
        return new Date(this.data.expiresAt);
    }

    hasExpired(now: number): boolean {
        return this.data.expiresAt <= now;
    }

    // RFC 8628 §3.5: after `slow_down`, wait 5 seconds longer between polls from then on.
    slowedDown(): DeviceAuthorization {
        return new DeviceAuthorization({
            ...this.data,
            interval: this.data.interval + DEVICE_SLOW_DOWN_SECONDS
        });
    }
}
