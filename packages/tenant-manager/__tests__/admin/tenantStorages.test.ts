import { describe, expect, it } from "vitest";
import { Container } from "@webiny/di";
import { FormModelFeature } from "@webiny/app-admin/features/formModel/feature.js";
import { IdentityContextFeature } from "@webiny/app-admin/features/security/IdentityContext/feature.js";
import { FormModelFactory } from "@webiny/app-admin/features/formModel/abstractions.js";
import { ContentEntryFormModelModifier } from "@webiny/app-headless-cms/presentation/contentEntries/form/abstractions.js";
import type { CmsModel } from "@webiny/app-headless-cms/types.js";
import {
    StoragePickerPresenter,
    TenantStorageListPresenter,
    TenantStoragesGateway,
    TenantStoragesRepository,
    type TenantStoragesData
} from "~/admin/TenantStorages/abstractions.js";
import { TenantStoragesRepository as RepositoryImpl } from "~/admin/TenantStorages/TenantStoragesRepository.js";
import { StoragePickerPresenter as PickerImpl } from "~/admin/TenantStorages/StoragePickerPresenter.js";
import { TenantStorageListPresenter as ListImpl } from "~/admin/TenantStorages/TenantStorageListPresenter.js";
import { TenantStorageFormModifier } from "~/admin/TenantStorages/TenantStorageFormModifier.js";
import { TENANT_MODEL_ID } from "~/shared/constants.js";
import { ListCache } from "@webiny/app-admin/features/listCache/index.js";
import { ContentEntriesCacheProvider } from "@webiny/app-headless-cms/features/contentEntry/abstractions.js";
import type { CmsContentEntry } from "@webiny/app-headless-cms/types.js";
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
            retired: false
        },
        {
            id: "local-pg",
            label: "Local Postgres",
            type: "postgres",
            isDefault: false,
            retired: false
        },
        {
            id: "old-pg",
            label: "Old Postgres (retired)",
            type: "postgres",
            isDefault: false,
            retired: true
        }
    ]
};

const createStorages = (answers: TenantStoragesData[]) => {
    let calls = 0;
    const gateway: TenantStoragesGateway.Interface = {
        listStorages: async () => {
            const answer = answers[Math.min(calls, answers.length - 1)];
            calls++;
            return answer;
        }
    };

    const container = new Container();
    container.registerInstance(TenantStoragesGateway, gateway);
    container.register(RepositoryImpl).inSingletonScope();
    container.register(PickerImpl);
    container.register(ListImpl);

    return {
        picker: container.resolve(StoragePickerPresenter),
        list: container.resolve(TenantStorageListPresenter),
        repository: container.resolve(TenantStoragesRepository),
        calls: () => calls
    };
};

describe("Tenant Manager — storage picker", () => {
    it("preselects the default storage and offers the storages that aren't retired", async () => {
        const { picker, repository } = createStorages([firstAnswer]);

        picker.init();
        expect(picker.vm.loading).toBe(true);
        await repository.load();

        expect(picker.vm).toEqual({
            loading: false,
            options: [
                { value: "default", label: "Default (SQLite)" },
                { value: "local-pg", label: "Local Postgres" }
            ],
            defaultValue: "default",
            error: null
        });
        // A new entry has no value yet: it shows the default storage.
        expect(picker.labelOf(null)).toBe("Default (SQLite)");
        expect(picker.labelOf("local-pg")).toBe("Local Postgres");
        // An installed tenant on a storage no longer offered keeps its value, still named.
        expect(picker.labelOf("old-pg")).toBe("Old Postgres (retired)");
        expect(picker.labelOf("gone-pg")).toBe("gone-pg");
    });

    it("preselects the default storage only on a field that has none", async () => {
        const { picker, repository } = createStorages([firstAnswer]);

        // Nothing to preselect until the storages are loaded.
        expect(picker.valueToPreselect(null)).toBeNull();
        await repository.load();

        expect(picker.valueToPreselect(null)).toBe("default");
        expect(picker.valueToPreselect("")).toBe("default");
        expect(picker.valueToPreselect("local-pg")).toBeNull();
        expect(picker.valueToPreselect(null, true)).toBeNull();

        expect(picker.selectedValue(null)).toBe("default");
        expect(picker.selectedValue("local-pg")).toBe("local-pg");
    });

    it("offers a field's retired storage alongside the storages a new tenant can go on", async () => {
        const { picker, repository } = createStorages([firstAnswer]);
        await repository.load();

        const offered = [
            { value: "default", label: "Default (SQLite)" },
            { value: "local-pg", label: "Local Postgres" }
        ];
        expect(picker.optionsFor(null)).toEqual(offered);
        expect(picker.optionsFor("local-pg")).toEqual(offered);
        expect(picker.optionsFor("old-pg")).toEqual([
            ...offered,
            { value: "old-pg", label: "Old Postgres (retired)" }
        ]);
    });

    it("loads the storages once for the picker and the list", async () => {
        const { picker, list, repository, calls } = createStorages([firstAnswer]);

        picker.init();
        list.init();
        picker.init();
        await repository.load();

        expect(calls()).toBe(1);
    });

    it("shows why the storages couldn't be loaded", async () => {
        const container = new Container();
        container.registerInstance(TenantStoragesGateway, {
            listStorages: async () => {
                throw new Error(`Choosing a tenant's storage is not enabled (perTenantStorage)!`);
            }
        });
        container.register(RepositoryImpl).inSingletonScope();
        container.register(PickerImpl);
        const picker = container.resolve(StoragePickerPresenter);

        picker.init();
        await container.resolve(TenantStoragesRepository).load();

        expect(picker.vm.error).toBe(
            `Choosing a tenant's storage is not enabled (perTenantStorage)!`
        );
        expect(picker.vm.options).toEqual([]);
    });
});

describe("Tenant Manager — Storage column", () => {
    it("names each tenant's storage from its entry, and root on the default storage", async () => {
        const { list, repository } = createStorages([firstAnswer]);

        list.init();
        expect(list.labelFor("acme", "local-pg")).toBe("");
        await repository.load();

        expect(list.vm.rootStorageLabel).toBe("Default (SQLite)");
        expect(list.labelFor("root")).toBe("Default (SQLite)");
        expect(list.labelFor("acme", "local-pg")).toBe("Local Postgres");
        expect(list.labelFor("legacy", "old-pg")).toBe("Old Postgres (retired)");
        expect(list.labelFor("lost", "gone-pg")).toBe("gone-pg (not configured)");
        // No storage on the entry: the default storage.
        expect(list.labelFor("new-one", null)).toBe("Default (SQLite)");
    });
});

describe("Tenant Manager — installing a tenant", () => {
    const entry = (entryId: string, values: Record<string, unknown>) =>
        ({
            id: `${entryId}#0001`,
            entryId,
            values: { isInstalled: false, ...values }
        }) as unknown as CmsContentEntry;

    const install = async (tenantId: string, entries: CmsContentEntry[], withStorages = true) => {
        const cache = new ListCache<CmsContentEntry>("entryId");
        cache.setItems(entries);
        const installed: string[] = [];

        const container = new Container();
        container.registerInstance(InstallTenantGateway, {
            installTenant: async (id: string) => {
                installed.push(id);
                return true;
            }
        });
        container.registerInstance(ContentEntriesCacheProvider, { get: () => cache });
        if (withStorages) {
            const { repository } = createStorages([firstAnswer]);
            container.registerInstance(TenantStoragesRepository, repository);
        }
        container.register(InstallRepositoryImpl);

        await container.resolve(InstallTenantRepository).execute(tenantId);
        return { installed, entry: cache.getItem(item => item.entryId === tenantId)! };
    };

    it("shows the installed tenant's storage on its entry, without loading the storages again", async () => {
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

    it("shows root's tenant with no storage on the default one", async () => {
        const { entry: acme } = await install("acme", [entry("acme", { extensions: {} })]);
        expect(acme.values.extensions.storage).toBe("default");
    });

    it("shows a sub-tenant's tenant on its creator's storage", async () => {
        const { entry: child } = await install("client-a-one", [
            entry("client-a", { isInstalled: true, extensions: { storage: "local-pg" } }),
            entry("client-a-one", { parent: "client-a", extensions: { storage: "default" } })
        ]);
        expect(child.values.extensions.storage).toBe("local-pg");
    });

    it("leaves the entry's storage alone without the storage picker", async () => {
        const { entry: acme } = await install("acme", [entry("acme", { extensions: {} })], false);
        expect(acme.values).toMatchObject({ isInstalled: true, extensions: {} });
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
});
