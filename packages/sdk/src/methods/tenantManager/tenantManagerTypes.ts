/** The Tenant model's extension fields: `storage`, and any the project adds. */
export interface CreateTenantExtensions {
    /**
     * The id of the storage the tenant is installed on. A tenant that root creates needs one before
     * it's installed when the project has more than one storage. With one storage, leave it out.
     */
    storage?: string;
    [field: string]: unknown;
}

export interface CreateTenantInput {
    id?: string;
    name: string;
    description?: string;
    extensions?: CreateTenantExtensions;
}
