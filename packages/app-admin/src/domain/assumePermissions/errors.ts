import { BaseError } from "@webiny/feature/admin";

/** The admin: logging in as the role or team returned no permissions on the current tenant. */
export class AssumedPermissionsGrantNothingError extends BaseError<{
    target: { type: "role" | "team"; id: string; name: string };
}> {
    override readonly code = "Security/AssumePermissions/GrantsNothing" as const;

    public constructor(target: { type: "role" | "team"; id: string; name: string }) {
        super({
            message: `"${target.name}" grants no permissions on this tenant.`,
            data: { target }
        });
    }
}
