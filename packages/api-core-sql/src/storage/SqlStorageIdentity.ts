// Deep imports: the package root pulls in all of api-core.
import { DefaultTenantStorageRetiredError } from "@webiny/api-core/features/tenancy/TenantStorages/errors.js";
import { TenantStorageId } from "@webiny/api-core/features/tenancy/TenantStorages/TenantStorageId.js";

/**
 * Which storage a SQL storage is: the project's main storage, which has no id and is always the
 * default one, or a tenant storage, which may be marked as the default.
 */
export interface SqlStorageIdentityParams {
    /**
     * The storage's id. Left out: the project's main storage. An id makes it a tenant storage, used
     * by the tenants whose `settings.storage` names it.
     */
    id?: string;
    /** How the storage is shown (the Tenant Manager's storage picker). Default: its family's name. */
    label?: string;
    /** No longer offered for new tenants; tenants already on it keep running there. */
    retired?: boolean;
    /**
     * The tenant storage is the deploy's default storage: it holds root and every tenant's record.
     * Default: `false`. A main storage always is, so it takes no such setting.
     */
    isDefault?: boolean;
}

export class SqlStorageIdentity {
    /** The project's main storage: its settings come from the database component and its env. */
    public readonly isMain: boolean;
    /** The id a tenant storage was declared with; none for the main storage. */
    public readonly declaredId: string | undefined;
    public readonly id: string;
    public readonly label: string;
    public readonly retired: boolean;
    public readonly isDefault: boolean;

    private constructor(params: SqlStorageIdentityParams, familyLabel: string) {
        this.declaredId = params.id;
        this.isMain = this.declaredId === undefined;
        this.id = TenantStorageId.orMain(this.declaredId).toString();
        this.label = params.label ?? familyLabel;
        this.retired = params.retired === true;
        this.isDefault = this.isMain || params.isDefault === true;
        if (this.isDefault && this.retired) {
            throw new DefaultTenantStorageRetiredError(this.id);
        }
    }

    public static from(params: SqlStorageIdentityParams, familyLabel: string): SqlStorageIdentity {
        return new SqlStorageIdentity(params, familyLabel);
    }
}
