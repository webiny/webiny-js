import { describe, expect, it } from "vitest";
import { observable, runInAction } from "mobx";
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
import { PER_TENANT_STORAGE_FLAG, TENANT_MODEL_ID } from "~/shared/constants.js";
import { FeatureFlagsService } from "@webiny/app-admin/features/featureFlags/abstractions.js";
import { TenantContext } from "@webiny/app-admin/features/tenancy/abstractions.js";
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

const createStorages = (answers: TenantStoragesData[], { flagOn = true } = {}) => {
    let calls = 0;
    // Observable, like the admin's: the flags can arrive after the header mounts.
    const flags = observable({ perTenantStorage: flagOn });
    const featureFlags = {
        getFlags: () => ({
            isEnabled: (name: string) => name === PER_TENANT_STORAGE_FLAG && flags.perTenantStorage
        }),
        isLoaded: () => true,
        loadFlags: async () => {}
    } as unknown as FeatureFlagsService.Interface;
    const gateway: TenantStoragesGateway.Interface = {
        listStorages: async () => {
            const answer = answers[Math.min(calls, answers.length - 1)];
            calls++;
            return answer;
        }
    };

    const container = new Container();
    container.registerInstance(TenantStoragesGateway, gateway);
    container.registerInstance(FeatureFlagsService, featureFlags);
    container.register(RepositoryImpl).inSingletonScope();
    container.register(ListImpl);

    return {
        list: container.resolve(TenantStorageListPresenter),
        repository: container.resolve(TenantStoragesRepository),
        featureFlags,
        calls: () => calls,
        turnFlagOn: () => runInAction(() => (flags.perTenantStorage = true))
    };
};

describe("Tenant Manager — Storage column", () => {
    it("names each tenant's storage from its entry, and root on the default storage", async () => {
        const { list, repository } = createStorages([firstAnswer]);

        list.init();
        expect(list.labelFor("acme", "local-pg")).toBe("");
        await repository.load();

        expect(list.labelFor("root")).toBe("Default (SQLite)");
        expect(list.labelFor("acme", "local-pg")).toBe("Local Postgres");
        expect(list.labelFor("legacy", "old-pg")).toBe("Old Postgres (retired)");
        expect(list.labelFor("lost", "gone-pg")).toBe("gone-pg (not configured)");
        // No storage on the entry: the default storage.
        expect(list.labelFor("new-one", null)).toBe("Default (SQLite)");
    });
});

describe("Tenant Manager — root's storage in the header's tenant tooltip", () => {
    it("shows root's storage when root is the current tenant", async () => {
        const { list, repository, calls } = createStorages([firstAnswer]);

        list.initRootStorage("root");
        expect(list.vm.rootStorageLabel).toBeNull();
        await repository.load();

        expect(calls()).toBe(1);
        expect(list.vm.rootStorageLabel).toBe("Default (SQLite)");
    });

    it("shows nothing, and loads nothing, in a sub-tenant", async () => {
        const { list, repository, calls } = createStorages([firstAnswer]);

        list.initRootStorage("acme");

        expect(calls()).toBe(0);
        // Loaded for another reason (the Storage column), still not shown.
        await repository.load();
        expect(list.vm.rootStorageLabel).toBeNull();
    });

    it("waits for perTenantStorage, then loads", async () => {
        const { list, repository, calls, turnFlagOn } = createStorages([firstAnswer], {
            flagOn: false
        });

        list.initRootStorage("root");
        expect(calls()).toBe(0);
        expect(list.vm.rootStorageLabel).toBeNull();

        turnFlagOn();
        expect(repository.isLoading()).toBe(true);
        await repository.load();

        expect(calls()).toBe(1);
        expect(list.vm.rootStorageLabel).toBe("Default (SQLite)");
    });
});

describe("Tenant Manager — installing a tenant", () => {
    const entry = (entryId: string, values: Record<string, unknown>) =>
        ({
            id: `${entryId}#0001`,
            entryId,
            values: { isInstalled: false, ...values }
        }) as unknown as CmsContentEntry;

    const install = async (
        tenantId: string,
        entries: CmsContentEntry[],
        { flagOn = true, currentTenant = "root", answer = firstAnswer } = {}
    ) => {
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
        const { repository, featureFlags, calls } = createStorages([answer], { flagOn });
        container.registerInstance(TenantStoragesRepository, repository);
        container.registerInstance(FeatureFlagsService, featureFlags);
        container.registerInstance(TenantContext, {
            getCurrentTenant: () => currentTenant,
            setTenant: () => {},
            onTenantChange: () => () => {}
        });
        container.register(InstallRepositoryImpl);

        await container.resolve(InstallTenantRepository).execute(tenantId);
        return { installed, calls, entry: cache.getItem(item => item.entryId === tenantId)! };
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

    it("shows root's tenant with no storage on the default one", async () => {
        const { calls, entry: acme } = await install("acme", [entry("acme", { extensions: {} })]);
        expect(calls()).toBe(1);
        expect(acme.values.extensions.storage).toBe("default");
    });

    it("shows a sub-tenant's tenant on its creator's storage", async () => {
        const { entry: child } = await install("client-a-one", [
            entry("client-a", { isInstalled: true, extensions: { storage: "local-pg" } }),
            entry("client-a-one", { parent: "client-a", extensions: { storage: "default" } })
        ]);
        expect(child.values.extensions.storage).toBe("local-pg");
    });

    it("keeps the entry's storage when its creator isn't in the list", async () => {
        const { calls, entry: child } = await install("client-a-one", [
            entry("client-a-one", { parent: "client-a", extensions: { storage: "local-pg" } })
        ]);
        expect(calls()).toBe(0);
        expect(child.values.extensions.storage).toBe("local-pg");
    });

    it("doesn't ask for the storages outside root, where the API refuses to list them", async () => {
        const { calls, entry: child } = await install(
            "client-a-one",
            [
                entry("client-a", { isInstalled: true, extensions: {} }),
                entry("client-a-one", { parent: "client-a", extensions: {} })
            ],
            { currentTenant: "client-a" }
        );
        expect(calls()).toBe(0);
        expect(child.values).toMatchObject({ isInstalled: true, extensions: { storage: null } });
    });

    it("shows the picked storage when the default one couldn't be loaded", async () => {
        const { entry: acme } = await install(
            "acme",
            [entry("acme", { extensions: { storage: "local-pg" } })],
            { answer: { storages: [] } }
        );
        expect(acme.values).toMatchObject({
            isInstalled: true,
            extensions: { storage: "local-pg" }
        });
    });

    it("names no storage when none is picked and the default one couldn't be loaded", async () => {
        const { entry: acme } = await install("acme", [entry("acme", { extensions: {} })], {
            answer: { storages: [] }
        });
        expect(acme.values).toMatchObject({ isInstalled: true, extensions: { storage: null } });
    });

    it("leaves the entry's storage alone without perTenantStorage", async () => {
        const { calls, entry: acme } = await install("acme", [entry("acme", { extensions: {} })], {
            flagOn: false
        });
        expect(calls()).toBe(0);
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
