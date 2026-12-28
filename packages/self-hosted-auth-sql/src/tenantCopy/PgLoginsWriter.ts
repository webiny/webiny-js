import { TenantDataWriter } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { KnexClient } from "@webiny/api-core-sql";
import type { StorageCredential } from "@webiny/self-hosted-auth";
import { SELF_HOSTED_LOGINS } from "@webiny/self-hosted-auth/api/domain/selfHostedLoginsKind.js";
import { TenantLogins } from "./abstractions.js";
import { CredentialsTable } from "~/credentials/CredentialsTable.js";
import { toRow } from "~/credentials/CredentialsTable.js";

class PgLoginsWriterImpl implements TenantDataWriter.Interface<StorageCredential> {
    public readonly kind = SELF_HOSTED_LOGINS;

    public constructor(
        private readonly knex: KnexClient.Interface,
        private readonly credentials: CredentialsTable.Interface,
        private readonly logins: TenantLogins.Interface
    ) {}

    public async clear(): Promise<TenantDataWriter.ClearResult> {
        await this.logins.ensureTables();
        await this.logins.queryOwn().delete();
        return { hasMore: false };
    }

    /*
     * Only the logins whose user is here. The others' users were created in the source after the users
     * were copied: the counts then differ, and a new copy brings both. Without its user, a login would
     * never be cleared, and it would keep every later copy out.
     */
    public async write(records: TenantDataWriter.Record<StorageCredential>[]): Promise<void> {
        await this.logins.ensureTables();
        const rows = records.map(record => toRow(record.data));
        const userIds = rows.map(row => row.user_id);
        const leftoverIds = await this.findLeftoverIds(rows);
        await this.knex.client.transaction(async trx => {
            const ownIds = new Set(await this.logins.pickOwnIds(userIds, trx));
            const ownRows = rows.filter(row => ownIds.has(row.user_id));
            if (ownRows.length === 0) {
                return;
            }
            await this.credentials
                .query(trx)
                .whereIn("user_id", [...ownIds])
                .delete();
            await this.credentials.query(trx).whereIn("user_id", leftoverIds).delete();
            // It fails when another tenant has one of the emails: a login of theirs is never replaced.
            await this.credentials.query(trx).insert(ownRows);
        });
    }

    /* The users whose logins with these emails a tenant left here when it moved away. */
    private async findLeftoverIds(rows: CredentialsTable.Row[]): Promise<string[]> {
        const emails = rows.map(row => row.email);
        const userIds = rows.map(row => row.user_id);
        const taken: CredentialsTable.Row[] = await this.credentials
            .query()
            .whereIn("email", emails)
            .whereNotIn("user_id", userIds);
        return this.logins.pickLeftoverIds(taken);
    }

    public async count(): Promise<TenantDataWriter.CountResult> {
        await this.logins.ensureTables();
        const [{ count }] = await this.logins.queryOwn().count({ count: "*" });
        return { counts: { [this.kind.id]: Number(count) }, next: null };
    }
}

export const PgLoginsWriter = TenantDataWriter.createImplementation({
    implementation: PgLoginsWriterImpl,
    dependencies: [KnexClient, CredentialsTable, TenantLogins]
});
