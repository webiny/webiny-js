import type { Knex } from "knex";
import { RefusedRecord } from "@webiny/api-core/domain/tenancy/RefusedRecord.js";
import type { TenantDataRecord } from "@webiny/api-core/domain/tenancy/TenantDataRecord.js";
import { TenantDataWriter } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { CopiedRecords } from "@webiny/api-core-sql";
import { KnexClient } from "@webiny/api-core-sql";
import { PgTenantDataWriter } from "@webiny/api-core-sql/tenantCopy/PgTenantDataWriter.js";
import type { ReadContentsOptions } from "@webiny/api-core-sql/tenantCopy/PgTenantDataWriter.js";
import type { StoreMode } from "@webiny/api-core-sql/tenantCopy/PgTenantDataWriter.js";
import type { StorageCredential } from "@webiny/self-hosted-auth";
import { SELF_HOSTED_LOGINS } from "@webiny/self-hosted-auth/api/domain/selfHostedLoginsKind.js";
import { TenantLogins } from "./abstractions.js";
import { CredentialsTable } from "~/credentials/CredentialsTable.js";
import { toCredential } from "~/credentials/CredentialsTable.js";
import { toRow } from "~/credentials/CredentialsTable.js";

/* The users whose logins a tenant left here when it moved away, and that these logins replace. */
type LeftoverIds = Set<string>;

class PgLoginsWriterImpl
    extends PgTenantDataWriter<StorageCredential, LeftoverIds>
    implements TenantDataWriter.Interface<StorageCredential>
{
    public override readonly kind = SELF_HOSTED_LOGINS;

    public constructor(
        knex: KnexClient.Interface,
        copied: CopiedRecords.Interface,
        private readonly credentials: CredentialsTable.Interface,
        private readonly logins: TenantLogins.Interface
    ) {
        super(knex, copied);
    }

    protected override ensureTables(): Promise<void> {
        return this.logins.ensureTables();
    }

    protected override async clearPart(): Promise<boolean> {
        await this.logins.queryOwn().delete();
        return false;
    }

    protected override async count(): Promise<number> {
        const [{ count }] = await this.logins.queryOwn().count({ count: "*" });
        return Number(count);
    }

    protected override async prepare(credentials: StorageCredential[]): Promise<LeftoverIds> {
        const taken: CredentialsTable.Row[] = await this.credentials
            .query()
            .whereIn(
                "email",
                credentials.map(({ email }) => email)
            )
            .whereNotIn(
                "user_id",
                credentials.map(({ userId }) => userId)
            );
        return new Set(await this.logins.pickLeftoverIds(taken));
    }

    protected override toContent(credential: StorageCredential): unknown {
        return toCredential(toRow(credential));
    }

    /* Never the login of a user that another tenant has too. */
    protected override async readContents(
        keys: string[],
        { db, lock }: ReadContentsOptions
    ): Promise<Map<string, unknown>> {
        const query = this.credentials.query(db).whereIn("user_id", keys).orderBy("user_id");
        if (lock) {
            query.forUpdate();
        }
        const rows: CredentialsTable.Row[] = await query;
        const sharedIds = new Set(await this.logins.pickSharedIds(keys, db));
        return new Map(
            rows
                .filter(row => !sharedIds.has(row.user_id))
                .map(row => [row.user_id, toCredential(row)])
        );
    }

    /*
     * Only the logins whose user is here. The others' users were created on the old storage after the
     * users were read, and come with them later. Without its user, nobody would know whose login it is.
     */
    protected override async pickStorable(
        trx: Knex.Transaction,
        records: TenantDataRecord<StorageCredential>[]
    ): Promise<Set<string>> {
        const userIds = records.map(record => record.key);
        return new Set(await this.logins.pickOwnIds(userIds, trx));
    }

    protected override async store(
        trx: Knex.Transaction,
        credentials: StorageCredential[],
        leftoverIds: LeftoverIds,
        mode: StoreMode
    ): Promise<void> {
        if (credentials.length === 0) {
            return;
        }
        const rows = credentials.map(toRow);
        const userIds = rows.map(row => row.user_id);
        await this.credentials
            .query(trx)
            .whereIn("user_id", [...leftoverIds])
            .delete();
        // Two users may have swapped their emails, and Postgres checks every row by itself.
        await this.credentials
            .query(trx)
            .whereIn("user_id", userIds)
            .update({ email: trx.raw("'moving:' || ??", ["user_id"]) });
        // It fails when another tenant has one of the emails: a login of theirs is never replaced.
        const insert = this.credentials.query(trx).insert(rows);
        await (mode === "add" ? insert : insert.onConflict("user_id").merge());
    }

    protected override async delete(trx: Knex.Transaction, keys: string[]): Promise<void> {
        await this.credentials.query(trx).whereIn("user_id", keys).delete();
    }

    /* An email and a user have one login in the whole database, whatever tenant they're in. */
    protected override async findTaken(
        trx: Knex.Transaction,
        records: TenantDataRecord<StorageCredential>[],
        replacedKeys: Set<string>,
        leftoverIds: LeftoverIds
    ): Promise<RefusedRecord[]> {
        const sharedIds = new Set(
            await this.logins.pickSharedIds(
                records.map(record => record.key),
                trx
            )
        );
        const holders: CredentialsTable.Row[] = await this.credentials.query(trx).whereIn(
            "email",
            records.map(({ data }) => data.email)
        );
        const takenEmails = new Set(
            holders
                .filter(({ user_id }) => !replacedKeys.has(user_id) && !leftoverIds.has(user_id))
                .map(({ email }) => email)
        );
        return records.flatMap(({ key, data }) => {
            if (sharedIds.has(key)) {
                return [RefusedRecord.taken(key, "user")];
            }
            return takenEmails.has(data.email) ? [RefusedRecord.taken(key, "email")] : [];
        });
    }
}

export const PgLoginsWriter = TenantDataWriter.createImplementation({
    implementation: PgLoginsWriterImpl,
    dependencies: [KnexClient, CopiedRecords, CredentialsTable, TenantLogins]
});
