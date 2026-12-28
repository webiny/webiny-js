import { TenantDataConflict } from "@webiny/api-core/domain/tenancy/TenantDataConflict.js";
import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { TenantDataConflictFinder } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { CoreTables } from "@webiny/api-core-sql";
import type { StorageCredential } from "@webiny/self-hosted-auth";
import { SELF_HOSTED_LOGINS } from "@webiny/self-hosted-auth/api/domain/selfHostedLoginsKind.js";
import { TenantLogins } from "./abstractions.js";
import { CredentialsTable } from "~/credentials/CredentialsTable.js";

/* An email and a user have one login in the whole database, whatever tenant they're in. */
class PgLoginConflictFinderImpl implements TenantDataConflictFinder.Interface<StorageCredential> {
    public readonly kind = SELF_HOSTED_LOGINS;

    public constructor(
        private readonly credentials: CredentialsTable.Interface,
        private readonly logins: TenantLogins.Interface,
        private readonly coreTables: CoreTables.Interface,
        private readonly scopeTenant: ScopeTenant.Interface
    ) {}

    public async find(
        records: TenantDataConflictFinder.Record<StorageCredential>[]
    ): Promise<TenantDataConflict[]> {
        await this.logins.ensureTables();
        const userIds = records.map(({ data }) => data.userId);
        const emails = records.map(({ data }) => data.email);

        const stored: CredentialsTable.Row[] = await this.credentials
            .query()
            .whereIn("email", emails)
            .orWhereIn("user_id", userIds);
        // An earlier copy's logins are replaced, so they don't count.
        const storedIds = stored.map(row => row.user_id);
        const replaced = new Set(await this.logins.pickOwnIds(storedIds));
        const others = stored.filter(row => !replaced.has(row.user_id));
        // Neither do the ones that a tenant left here when it moved away.
        const leftoverIds = new Set(await this.logins.pickLeftoverIds(others));
        const taken = others.filter(row => !leftoverIds.has(row.user_id));
        const takenEmails = new Set(taken.map(row => row.email));
        const otherUserIds: string[] = await this.coreTables.users
            .query()
            .whereIn("id", userIds)
            .whereNot("tenant", this.scopeTenant.getId())
            .pluck("id");
        const takenIds = new Set([...taken.map(row => row.user_id), ...otherUserIds]);

        const conflicts: TenantDataConflict[] = [];
        for (const { email, userId } of records.map(record => record.data)) {
            if (takenEmails.has(email)) {
                conflicts.push(
                    TenantDataConflict.taken(this.kind, { name: "email" }, email, userId)
                );
            } else if (takenIds.has(userId)) {
                conflicts.push(
                    TenantDataConflict.taken(this.kind, { name: "user" }, userId, userId)
                );
            }
        }
        return conflicts;
    }
}

export const PgLoginConflictFinder = TenantDataConflictFinder.createImplementation({
    implementation: PgLoginConflictFinderImpl,
    dependencies: [CredentialsTable, TenantLogins, CoreTables, ScopeTenant]
});
