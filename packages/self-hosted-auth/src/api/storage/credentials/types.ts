/**
 * A single stored credential. Kept in a table separate from admin users so that password material
 * never rides along on user reads.
 *
 * A credential is on the storage of its user's tenant, keyed by `userId`, with `email` unique in the
 * storage. It carries no tenant: root's map of emails says which tenant signs in with it
 * (`LoginDirectory`), across all storages.
 */
export interface StorageCredential {
    userId: string;
    email: string;
    /**
     * Opaque, self-describing hash string produced by a `Hasher`
     * (e.g. `scrypt$16384$8$1$<salt>$<hash>`). The algorithm is encoded in the
     * value, so swapping hashers later does not require a migration.
     */
    passwordHash: string;
    createdOn: string;
    updatedOn: string;
}
