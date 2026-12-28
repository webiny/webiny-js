/** The env var the extra storages are read from. `webiny watch` and `serve` set it from the config. */
export const TENANT_STORAGES_ENV = "WEBINY_TENANT_STORAGES";

interface TenantStorageEnvEntryDto {
    id: string;
    label: string;
    type: string;
    retired?: boolean;
    default?: boolean;
    connection: Record<string, string>;
}

/** One extra storage in `WEBINY_TENANT_STORAGES`. */
export class TenantStorageEnvEntry {
    readonly id: string;
    readonly label: string;
    /** The storage's family. Only `postgres` is read here. */
    readonly type: string;
    /**
     * The storage's connection, under the `WEBINY_PG_*` names `<Infra.Core.Postgres>` uses, with
     * its schema (`WEBINY_PG_SCHEMA`) and its schema setup's own connection
     * (`WEBINY_PG_SETUP_HOST`, `_PORT`, `_USER`, `_PASSWORD`) when it has them, as the default
     * storage's env does.
     */
    readonly connection: Record<string, string>;

    private constructor(private readonly dto: TenantStorageEnvEntryDto) {
        this.id = dto.id;
        this.label = dto.label;
        this.type = dto.type;
        this.connection = dto.connection;
    }

    /**
     * An entry of the list, checked.
     *
     * @param index the entry's place in the list, which the error of a malformed one names.
     */
    static parse(raw: unknown, index: number): TenantStorageEnvEntry {
        if (!TenantStorageEnvEntry.isValid(raw)) {
            throw new Error(
                `${TENANT_STORAGES_ENV}[${index}] must have a string "id", "label" and "type", an optional boolean "retired" and "default", and a "connection" of string settings.`
            );
        }
        return new TenantStorageEnvEntry(raw);
    }

    /** The deploy's default storage, which holds root and every tenant's record. */
    isDefault(): boolean {
        return this.dto.default === true;
    }

    /** No longer offered for new tenants; tenants already on it keep running there. */
    isRetired(): boolean {
        return this.dto.retired === true;
    }

    private static isValid(raw: unknown): raw is TenantStorageEnvEntryDto {
        return (
            isRecord(raw) &&
            typeof raw.id === "string" &&
            raw.id.length > 0 &&
            typeof raw.label === "string" &&
            typeof raw.type === "string" &&
            (raw.retired === undefined || typeof raw.retired === "boolean") &&
            (raw.default === undefined || typeof raw.default === "boolean") &&
            isRecord(raw.connection) &&
            Object.values(raw.connection).every(item => typeof item === "string")
        );
    }
}

const isRecord = (value: unknown): value is Record<string, unknown> => {
    return typeof value === "object" && value !== null && !Array.isArray(value);
};
