import { describe, expect, it } from "vitest";
import { MainStorages } from "~/mainStorage/index.js";
import { ProjectConfigModel } from "~/models/ProjectConfigModel.js";
import {
    DeclaredStorages,
    tenantStorageIdentitySchema,
    type TenantStorageDeclaration
} from "~/tenantStorages/index.js";

const storage = (
    id: string,
    extra: Partial<TenantStorageDeclaration> = {}
): TenantStorageDeclaration => ({
    id,
    label: `Label ${id}`,
    retired: false,
    family: "Postgres",
    component: `<Infra.Core.TenantStorage.Postgres id="${id}">`,
    ...extra
});

const declared = (
    mainStorages: string[],
    tenantStorages: TenantStorageDeclaration[]
): DeclaredStorages => {
    const config = ProjectConfigModel.create({
        "Project/MainStorage": mainStorages.map(component => ({ params: { component } }))
    } as any);
    return DeclaredStorages.from({
        mainStorages: MainStorages.fromProjectConfig(config),
        tenantStorages
    });
};

const assertOneDefault = (
    mainStorages: string[],
    tenantStorages: TenantStorageDeclaration[]
): void => declared(mainStorages, tenantStorages).assertOneDefault();

const SQLITE = "<Infra.Core.Sqlite />";
const main = storage("main", { isDefault: true });

describe("the storages a project config declares", () => {
    it("takes an optional `default`", () => {
        const schema = tenantStorageIdentitySchema.default;
        expect(schema.safeParse(undefined).success).toBe(true);
        expect(schema.safeParse(true).success).toBe(true);
        expect(schema.safeParse("true").success).toBe(false);
    });

    it("accepts a main storage, or one tenant storage marked with `default`, next to others", () => {
        expect(() => assertOneDefault([SQLITE], [])).not.toThrow();
        expect(() => assertOneDefault([SQLITE], [storage("eu")])).not.toThrow();
        expect(() =>
            assertOneDefault([SQLITE], [storage("eu", { isDefault: false })])
        ).not.toThrow();
        expect(() => assertOneDefault([], [storage("eu"), main])).not.toThrow();
    });

    it("refuses two main storages", () => {
        expect(() => assertOneDefault([SQLITE, "<Infra.Core.Pglite />"], [])).toThrow(
            "your config declares <Infra.Core.Sqlite /> and <Infra.Core.Pglite />."
        );
    });

    it("refuses two storages marked with `default`", () => {
        expect(() => assertOneDefault([], [main, storage("eu", { isDefault: true })])).toThrow(
            'A project has one default storage, and both "main" and "eu" are marked with `default`.'
        );
    });

    it("refuses `default` on a retired storage", () => {
        expect(() =>
            assertOneDefault([], [storage("main", { isDefault: true, retired: true })])
        ).toThrow('Tenant storage "main" is marked with both `default` and `retired`.');
    });

    it("refuses a main storage next to a `default` tenant storage, saying to remove one", () => {
        const check = () => assertOneDefault([SQLITE], [main]);
        expect(check).toThrow(
            'your config declares <Infra.Core.Sqlite /> and marks tenant storage "main" with `default`.'
        );
        expect(check).toThrow("Remove one of the two in your webiny.config.tsx config file");
        expect(check).toThrow("If the project already has data, keep the one it runs on.");
    });

    it("refuses a tenant storage with a main storage's id", () => {
        const storages = declared([], [storage("default", { isDefault: true })]);
        expect(() => storages.assertIds()).toThrow(
            'can\'t use the id "default": it is the id of a main storage, which is declared without one.'
        );
    });

    it("knows the tenant storage marked with `default`", () => {
        expect(declared([], [storage("eu"), main]).getDefaultTenantStorage()).toBe(main);
        expect(declared([SQLITE], [storage("eu")]).getDefaultTenantStorage()).toBeUndefined();
    });

    it("shows which storage is the default one in the storages line", () => {
        expect(declared([SQLITE], [storage("eu")]).describe("SQLite")).toBe(
            'Storages: default = SQLite (root); eu = Postgres "Label eu"'
        );
        expect(declared([], [storage("old", { retired: true }), main]).describe(null)).toBe(
            'Storages: main = Postgres "Label main" (default, root); old = Postgres "Label old" (retired)'
        );
    });
});
