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

/** What `listStorages` answers: the API offers no retired storage, and reads tenants from core. */
const firstAnswer: TenantStoragesData = {
    storages: [
        { id: "default", label: "Default (SQLite)", type: "sqlite", isDefault: true },
        { id: "local-pg", label: "Local Postgres", type: "postgres", isDefault: false }
    ],
    tenants: [
        { tenantId: "root", storageId: "default", storageLabel: "Default (SQLite)" },
        { tenantId: "acme", storageId: "local-pg", storageLabel: "Local Postgres" },
        { tenantId: "legacy", storageId: "old-pg", storageLabel: "Old Postgres (retired)" }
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
    it("preselects the default storage and offers the storages the API lists", async () => {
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
        // An installed tenant on a storage no longer offered keeps its value.
        expect(picker.labelOf("old-pg")).toBe("old-pg");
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
    it("shows each installed tenant's storage from core, and root on the default storage", async () => {
        const { list, repository } = createStorages([firstAnswer]);

        list.init();
        await repository.load();

        expect(list.vm.rootStorageLabel).toBe("Default (SQLite)");
        expect(list.labelFor("root")).toBe("Default (SQLite)");
        // Core wins over what the entry says.
        expect(list.labelFor("acme", "default")).toBe("Local Postgres");
        expect(list.labelFor("legacy")).toBe("Old Postgres (retired)");
    });

    it("shows a tenant that isn't installed yet on the storage its entry chose", async () => {
        const { list, repository } = createStorages([firstAnswer]);

        list.init();
        await repository.load();

        expect(list.labelFor("new-one", "local-pg")).toBe("Local Postgres");
        expect(list.labelFor("new-one", null)).toBe("Default (SQLite)");
    });

    it("shows a tenant's storage from core once it's installed", async () => {
        const installed: TenantStoragesData = {
            ...firstAnswer,
            tenants: [
                ...firstAnswer.tenants,
                { tenantId: "new-one", storageId: "local-pg", storageLabel: "Local Postgres" }
            ]
        };
        const { list, repository } = createStorages([firstAnswer, installed]);

        list.init();
        await repository.load();
        expect(list.vm.storageLabels["new-one"]).toBeUndefined();

        // What the install does once the tenant is installed.
        await repository.reload();

        expect(list.vm.storageLabels["new-one"]).toBe("Local Postgres");
        expect(list.labelFor("new-one", "default")).toBe("Local Postgres");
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
