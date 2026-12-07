import { createHash } from "node:crypto";
import { Result } from "@webiny/feature/api";
import { ProfileNameInvalidError } from "./errors.js";
import type { ApiUrl } from "./ApiUrl.js";

/**
 * A profile's name: what `--profile` selects. It's also the keychain account and part of a lock
 * file's name, so it's kept to characters that are safe in both.
 */
export class ProfileName {
    private static readonly MAX_LENGTH = 128;
    private static readonly HASH_LENGTH = 12;
    private static readonly PATTERN = new RegExp(`^[A-Za-z0-9._@-]{1,${ProfileName.MAX_LENGTH}}$`);

    private constructor(private readonly name: string) {}

    static parse(input: string): Result<ProfileName, ProfileNameInvalidError> {
        if (!ProfileName.PATTERN.test(input)) {
            return Result.fail(new ProfileNameInvalidError(input));
        }
        return Result.ok(new ProfileName(input));
    }

    /**
     * The name a login gets when none is given: the API's host and path, plus the tenant when it
     * isn't root. `api.example.com`, `example.com-api@acme`.
     */
    static derive(apiUrl: ApiUrl, tenant: string): ProfileName {
        const base = apiUrl
            .hostAndPath()
            .replace(/[^A-Za-z0-9._-]+/g, "-")
            .replace(/^-+|-+$/g, "");
        const safeTenant = tenant.replace(/[^A-Za-z0-9._-]+/g, "-");
        const candidate = tenant === "root" ? base : `${base}@${safeTenant}`;
        if (ProfileName.PATTERN.test(candidate)) {
            return new ProfileName(candidate);
        }
        /*
         * Too long (or nothing left after the cleanup): keep what fits and end it with a hash of
         * the URL and tenant, so the name stays valid, stable and unique to this login target.
         */
        const hash = createHash("sha256")
            .update(`${apiUrl.hostAndPath()}@${tenant}`)
            .digest("hex")
            .slice(0, ProfileName.HASH_LENGTH);
        const prefix = candidate
            .slice(0, ProfileName.MAX_LENGTH - ProfileName.HASH_LENGTH - 1)
            .replace(/-+$/, "");
        return new ProfileName(`${prefix || "profile"}-${hash}`);
    }

    equals(other: ProfileName): boolean {
        return this.name === other.name;
    }

    toString(): string {
        return this.name;
    }
}
