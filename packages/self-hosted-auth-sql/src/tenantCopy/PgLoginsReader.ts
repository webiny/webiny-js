import { TenantDataPage } from "@webiny/api-core/domain/tenancy/TenantDataPage.js";
import { TenantDataRecord } from "@webiny/api-core/domain/tenancy/TenantDataRecord.js";
import { TenantDataReader } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import type { StorageCredential } from "@webiny/self-hosted-auth";
import { SELF_HOSTED_LOGINS } from "@webiny/self-hosted-auth/api/domain/selfHostedLoginsKind.js";
import { TenantLogins } from "./abstractions.js";
import type { CredentialsTable } from "~/credentials/CredentialsTable.js";
import { toCredential } from "~/credentials/CredentialsTable.js";

class PgLoginsReaderImpl implements TenantDataReader.Interface<StorageCredential> {
    public readonly kind = SELF_HOSTED_LOGINS;

    public constructor(private readonly logins: TenantLogins.Interface) {}

    /* A login is small, so it doesn't need `maxBytes`. */
    public async read({
        after,
        limit
    }: TenantDataReader.Params): Promise<TenantDataReader.Page<StorageCredential>> {
        await this.logins.ensureTables();
        const { rows, next } = await this.logins.listPage({ after, limit });
        const records = rows.map(row => this.toRecord(row));
        return TenantDataPage.empty<StorageCredential>().withMore(records, next);
    }

    public async find({
        keys
    }: TenantDataReader.FindParams): Promise<TenantDataRecord<StorageCredential>[]> {
        await this.logins.ensureTables();
        const rows = await this.logins.listByUserIds(keys);
        return rows.map(row => this.toRecord(row));
    }

    private toRecord(row: CredentialsTable.Row): TenantDataRecord<StorageCredential> {
        return TenantDataRecord.single(this.kind, row.user_id, toCredential(row));
    }
}

export const PgLoginsReader = TenantDataReader.createImplementation({
    implementation: PgLoginsReaderImpl,
    dependencies: [TenantLogins]
});
