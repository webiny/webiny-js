import type { Knex } from "knex";
import { createAbstraction } from "@webiny/feature/api";
import { WebinyError } from "@webiny/error";
import { KnexClient } from "@webiny/api-core-sql";
import { PgTextArray } from "@webiny/api-core-sql/query/PgTextArray.js";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import { CmsStorageModelProvider } from "@webiny/api-headless-cms/features/shared/abstractions.js";
import { PgSchema } from "@webiny/api-headless-cms-pg/features/schema/abstractions.js";
import { EntryValuesPatcher } from "@webiny/api-headless-cms-pg/features/entryValuesPatcher/abstractions.js";
import { EntryRow } from "@webiny/api-headless-cms-pg/domain/EntryRow.js";
import type { IEntryRow } from "@webiny/api-headless-cms-pg/domain/EntryRow.js";
import { Permissions, ROOT_FOLDER } from "@webiny/shared-aco";
import type { FolderLevelPermission, FolderPermission } from "@webiny/api-aco/flp/flp.types.js";
import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { CatalogFolder } from "~/domain/CatalogFolder.js";
import type { DescribedFolder } from "~/domain/CatalogFolder.js";
import type { ICatalogFolderRow } from "~/domain/CatalogFolder.js";
import type { FolderParents } from "~/domain/FolderMoves.js";
import { FolderGrants } from "~/domain/FolderGrants.js";
import type { IFolderGrantRow } from "~/domain/FolderGrants.js";
import { FolderTree } from "~/domain/FolderTree.js";
import { ParentFolderId } from "~/domain/ParentFolderId.js";
import { FolderCatalogSchema } from "./FolderCatalogSchema.js";

interface FolderSource extends DescribedFolder {
    permissions: FolderPermission[];
}

export interface ListFolderIdsParams {
    type: string;
    parentId?: string;
    /** Folders whose `slug_path` starts with this. */
    path_startsWith?: string;
}

export interface ListCandidateIdsParams {
    type: string;
    parentId?: string;
    /** Permission targets (`admin:<id>`, `team:<slug>`) whose grants can give access. */
    targets: string[];
    /** Slug paths given to the targets in code: a folder, and with `subtree` its descendants. */
    paths: Array<{ base: string; subtree: boolean }>;
}

export interface ListOutdatedPathsParams {
    /* The last id of the page before, or `null` for the first page. */
    after: string | null;
    limit: number;
}

export interface ReadParentsOptions {
    db?: Knex;
    /* Until the transaction ends, whoever saves a folder waits for it. */
    lock?: boolean;
}

export interface CaughtUpFolders {
    /* The folders whose entries were added, changed or deleted. */
    entryIds: string[];
    /* The ones of them that had no entry here before. */
    addedIds: string[];
}

export interface ChildFolder {
    parentId: string;
    /* `null` for all others together. */
    id: string | null;
}

export interface IFolderCatalog {
    /**
     * Brings the catalog in line with the given folder entries, inside the transaction that wrote
     * them. A changed slug or parent rewrites the paths of the whole subtree, including the
     * descendants' `path` values, in the same transaction.
     *
     * Returns the ids of the folder entries whose values it patched; their search rows need
     * rebuilding.
     */
    sync(trx: Knex.Transaction, folderModel: CmsModel, entryIds: string[]): Promise<string[]>;
    /* Builds the tenant's catalog again from its folder entries, after they were written around it. */
    rebuild(folderModel: CmsModel): Promise<void>;
    /*
     * Brings the catalog in line with folder entries that were changed on another storage, inside the
     * transaction that wrote them. They can come in any order, such as a folder and then the one it's
     * in. The tenant can be in use meanwhile: until the transaction ends, whoever saves a folder waits
     * for it. So it only reads and writes these folders, and what is in the ones that moved.
     */
    syncCaughtUp(
        trx: Knex.Transaction,
        folderModel: CmsModel,
        folders: CaughtUpFolders
    ): Promise<void>;
    /*
     * The ids of the folders whose entry has another `path` than the catalog, in their order. `sync`
     * leaves none, but `rebuild` and `syncCaughtUp` only write the catalog.
     */
    listOutdatedPathIds(folderModel: CmsModel, params: ListOutdatedPathsParams): Promise<string[]>;
    /* Writes the catalog's path to the folder's entry. Its search rows need rebuilding then. */
    updatePath(trx: Knex.Transaction, folderModel: CmsModel, id: string): Promise<void>;
    /* The ids of all folders in these ones, at any depth. */
    listDescendantIds(folderModel: CmsModel, ids: string[]): Promise<string[]>;
    /*
     * Where these folders are, and all folders above them, as their entries say it. It doesn't build the
     * catalog, so it can be asked while a tenant's folders are still being copied.
     */
    readParents(
        folderModel: CmsModel,
        ids: string[],
        options?: ReadParentsOptions
    ): Promise<FolderParents>;
    /* The folders that are directly in these ones. Only the ones in `namedIds` are named. */
    listChildren(
        trx: Knex.Transaction,
        folderModel: CmsModel,
        parentIds: string[],
        namedIds: string[]
    ): Promise<ChildFolder[]>;
    /**
     * The folders' permissions as the FLP catalog reports them: their own, then the ones inherited
     * from their ancestors. Folders not in the catalog are left out.
     */
    getEffective(folderModel: CmsModel, ids: string[]): Promise<Map<string, FolderLevelPermission>>;
    /** Ids of the folders of a type, optionally only the children of one folder. */
    listIds(folderModel: CmsModel, params: ListFolderIdsParams): Promise<string[]>;
    /**
     * Ids of the folders (of a type, optionally only one folder's children) a holder of the
     * targets might access: the folders under a grant to one of them, and the folders nothing is
     * granted on, themselves or above (public ones). Folders matching `paths` are added.
     */
    listCandidateIds(folderModel: CmsModel, params: ListCandidateIdsParams): Promise<string[]>;
    /** The folder types the tenant has folders of. */
    listTypes(folderModel: CmsModel): Promise<string[]>;
}

export const FolderCatalog = createAbstraction<IFolderCatalog>("Aco/Pg/FolderCatalog");

export namespace FolderCatalog {
    export type Interface = IFolderCatalog;
}

const BUILD_LOCK = "aco_folder_catalog:";
/** Rows per INSERT while building: well under Postgres's 65,535 bind parameters (7 per folder). */
const BUILD_CHUNK = 1000;

class FolderCatalogImpl implements FolderCatalog.Interface {
    public constructor(
        private readonly knex: KnexClient.Interface,
        private readonly schema: FolderCatalogSchema.Interface,
        private readonly pgSchema: PgSchema.Interface,
        private readonly storageModelProvider: CmsStorageModelProvider.Interface,
        private readonly patcher: EntryValuesPatcher.Interface,
        private readonly scopeTenant: ScopeTenant.Interface
    ) {}

    public async sync(
        trx: Knex.Transaction,
        folderModel: CmsModel,
        entryIds: string[]
    ): Promise<string[]> {
        if (entryIds.length === 0) {
            return [];
        }
        // Inside the write transaction: a second connection may never come on a small pool.
        await this.schema.ensureIn(trx);
        // A catalog built now reads the entries as this transaction wrote them: nothing to sync.
        if (await this.ensureBuilt(trx, folderModel)) {
            return [];
        }

        const tenant = this.scopeTenant.getId();
        await this.lockSync(trx, tenant);
        const sources = await this.readSources(trx, folderModel, entryIds);
        const patched = new Set<string>();
        for (const id of entryIds) {
            const source = sources.get(id);
            if (source) {
                for (const patchedId of await this.upsert(trx, folderModel, source)) {
                    patched.add(patchedId);
                }
            } else {
                await this.remove(trx, tenant, id);
            }
        }
        return Array.from(patched);
    }

    public async rebuild(folderModel: CmsModel): Promise<void> {
        // Both before the transaction, because each may need a connection of its own.
        await this.pgSchema.ensure();
        await this.schema.ensure();
        const tenant = this.scopeTenant.getId();
        const { state } = this.schema.getTables();
        await this.knex.client.transaction(async trx => {
            await this.lockBuild(trx, tenant);
            await this.build(trx, folderModel);
            await trx(state).insert({ tenant }).onConflict("tenant").ignore();
        });
        this.schema.rememberBuilt(tenant);
    }

    public async syncCaughtUp(
        trx: Knex.Transaction,
        folderModel: CmsModel,
        { entryIds, addedIds }: CaughtUpFolders
    ): Promise<void> {
        await this.schema.ensureIn(trx);
        if (await this.ensureBuilt(trx, folderModel)) {
            return;
        }
        const tenant = this.scopeTenant.getId();
        await this.lockBuild(trx, tenant);
        const sources = await this.readSources(trx, folderModel, entryIds);
        const parentIds = [...sources.values()].flatMap(({ parentId }) => parentId ?? []);
        const stored = await this.findFolders(trx, [...new Set([...entryIds, ...parentIds])]);

        // A build leaves out folders that are inside each other, and what is in them. Now they can get
        // a place, also the ones that aren't in this batch.
        const added = new Set(addedIds);
        if ([...sources.keys()].some(id => !stored.has(id) && !added.has(id))) {
            await this.build(trx, folderModel);
            return;
        }

        // The paths change of everything in a folder that was moved or renamed.
        const movedIds = entryIds.filter(id => {
            const folder = stored.get(id);
            const source = sources.get(id);
            return folder && !(source && folder.hasSamePlace(source));
        });
        const contained = movedIds.length > 0 ? await this.findDescendants(trx, movedIds) : [];
        const changing = new Map<string, DescribedFolder>(
            contained.map(folder => [folder.id, folder.describe()])
        );
        contained.forEach(folder => stored.set(folder.id, folder));
        entryIds.forEach(id => changing.delete(id));
        sources.forEach(source => changing.set(source.id, source));

        const isAbove = ({ id }: CatalogFolder) => !changing.has(id) && !entryIds.includes(id);
        const folders = [...stored.values()];
        const wanted = FolderTree.from([...changing.values()], folders.filter(isAbove)).toCatalog();
        const replaced = folders.filter(folder => !isAbove(folder));
        await this.writeFolders(trx, tenant, replaced, wanted);
        await this.writeGrants(
            trx,
            tenant,
            await this.findGrants(trx, entryIds),
            this.toGrants(wanted, sources)
        );
    }

    public async listOutdatedPathIds(
        folderModel: CmsModel,
        { after, limit }: ListOutdatedPathsParams
    ): Promise<string[]> {
        const db = await this.readyClient(folderModel);
        const { folders } = this.schema.getTables();
        const { entries } = this.pgSchema.getTables();
        const storageId = this.getStorageId(folderModel, "path");
        const result = await db.raw<{ rows: { id: string }[] }>(
            `SELECT f.id FROM "${folders}" f
             CROSS JOIN LATERAL (
                 SELECT data->'values'->>? AS path FROM "${entries}"
                 WHERE tenant = f.tenant AND model_id = ? AND entry_id = f.id
                     AND is_latest AND NOT wby_deleted
                 ORDER BY version DESC LIMIT 1
             ) e
             WHERE f.tenant = ? AND f.id > ? AND e.path IS DISTINCT FROM f.slug_path
             ORDER BY f.id LIMIT ?`,
            [storageId, folderModel.modelId, this.scopeTenant.getId(), after ?? "", limit]
        );
        return result.rows.map(row => row.id);
    }

    public async updatePath(
        trx: Knex.Transaction,
        folderModel: CmsModel,
        id: string
    ): Promise<void> {
        const tenant = this.scopeTenant.getId();
        await this.lockSync(trx, tenant);
        const { folders } = this.schema.getTables();
        // Read once the entry is locked: whoever moves a folder above it then writes its path later.
        const folder: Pick<ICatalogFolderRow, "slug_path"> | undefined = await trx(folders)
            .select("slug_path")
            .where({ tenant, id })
            .first();
        if (folder) {
            const values = { path: folder.slug_path };
            await this.patcher.patch(trx, folderModel, [{ entryId: id, values }]);
        }
    }

    public async listDescendantIds(folderModel: CmsModel, ids: string[]): Promise<string[]> {
        const db = await this.readyClient(folderModel);
        const descendants = await this.findDescendants(db, ids);
        return descendants.map(folder => folder.id);
    }

    public async readParents(
        folderModel: CmsModel,
        ids: string[],
        { db = this.knex.client, lock = false }: ReadParentsOptions = {}
    ): Promise<FolderParents> {
        const tenant = this.scopeTenant.getId();
        if (lock) {
            await this.lockBuild(db as Knex.Transaction, tenant);
        }
        const { entries } = this.pgSchema.getTables();
        const findFolder = (id: string) => `(
            SELECT entry_id AS id, data->'values'->>? AS parent_id FROM "${entries}"
            WHERE tenant = scope.tenant AND model_id = ? AND entry_id = ${id}
                AND is_latest AND NOT wby_deleted
            ORDER BY version DESC LIMIT 1
        )`;
        // The tenant is given as in `lookUp`, for the same reason.
        const scope = "CROSS JOIN unnest(?::text[]) AS scope (tenant)";
        const bindings = [
            PgTextArray.of([tenant]),
            this.getStorageId(folderModel, "parentId"),
            folderModel.modelId
        ];
        // `UNION` leaves out what it has found already, so it ends also when folders are in a loop.
        const result = await db.raw<{ rows: { id: string; parent_id: string | null }[] }>(
            `WITH RECURSIVE found AS (
                 SELECT folder.id, folder.parent_id FROM unnest(?::text[]) AS listed (id)
                 ${scope}
                 CROSS JOIN LATERAL ${findFolder("listed.id")} folder
                 UNION
                 SELECT folder.id, folder.parent_id FROM found
                 ${scope}
                 CROSS JOIN LATERAL ${findFolder("found.parent_id")} folder
             )
             SELECT id, parent_id FROM found`,
            [PgTextArray.of(ids), ...bindings, ...bindings]
        );
        return new Map(
            result.rows.map(row => [row.id, ParentFolderId.parse(row.parent_id)?.value ?? null])
        );
    }

    public async listChildren(
        trx: Knex.Transaction,
        folderModel: CmsModel,
        parentIds: string[],
        namedIds: string[]
    ): Promise<ChildFolder[]> {
        await this.schema.ensureIn(trx);
        await this.ensureBuilt(trx, folderModel);
        const { folders } = this.schema.getTables();
        const result = await trx.raw<{ rows: { parent_id: string; named_id: string | null }[] }>(
            `SELECT DISTINCT parent_id, CASE WHEN id = ANY(?::text[]) THEN id END AS named_id
             FROM "${folders}" WHERE tenant = ? AND parent_id = ANY(?::text[])`,
            [PgTextArray.of(namedIds), this.scopeTenant.getId(), PgTextArray.of(parentIds)]
        );
        return result.rows.map(row => ({ parentId: row.parent_id, id: row.named_id }));
    }

    public async getEffective(
        folderModel: CmsModel,
        ids: string[]
    ): Promise<Map<string, FolderLevelPermission>> {
        const result = new Map<string, FolderLevelPermission>();
        if (ids.length === 0) {
            return result;
        }
        const db = await this.readyClient(folderModel);
        const { folders, grants } = this.schema.getTables();
        const tenant = this.scopeTenant.getId();

        const rows: ICatalogFolderRow[] = (
            await db.raw(`SELECT * FROM "${folders}" WHERE tenant = ? AND id = ANY(?::text[])`, [
                tenant,
                PgTextArray.of(ids)
            ])
        ).rows;
        if (rows.length === 0) {
            return result;
        }

        // The folders and all their ancestors, with their own grants.
        const chainIds = Array.from(new Set(rows.flatMap(row => row.id_path)));
        const chain: ICatalogFolderRow[] = (
            await db.raw(`SELECT * FROM "${folders}" WHERE tenant = ? AND id = ANY(?::text[])`, [
                tenant,
                PgTextArray.of(chainIds)
            ])
        ).rows;
        const grantRows: Omit<IFolderGrantRow, "position">[] = (
            await db.raw(
                `SELECT folder_id, target, level FROM "${grants}"
                WHERE tenant = ? AND folder_id = ANY(?::text[])
                ORDER BY folder_id, position`,
                [tenant, PgTextArray.of(chainIds)]
            )
        ).rows;

        const byId = new Map(chain.map(row => [row.id, row]));
        const explicit = new Map<string, FolderPermission[]>();
        for (const { folder_id, target, level } of grantRows) {
            const list = explicit.get(folder_id) ?? [];
            list.push({ target, level });
            explicit.set(folder_id, list);
        }

        /*
         * Same rule as the task-maintained catalog, which stores, for every folder,
         * `Permissions.create(own permissions, parent's stored permissions)`: worked out from the
         * root down instead of copied.
         */
        const effective = new Map<string, FolderPermission[]>();
        const resolve = (id: string): FolderPermission[] => {
            const known = effective.get(id);
            if (known) {
                return known;
            }
            const parentId = ParentFolderId.parse(byId.get(id)?.parent_id)?.value;
            const parent =
                parentId && byId.has(parentId)
                    ? { id: parentId, permissions: resolve(parentId) }
                    : null;
            const permissions = Permissions.create(explicit.get(id) ?? [], parent);
            effective.set(id, permissions);
            return permissions;
        };

        for (const row of rows) {
            result.set(row.id, {
                id: row.id,
                type: row.type,
                slug: row.slug,
                parentId: row.parent_id ?? ROOT_FOLDER,
                path: row.slug_path,
                permissions: resolve(row.id)
            });
        }
        return result;
    }

    public async listIds(folderModel: CmsModel, params: ListFolderIdsParams): Promise<string[]> {
        const db = await this.readyClient(folderModel);
        const { folders } = this.schema.getTables();
        const query = db(folders)
            .select("id")
            .where({ tenant: this.scopeTenant.getId(), type: params.type });
        if (params.parentId) {
            query.andWhere("parent_id", params.parentId);
        }
        if (params.path_startsWith) {
            // `slug_path` is collated "C", so the (tenant, type, slug_path) index serves the prefix.
            query.andWhereRaw(`slug_path LIKE ? ESCAPE '\\'`, [
                `${params.path_startsWith.replace(/[\\%_]/g, m => `\\${m}`)}%`
            ]);
        }
        return (await query).map((row: { id: string }) => row.id);
    }

    public async listCandidateIds(
        folderModel: CmsModel,
        { type, parentId, targets, paths }: ListCandidateIdsParams
    ): Promise<string[]> {
        const db = await this.readyClient(folderModel);
        const { folders, grants } = this.schema.getTables();
        const tenant = this.scopeTenant.getId();

        // Every branch is limited to the folders asked for.
        const scope = `f.tenant = ? AND f.type = ?${parentId ? " AND f.parent_id = ?" : ""}`;
        const scopeBindings = [tenant, type, ...(parentId ? [parentId] : [])];

        /*
         * Access to a folder that has permissions comes from a grant, other than `no-access`, to
         * one of the targets on the folder or above it (inherited grants are the ancestors'). The
         * targets' grants come from the grants-by-target index, and each one's subtree from the GIN
         * index on `id_path`, one lookup per grant: a single `&&` with all of them is planned as a
         * scan comparing every path with every grant. `folder_id` is collated "C", `id_path` is
         * not, and the index is only used when the two match.
         */
        const branches = [
            `SELECT f.id FROM "${grants}" g
            CROSS JOIN LATERAL (
                SELECT f.id FROM "${folders}" f
                WHERE f.id_path @> ARRAY[g.folder_id COLLATE "default"] AND ${scope}
            ) f
            WHERE g.tenant = ? AND g.target = ANY(?::text[]) AND g.level <> 'no-access'`,
            // Public: nothing granted on the folder or above it, by primary key per path element.
            `SELECT f.id FROM "${folders}" f
            WHERE ${scope} AND NOT EXISTS (
                SELECT 1 FROM unnest(f.id_path) AS p(id)
                JOIN "${grants}" g ON g.tenant = f.tenant AND g.folder_id = p.id
            )`
        ];
        const bindings: string[] = [
            ...scopeBindings,
            tenant,
            PgTextArray.of(targets),
            ...scopeBindings
        ];

        // Granted in code: matched by path, as the code-defined rules are.
        const pathConditions: string[] = [];
        const pathBindings: string[] = [];
        for (const { base, subtree } of paths) {
            if (base === ROOT_FOLDER) {
                // "root/*" is every folder; "root" alone is no folder.
                if (subtree) {
                    pathConditions.push("TRUE");
                }
                continue;
            }
            pathConditions.push(
                subtree ? "(f.slug_path = ? OR starts_with(f.slug_path, ?))" : "f.slug_path = ?"
            );
            pathBindings.push(...(subtree ? [base, `${base}/`] : [base]));
        }
        if (pathConditions.length > 0) {
            branches.push(
                `SELECT f.id FROM "${folders}" f WHERE ${scope} AND (${pathConditions.join(" OR ")})`
            );
            bindings.push(...scopeBindings, ...pathBindings);
        }

        const rows: Array<{ id: string }> = (await db.raw(branches.join("\nUNION\n"), bindings))
            .rows;
        return rows.map(row => row.id);
    }

    public async listTypes(folderModel: CmsModel): Promise<string[]> {
        const db = await this.readyClient(folderModel);
        const { folders } = this.schema.getTables();
        const rows = await db(folders).distinct("type").where({ tenant: this.scopeTenant.getId() });
        return rows.map((row: { type: string }) => row.type);
    }

    /*
     * The tables exist and the tenant's catalog is built. A catalog is built once per tenant, from
     * the folder entries: on the first read or write after this storage is deployed. Until then no
     * permission could be read, and reading none would make every folder public.
     */
    private async readyClient(folderModel: CmsModel): Promise<Knex> {
        // Both before opening a transaction: each may need a connection of its own.
        await this.pgSchema.ensure();
        await this.schema.ensure();
        if (!this.schema.isKnownBuilt(this.scopeTenant.getId())) {
            await this.knex.client.transaction(trx => this.ensureBuilt(trx, folderModel));
        }
        return this.knex.client;
    }

    /** Builds the tenant's catalog if it has not been built. Returns whether it built it now. */
    private async ensureBuilt(trx: Knex.Transaction, folderModel: CmsModel): Promise<boolean> {
        const tenant = this.scopeTenant.getId();
        if (this.schema.isKnownBuilt(tenant)) {
            return false;
        }
        const { state } = this.schema.getTables();
        // One builder per tenant; the others wait and then find it built.
        await this.lockBuild(trx, tenant);
        const built = await trx(state).where({ tenant }).first();
        if (built) {
            this.schema.rememberBuilt(tenant);
            return false;
        }

        await this.build(trx, folderModel);
        await trx(state).insert({ tenant });
        /*
         * Remembered only once the transaction commits: a rolled-back build leaves no catalog, and
         * the next call has to build it again.
         */
        trx.executionPromise.then(() => this.schema.rememberBuilt(tenant)).catch(() => undefined);
        return true;
    }

    private async lockBuild(trx: Knex.Transaction, tenant: string): Promise<void> {
        await trx.raw("SELECT pg_advisory_xact_lock(hashtext(?))", [BUILD_LOCK + tenant]);
    }

    /*
     * Changes of single folders go on next to each other, but not next to a build: it would delete a
     * folder that was added after it read the entries, and write back permissions that were removed.
     */
    private async lockSync(trx: Knex.Transaction, tenant: string): Promise<void> {
        await trx.raw("SELECT pg_advisory_xact_lock_shared(hashtext(?))", [BUILD_LOCK + tenant]);
    }

    private async build(trx: Knex.Transaction, folderModel: CmsModel): Promise<void> {
        const sources = await this.readSources(trx, folderModel, null);
        const wanted = FolderTree.from([...sources.values()]).toCatalog();
        const tenant = this.scopeTenant.getId();
        const { folders, grants } = this.schema.getTables();
        const folderRows: ICatalogFolderRow[] = await trx(folders).where({ tenant });
        const grantRows: IFolderGrantRow[] = await trx(grants).where({ tenant });
        await this.writeFolders(trx, tenant, folderRows.map(CatalogFolder.from), wanted);
        await this.writeGrants(
            trx,
            tenant,
            FolderGrants.from(grantRows),
            this.toGrants(wanted, sources)
        );
    }

    /* The own permissions of the folders that have a place and are in `sources`. */
    private toGrants(folders: CatalogFolder[], sources: Map<string, FolderSource>): FolderGrants {
        return FolderGrants.ofFolders(folders.flatMap(({ id }) => sources.get(id) ?? []));
    }

    private async findFolders(
        trx: Knex.Transaction,
        ids: string[]
    ): Promise<Map<string, CatalogFolder>> {
        const { folders } = this.schema.getTables();
        const rows = await this.lookUp<ICatalogFolderRow>(
            trx,
            ids,
            `SELECT id, type, slug, parent_id, id_path, slug_path FROM "${folders}"
             WHERE tenant = scope.tenant AND id = asked.id`
        );
        return new Map(rows.map(row => [row.id, CatalogFolder.from(row)]));
    }

    private async findGrants(trx: Knex.Transaction, folderIds: string[]): Promise<FolderGrants> {
        const { grants } = this.schema.getTables();
        const rows = await this.lookUp<IFolderGrantRow>(
            trx,
            folderIds,
            `SELECT folder_id, position, target, level FROM "${grants}"
             WHERE tenant = scope.tenant AND folder_id = asked.id`
        );
        return FolderGrants.from(rows);
    }

    /*
     * Runs a query for each folder: `asked.id` is the folder's id, and `scope.tenant` the tenant. Always in
     * the index with both. If Postgres saw the tenant in the query, and its statistics didn't know it yet
     * after a move, it would take every index with a tenant for as good, and could read all of the tenant's
     * rows each time. `OFFSET 0` keeps the lookups as they are.
     */
    private async lookUp<TRow>(
        db: Knex,
        ids: string[],
        query: string,
        bindings: string[] = []
    ): Promise<TRow[]> {
        const { rows } = await db.raw<{ rows: TRow[] }>(
            `SELECT found.* FROM unnest(?::text[]) AS asked (id)
             CROSS JOIN unnest(?::text[]) AS scope (tenant)
             CROSS JOIN LATERAL (${query} OFFSET 0) found`,
            [PgTextArray.of(ids), PgTextArray.of([this.scopeTenant.getId()]), ...bindings]
        );
        return rows;
    }

    /* All folders in these ones, at any depth, without the ones that were asked for. */
    private async findDescendants(db: Knex, ids: string[]): Promise<CatalogFolder[]> {
        const { folders } = this.schema.getTables();
        const { rows } = await db.raw<{ rows: ICatalogFolderRow[] }>(
            `SELECT id, type, slug, parent_id, id_path, slug_path FROM "${folders}"
             WHERE tenant = ? AND id_path && ?::text[] AND NOT (id = ANY(?::text[]))`,
            [this.scopeTenant.getId(), PgTextArray.of(ids), PgTextArray.of(ids)]
        );
        return rows.map(CatalogFolder.from);
    }

    /* Replaces these folders of the tenant. Only what differs is written, in a few statements. */
    private async writeFolders(
        trx: Knex.Transaction,
        tenant: string,
        current: CatalogFolder[],
        wanted: CatalogFolder[]
    ): Promise<void> {
        const { folders } = this.schema.getTables();
        const stored = new Map(current.map(folder => [folder.id, folder]));
        const ids = new Set(wanted.map(folder => folder.id));
        const goneIds = [...stored.keys()].filter(id => !ids.has(id));
        if (goneIds.length > 0) {
            await trx(folders)
                .where({ tenant })
                .whereRaw("id = ANY(?::text[])", [PgTextArray.of(goneIds)])
                .delete();
        }
        const changed = wanted.filter(folder => {
            const before = stored.get(folder.id);
            return !before || !folder.hasSameContent(before);
        });
        for (let start = 0; start < changed.length; start += BUILD_CHUNK) {
            const chunk = changed.slice(start, start + BUILD_CHUNK);
            await trx.raw(
                `INSERT INTO "${folders}" (tenant, id, type, slug, parent_id, id_path, slug_path)
                VALUES ${chunk.map(() => "(?, ?, ?, ?, ?, ?::text[], ?)").join(", ")}
                ON CONFLICT (tenant, id) DO UPDATE SET type = excluded.type, slug = excluded.slug,
                    parent_id = excluded.parent_id, id_path = excluded.id_path,
                    slug_path = excluded.slug_path`,
                chunk.flatMap(({ row }) => [
                    tenant,
                    row.id,
                    row.type,
                    row.slug,
                    row.parent_id,
                    PgTextArray.of(row.id_path),
                    row.slug_path
                ])
            );
        }
    }

    /* The same for grants. The ones of a folder are replaced together. */
    private async writeGrants(
        trx: Knex.Transaction,
        tenant: string,
        current: FolderGrants,
        wanted: FolderGrants
    ): Promise<void> {
        const { grants } = this.schema.getTables();
        const changedIds = wanted.listChangedFolderIds(current);
        if (changedIds.length === 0) {
            return;
        }
        await trx(grants)
            .where({ tenant })
            .whereRaw("folder_id = ANY(?::text[])", [PgTextArray.of(changedIds)])
            .delete();
        const changed = wanted.listRowsOf(changedIds).map(row => ({ tenant, ...row }));
        for (let start = 0; start < changed.length; start += BUILD_CHUNK) {
            await trx(grants).insert(changed.slice(start, start + BUILD_CHUNK));
        }
    }

    private async upsert(
        trx: Knex.Transaction,
        folderModel: CmsModel,
        source: FolderSource
    ): Promise<string[]> {
        const tenant = this.scopeTenant.getId();
        const { folders } = this.schema.getTables();

        const existing: ICatalogFolderRow | undefined = (
            await trx.raw(`SELECT * FROM "${folders}" WHERE tenant = ? AND id = ? FOR UPDATE`, [
                tenant,
                source.id
            ])
        ).rows[0];

        let parent: ICatalogFolderRow | null = null;
        if (source.parentId) {
            parent = (
                await trx.raw(`SELECT * FROM "${folders}" WHERE tenant = ? AND id = ?`, [
                    tenant,
                    source.parentId
                ])
            ).rows[0];
            if (!parent) {
                throw new WebinyError(
                    `Parent folder "${source.parentId}" of folder "${source.id}" is not in the folder catalog.`,
                    "ACO_FOLDER_CATALOG_PARENT_NOT_FOUND",
                    { id: source.id, parentId: source.parentId }
                );
            }
            if (parent.id_path.includes(source.id)) {
                throw new WebinyError(
                    `Folder "${source.id}" cannot be moved into its own subtree.`,
                    "ACO_FOLDER_CATALOG_CYCLE",
                    { id: source.id, parentId: source.parentId }
                );
            }
        }

        const { row } = CatalogFolder.place(source, parent && CatalogFolder.from(parent));
        if (!existing) {
            await this.insert(trx, tenant, row, source.permissions);
            return [];
        }

        await this.replaceGrants(trx, tenant, source.id, source.permissions);
        await trx(folders)
            .where({ tenant, id: source.id })
            .update({ type: row.type, slug: row.slug, parent_id: row.parent_id });

        const moved =
            existing.slug_path !== row.slug_path ||
            existing.id_path.length !== row.id_path.length ||
            existing.id_path.some((id, index) => id !== row.id_path[index]);
        if (!moved) {
            return [];
        }

        // The folder and every descendant get the new prefix, in one statement.
        const changed: Array<{ id: string; slug_path: string }> = (
            await trx.raw(
                `UPDATE "${folders}"
                SET id_path = ?::text[] || id_path[?::int + 1:],
                    slug_path = ? || substr(slug_path, ?::int + 1)
                WHERE tenant = ? AND id_path @> ARRAY[?]::text[]
                RETURNING id, slug_path`,
                [
                    PgTextArray.of(row.id_path),
                    existing.id_path.length,
                    row.slug_path,
                    existing.slug_path.length,
                    tenant,
                    source.id
                ]
            )
        ).rows;

        // Their entries' `path` follows in the same transaction.
        return this.patcher.patch(
            trx,
            folderModel,
            changed.map(({ id, slug_path }) => ({ entryId: id, values: { path: slug_path } }))
        );
    }

    private async remove(trx: Knex.Transaction, tenant: string, id: string): Promise<void> {
        const { folders, grants } = this.schema.getTables();
        await trx(grants).where({ tenant, folder_id: id }).delete();
        await trx(folders).where({ tenant, id }).delete();
    }

    private async insert(
        trx: Knex.Transaction,
        tenant: string,
        row: ICatalogFolderRow,
        permissions: FolderPermission[]
    ): Promise<void> {
        const { folders } = this.schema.getTables();
        await trx.raw(
            `INSERT INTO "${folders}" (tenant, id, type, slug, parent_id, id_path, slug_path)
            VALUES (?, ?, ?, ?, ?, ?::text[], ?)`,
            [
                tenant,
                row.id,
                row.type,
                row.slug,
                row.parent_id,
                PgTextArray.of(row.id_path),
                row.slug_path
            ]
        );
        await this.replaceGrants(trx, tenant, row.id, permissions);
    }

    private async replaceGrants(
        trx: Knex.Transaction,
        tenant: string,
        folderId: string,
        permissions: FolderPermission[]
    ): Promise<void> {
        const { grants } = this.schema.getTables();
        await trx(grants).where({ tenant, folder_id: folderId }).delete();
        const wanted = FolderGrants.ofFolders([{ id: folderId, permissions }]);
        const rows = wanted.listRowsOf([folderId]).map(row => ({ tenant, ...row }));
        if (rows.length > 0) {
            await trx(grants).insert(rows);
        }
    }

    private getStorageId(folderModel: CmsModel, fieldId: string): string {
        const { fields } = this.storageModelProvider.getModel(folderModel);
        return fields.find(field => field.fieldId === fieldId)!.storageId;
    }

    /** The latest, not deleted folder entries; all of the tenant's when `entryIds` is null. */
    private async readSources(
        db: Knex | Knex.Transaction,
        folderModel: CmsModel,
        entryIds: string[] | null
    ): Promise<Map<string, FolderSource>> {
        // The entries table exists: write paths ensured it, read paths did in readyClient().
        const { entries } = this.pgSchema.getTables();
        const { modelId } = folderModel;
        type SourceRow = Pick<IEntryRow, "entry_id" | "data">;
        const select = `SELECT entry_id, data FROM "${entries}"
            WHERE model_id = ? AND is_latest AND NOT wby_deleted`;
        const readAll = async () => {
            const tenant = this.scopeTenant.getId();
            const sql = `${select} AND tenant = ?`;
            return (await db.raw<{ rows: SourceRow[] }>(sql, [modelId, tenant])).rows;
        };
        const rows =
            entryIds === null
                ? await readAll()
                : await this.lookUp<SourceRow>(
                      db,
                      entryIds,
                      `${select} AND tenant = scope.tenant AND entry_id = asked.id`,
                      [modelId]
                  );
        const storageModel = this.storageModelProvider.getModel(folderModel);
        const sources = new Map<string, FolderSource>();
        for (const row of rows) {
            const entry = EntryRow.toEntry(row, storageModel);
            const values = entry.values as Record<string, any>;
            sources.set(row.entry_id, {
                id: row.entry_id,
                type: values.type,
                slug: values.slug,
                parentId: ParentFolderId.parse(values.parentId)?.value ?? null,
                permissions: (values.permissions ?? []) as FolderPermission[]
            });
        }
        return sources;
    }
}

export const FolderCatalogImplementation = FolderCatalog.createImplementation({
    implementation: FolderCatalogImpl,
    dependencies: [
        KnexClient,
        FolderCatalogSchema,
        PgSchema,
        CmsStorageModelProvider,
        EntryValuesPatcher,
        ScopeTenant
    ]
});
