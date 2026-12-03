import { describe, it, expect } from "vitest";
import { createCacheKey } from "@webiny/utils";
import { GetModelRepository } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { GetLatestRevisionByEntryIdRepository } from "@webiny/api-headless-cms/features/contentEntry/GetLatestRevisionByEntryId/index.js";
import type { SecurityPermission } from "@webiny/api-core/types/security.js";
import { useHandler } from "~tests/helpers/useHandler.js";
import { NAVIGATION_SETTINGS_MODEL_ID, ENTRY_NOT_FOUND_CODE } from "~/api/domain/constants.js";
import { hashNavigationSettings } from "~/api/domain/NavigationSettings.js";
import { GetNavigationSettingsUseCase } from "~/api/features/GetNavigationSettings/abstractions.js";
import {
    NavigationSettingsAfterUpdateEventHandler,
    UpdateNavigationSettingsUseCase
} from "~/api/features/UpdateNavigationSettings/abstractions.js";

const setup = async (params?: Parameters<typeof useHandler>[0]) => {
    const { container } = await useHandler(params).handle();
    return {
        container,
        get: container.resolve(GetNavigationSettingsUseCase),
        update: container.resolve(UpdateNavigationSettingsUseCase)
    };
};

const hashOf = async (get: GetNavigationSettingsUseCase.Interface): Promise<string> => {
    return (await get.execute()).value!.hash;
};

describe("hashNavigationSettings", () => {
    it("ignores key order and reacts to value changes", () => {
        const a = hashNavigationSettings({ global: { a: 1, b: 2 }, languages: {} });
        const b = hashNavigationSettings({ languages: {}, global: { b: 2, a: 1 } });
        expect(a).toBe(b);
        expect(hashNavigationSettings({ global: { a: 1, b: 3 }, languages: {} })).not.toBe(a);
        expect(hashNavigationSettings({ global: { a: 1, b: 2 }, languages: { de: {} } })).not.toBe(
            a
        );
    });
});

describe("NavigationSettings", () => {
    it("reads empty settings on a fresh tenant without writing", async () => {
        const { container, get } = await setup();
        const result = await get.execute();
        expect(result.isOk()).toBe(true);
        expect(result.value!.settings).toEqual({ global: {}, languages: {} });
        expect(result.value!.hash).toBe(hashNavigationSettings({ global: {}, languages: {} }));

        const model = (
            await container.resolve(GetModelRepository).execute(NAVIGATION_SETTINGS_MODEL_ID)
        ).value!;
        const entry = await container
            .resolve(GetLatestRevisionByEntryIdRepository)
            .execute(model, { id: `${createCacheKey(model.modelId)}#0001` });
        expect(entry.isFail()).toBe(true);
        expect(entry.error!.code).toBe(ENTRY_NOT_FOUND_CODE);
    });

    it("rejects a stale hash and keeps the first change", async () => {
        const { get, update } = await setup();
        const hash = await hashOf(get);

        const a = await update.execute({ hash, languages: { de: { baseUrl: "https://a.de" } } });
        expect(a.isOk()).toBe(true);

        const b = await update.execute({ hash, languages: { fr: { baseUrl: "https://a.fr" } } });
        expect(b.isFail()).toBe(true);
        expect(b.error!.code).toBe("NAVIGATION_SETTINGS_STALE");

        const stored = (await get.execute()).value!;
        expect(stored.settings).toEqual({
            global: {},
            languages: { de: { baseUrl: "https://a.de" } }
        });

        const retry = await update.execute({
            hash: stored.hash,
            languages: { fr: { baseUrl: "https://a.fr" } }
        });
        expect(retry.isOk()).toBe(true);
        expect((await get.execute()).value!.settings.languages).toEqual({
            de: { baseUrl: "https://a.de" },
            fr: { baseUrl: "https://a.fr" }
        });
    });

    it("stores, replaces and removes settings, returning the next hash", async () => {
        const { get, update } = await setup();

        const first = await update.execute({
            hash: await hashOf(get),
            global: { baseUrl: "https://a.com" },
            languages: { de: { baseUrl: "https://a.de" }, fr: { trailingSlash: "add" } }
        });
        expect(first.isOk()).toBe(true);
        const loaded = (await get.execute()).value!;
        expect(loaded.settings).toEqual({
            global: { baseUrl: "https://a.com" },
            languages: { de: { baseUrl: "https://a.de" }, fr: { trailingSlash: "add" } }
        });
        expect(first.value!.settings).toEqual(loaded.settings);
        expect(first.value!.hash).toBe(loaded.hash);

        const second = await update.execute({ hash: loaded.hash, languages: { de: null } });
        expect(second.isOk()).toBe(true);
        const afterRemove = (await get.execute()).value!;
        expect(afterRemove.settings).toEqual({
            global: { baseUrl: "https://a.com" },
            languages: { fr: { trailingSlash: "add" } }
        });
        expect(second.value!.hash).toBe(afterRemove.hash);

        const third = await update.execute({ hash: afterRemove.hash, global: null });
        expect(third.isOk()).toBe(true);
        const afterClear = (await get.execute()).value!;
        expect(afterClear.settings.global).toEqual({});
        expect(third.value!.hash).toBe(afterClear.hash);
    });

    it("rejects invalid values with the key path and stores nothing", async () => {
        const { get, update } = await setup();
        const before = (await get.execute()).value!;

        const result = await update.execute({
            hash: before.hash,
            global: { baseUrl: "ftp://a" }
        });
        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NAVIGATION_MENU_VALIDATION_ERROR");
        const issues = (result.error as any).data.issues as { path: string }[];
        expect(issues.map(issue => issue.path)).toEqual(["global.baseUrl"]);

        expect((await get.execute()).value).toEqual(before);
    });

    it("publishes the after update event", async () => {
        const received: unknown[] = [];
        class Handler implements NavigationSettingsAfterUpdateEventHandler.Interface {
            async handle(event: NavigationSettingsAfterUpdateEventHandler.Event) {
                received.push(event.payload.settings);
            }
        }
        const HandlerImpl = NavigationSettingsAfterUpdateEventHandler.createImplementation({
            implementation: Handler,
            dependencies: []
        });
        const { get, update } = await setup({
            register: container => container.register(HandlerImpl)
        });

        const result = await update.execute({
            hash: await hashOf(get),
            global: { baseUrl: "https://a.com" }
        });
        expect(result.isOk()).toBe(true);
        expect(received).toEqual([result.value!.settings]);
    });

    it("checks permissions", async () => {
        const menuOnly: SecurityPermission[] = [{ name: "navigationMenus.menu", rwd: "rwd" }];
        const none = await setup({ permissions: menuOnly });
        const hash = hashNavigationSettings({ global: {}, languages: {} });
        const getResult = await none.get.execute();
        expect(getResult.isFail()).toBe(true);
        expect(getResult.error!.code).toBe("NAVIGATION_MENU_NOT_AUTHORIZED");
        const updateResult = await none.update.execute({ hash, global: {} });
        expect(updateResult.error!.code).toBe("NAVIGATION_MENU_NOT_AUTHORIZED");

        const readOnly = await setup({
            permissions: [{ name: "navigationMenus.settings", rwd: "r" }]
        });
        expect((await readOnly.get.execute()).isOk()).toBe(true);
        const denied = await readOnly.update.execute({ hash, global: {} });
        expect(denied.isFail()).toBe(true);
        expect(denied.error!.code).toBe("NAVIGATION_MENU_NOT_AUTHORIZED");
    });
});
