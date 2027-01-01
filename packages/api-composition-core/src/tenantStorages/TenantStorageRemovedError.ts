/**
 * A storage that was declared, and not retired, when the API last started, and is declared no more.
 * Tenants may still run on it, and they would stop working: retire it first, so it's no longer
 * offered for new tenants, move its tenants off, then remove it.
 */
export class TenantStorageRemovedError extends Error {
    public readonly storages: string[];

    constructor(storages: string[]) {
        const names = storages.map(id => `\`${id}\``).join(", ");
        const one = storages.length === 1;
        super(
            [
                `${one ? "Storage" : "Storages"} ${names} ${one ? "was" : "were"} removed but not retired.`,
                `Tenants may still run on ${one ? "it" : "them"}. Declare ${one ? "it" : "them"} again with \`retired\` set,`,
                `apply that change, and remove ${one ? "it" : "them"} only once no tenant runs there.`
            ].join(" ")
        );
        this.name = "TenantStorageRemovedError";
        this.storages = storages;
    }
}
