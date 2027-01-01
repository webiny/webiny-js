import { describe, expect, it } from "vitest";
import { Container } from "@webiny/di";
import { FormModelFeature } from "@webiny/app-admin/features/formModel/feature.js";
import { IdentityContextFeature } from "@webiny/app-admin/features/security/IdentityContext/feature.js";
import { FormModelFactory } from "@webiny/app-admin/features/formModel/abstractions.js";
import { ContentEntryFormModelModifier } from "@webiny/app-headless-cms/presentation/contentEntries/form/abstractions.js";
import {
    TenantStorageListPresenter,
    TenantStoragesGateway,
    TenantStoragesRepository,
    type TenantStoragesData
} from "~/admin/TenantStorages/abstractions.js";
import { TenantStoragesRepository as RepositoryImpl } from "~/admin/TenantStorages/TenantStoragesRepository.js";
import { TenantStorageListPresenter as ListImpl } from "~/admin/TenantStorages/TenantStorageListPresenter.js";
import { TenantStorageFormModifier } from "~/admin/TenantStorages/TenantStorageFormModifier.js";
import { TENANT_MODEL_ID } from "~/shared/constants.js";
import { ListCache } from "@webiny/app-admin/features/listCache/index.js";
import { ContentEntriesCacheProvider } from "@webiny/app-headless-cms/features/contentEntry/abstractions.js";
import type { CmsContentEntry, CmsModel } from "@webiny/app-headless-cms/types.js";
import {
    InstallTenantGateway,
    InstallTenantRepository
} from "~/admin/InstallTenant/abstractions.js";
import { InstallTenantRepository as InstallRepositoryImpl } from "~/admin/InstallTenant/InstallTenantRepository.js";

/** What `listStorages` answers: every storage of the deploy, the retired one flagged. */
const firstAnswer: TenantStoragesData = {
    storages: [
        {
            id: "default",
            label: "Default (SQLite)",
            type: "sqlite",
            isDefault: true,
            retired: false,
            canMoveTenantsFrom: false,
            canMoveTenantsTo: false
        },
        {
            id: "local-pg",
            label: "Local Postgres",
            type: "postgres",
            isDefault: false,
            retired: false,
            canMoveTenantsFrom: true,
            canMoveTenantsTo: true
        },
        {
            id: "old-pg",
            label: "Old Postgres (retired)",
            type: "postgres",
            isDefault: false,
            retired: true,
            canMoveTenantsFrom: true,
            canMoveTenantsTo: false
        }
    ]
};

const oneStorage: TenantStoragesData = { storages: [firstAnswer.storages[0]] };

const createStorages = (answer: TenantStoragesData) => {
    let calls = 0;
    const gateway: TenantStoragesGateway.Interface = {
        listStorages: async () => {
            calls++;
            return answer;
        }
    };

    const container = new Container();
    container.registerInstance(TenantStoragesGateway, gateway);
    container.register(RepositoryImpl).inSingletonScope();
    container.register(ListImpl);

    return {
        list: container.resolve(TenantStorageListPresenter),
        repository: container.resolve(TenantStoragesRepository),
        calls: () => calls
    };
};

describe("Tenant Manager — Storage column", () => {
    it("is there only when the deploy has more than one storage", async () => {
        const many = createStorages(firstAnswer);
        many.list.init();
        expect(many.list.vm.hasStorageChoice).toBe(false);
        await many.repository.load();
        expect(many.list.vm.hasStorageChoice).toBe(true);
        expect(many.calls()).toBe(1);

        const one = createStorages(oneStorage);
        await one.repository.load();
        expect(one.list.vm.hasStorageChoice).toBe(false);
    });

    it("counts a retired storage", async () => {
        const [main, , retired] = firstAnswer.storages;
        const { list, repository } = createStorages({ storages: [main, retired] });
        await repository.load();
        expect(list.vm.hasStorageChoice).toBe(true);
    });

    it("names each tenant's storage from its entry, and root on the default storage", async () => {
        const { list, repository } = createStorages(firstAnswer);
        const acme = { id: "acme", isInstalled: true, storage: "local-pg" };

        expect(list.labelFor(acme)).toBe("");
        await repository.load();

        expect(list.labelFor({ id: "root", isInstalled: true })).toBe("Default (SQLite)");
        expect(list.labelFor(acme)).toBe("Local Postgres");
        expect(list.labelFor({ ...acme, storage: "old-pg" })).toBe("Old Postgres (retired)");
        expect(list.labelFor({ ...acme, storage: "gone-pg" })).toBe("gone-pg (not configured)");
    });

    it("never assumes the default storage for a tenant that names none", async () => {
        const { list, repository } = createStorages(firstAnswer);
        await repository.load();

        expect(list.labelFor({ id: "new", isInstalled: false, storage: null })).toBe(
            "Not selected"
        );
        expect(list.labelFor({ id: "acme", isInstalled: true, storage: null })).toBe("");
    });
});

describe("Tenant Manager — root's storage in the sidebar's tenant menu", () => {
    it("shows root's storage when root is the current tenant", async () => {
        const { list, repository, calls } = createStorages(firstAnswer);

        list.initRootStorage("root");
        expect(list.vm.rootStorageLabel).toBeNull();
        await repository.load();

        expect(calls()).toBe(1);
        expect(list.vm.rootStorageLabel).toBe("Default (SQLite)");
    });

    it("follows the storage marked as the default one, whatever its id", async () => {
        const { list, repository } = createStorages({
            storages: [
                { ...firstAnswer.storages[1], id: "eu", label: "Europe" },
                {
                    ...firstAnswer.storages[1],
                    id: "main",
                    label: "Default (Postgres)",
                    isDefault: true
                }
            ]
        });

        list.initRootStorage("root");
        await repository.load();

        expect(list.vm.rootStorageLabel).toBe("Default (Postgres)");
    });

    it("shows nothing when the deploy has one storage", async () => {
        const { list, repository } = createStorages(oneStorage);

        list.initRootStorage("root");
        await repository.load();

        expect(list.vm.rootStorageLabel).toBeNull();
    });

    it("shows nothing, and loads nothing, in a sub-tenant", async () => {
        const { list, repository, calls } = createStorages(firstAnswer);

        list.initRootStorage("acme");

        expect(calls()).toBe(0);
        // Loaded for another reason (the Storage column), still not shown.
        await repository.load();
        expect(list.vm.rootStorageLabel).toBeNull();
    });
});

describe("Tenant Manager — installing a tenant", () => {
    const entry = (entryId: string, values: Record<string, unknown>) =>
        ({
            id: `${entryId}#0001`,
            entryId,
            values: { isInstalled: false, ...values }
        }) as unknown as CmsContentEntry;

    const install = async (tenantId: string, entries: CmsContentEntry[]) => {
        const cache = new ListCache<CmsContentEntry>("entryId");
        cache.setItems(entries);
        const installed: string[] = [];

        const container = new Container();
        container.registerInstance(InstallTenantGateway, {
            installTenant: async (id: string) => {
                installed.push(id);
            }
        });
        container.registerInstance(ContentEntriesCacheProvider, { get: () => cache });
        container.register(InstallRepositoryImpl);

        await container.resolve(InstallTenantRepository).execute(tenantId);
        return { installed, entry: cache.getItem(item => item.entryId === tenantId)! };
    };

    it("shows the installed tenant's storage on its entry", async () => {
        const { installed, entry: acme } = await install("acme", [
            entry("acme", { extensions: { storage: "local-pg" } }),
            entry("other", { extensions: { storage: "default" } })
        ]);

        expect(installed).toEqual(["acme"]);
        expect(acme.values).toMatchObject({
            status: "enabled",
            isInstalled: true,
            extensions: { storage: "local-pg" }
        });
    });

    it("shows a sub-tenant's tenant on its creator's storage", async () => {
        const { entry: child } = await install("client-a-one", [
            entry("client-a", { isInstalled: true, extensions: { storage: "local-pg" } }),
            entry("client-a-one", { parent: "client-a", extensions: { storage: "default" } })
        ]);
        expect(child.values.extensions.storage).toBe("local-pg");
    });

    it("keeps the entry's storage when its creator isn't in the list", async () => {
        const { entry: child } = await install("client-a-one", [
            entry("client-a-one", { parent: "client-a", extensions: { storage: "local-pg" } })
        ]);
        expect(child.values).toMatchObject({
            isInstalled: true,
            extensions: { storage: "local-pg" }
        });
    });

    it("names no storage when the entry names none, as with one storage", async () => {
        const { entry: acme } = await install("acme", [entry("acme", { extensions: {} })]);
        expect(acme.values.isInstalled).toBe(true);
        expect(acme.values.extensions).toEqual({});
    });
});

describe("Tenant Manager — the Tenant form's storage", () => {
    const createTenantForm = () => {
        const container = new Container();
        IdentityContextFeature.register(container);
        FormModelFeature.register(container);
        container.register(TenantStorageFormModifier);

        const form = container.resolve(FormModelFactory).create({
            fields: fields => ({
                name: fields.text(),
                isInstalled: fields.boolean(),
                parent: fields.text(),
                extensions: fields.object().fields(inner => ({ storage: inner.text() }))
            })
        });
        for (const modifier of container.resolveAll(ContentEntryFormModelModifier)) {
            modifier.modifyForm(form, { modelId: TENANT_MODEL_ID } as CmsModel);
        }
        return form;
    };

    it("lets a new tenant's storage be picked, and shows an installed tenant's read-only", () => {
        const form = createTenantForm();
        const storage = form.field("extensions.storage");

        form.setData({ name: "New", isInstalled: false, extensions: { storage: "local-pg" } });
        expect(storage.disabled).toBe(false);

        form.setData({ name: "Acme", isInstalled: true, extensions: { storage: "local-pg" } });
        expect(storage.disabled).toBe(true);
        expect(form.field("name").disabled).toBe(false);
    });

    it("requires a new tenant's storage, and preselects none", async () => {
        const form = createTenantForm();
        const storage = form.field("extensions.storage");
        form.setData({ name: "New", isInstalled: false });

        expect(storage.getValue() ?? null).toBeNull();
        expect(await form.submit()).toBe(false);
        expect(storage.vm.validation).toMatchObject({
            isValid: false,
            message: "Select a storage."
        });

        storage.setValue("local-pg");
        expect(await form.submit()).toMatchObject({ extensions: { storage: "local-pg" } });
    });

    it("doesn't ask for the storage of an installed tenant", async () => {
        const form = createTenantForm();
        form.setData({ name: "Acme", isInstalled: true, extensions: { storage: null } });

        expect(await form.submit()).toBeTruthy();
    });

    it("shows the storage of a sub-tenant's tenant read-only: it's its creator's", async () => {
        const form = createTenantForm();
        form.setData({ name: "Sub", isInstalled: false, parent: "acme", extensions: {} });

        expect(form.field("extensions.storage").disabled).toBe(true);
        expect(await form.submit()).toBeTruthy();
    });
});
