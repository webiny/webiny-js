import { describe } from "vitest";
import { test } from "vitest";
import { expect } from "vitest";
import type { SecurityPermission } from "@webiny/api-core/types/security.js";
import { GetDecryptedSettingsUseCase } from "~/api/features/GetDecryptedSettings/index.js";
import { useContext } from "~tests/__helpers/useGraphQLHandler.js";
import { useGraphQLHandler } from "~tests/__helpers/useGraphQLHandler.js";
import { TEST_SDK_NAME } from "~tests/__helpers/useGraphQLHandler.js";

const API_KEY = "fake-provider-key-for-tests";

const CONNECTIONS_INPUT = {
    connections: {
        presets: [{ id: "default", name: "Default", sdkName: TEST_SDK_NAME, apiKey: API_KEY }]
    }
};

const NOT_AUTHORIZED = { code: "Security/Identity/NotAuthorized", message: "Not authorized!" };

const WITHOUT_SETTINGS_PERMISSION: Array<[string, SecurityPermission[]]> = [
    ["no permissions", []],
    ["a scoped wildcard", [{ name: "cms.*" }]]
];

const WITH_SETTINGS_PERMISSION: Array<[string, SecurityPermission[]]> = [
    ["aiPowerups.settings", [{ name: "aiPowerups.settings" }]],
    ["aiPowerups.*", [{ name: "aiPowerups.*" }]],
    ["full access", [{ name: "*" }]]
];

describe("AI Power-Ups settings security", () => {
    describe("updateSettings", () => {
        test.each(WITHOUT_SETTINGS_PERMISSION)("is refused with %s", async (_, permissions) => {
            const { updateSettings } = useGraphQLHandler({ permissions });
            const response = await updateSettings(CONNECTIONS_INPUT);
            expect(response.data.aiPowerUps.updateSettings).toEqual({
                data: null,
                error: NOT_AUTHORIZED
            });
        });

        test("is refused for anonymous callers", async () => {
            const { updateSettings } = useGraphQLHandler({ identity: null, permissions: [] });
            const response = await updateSettings(CONNECTIONS_INPUT);
            expect(response.data.aiPowerUps.updateSettings).toEqual({
                data: null,
                error: NOT_AUTHORIZED
            });
        });

        test("does not change the stored settings when refused", async () => {
            const { getSettings } = useGraphQLHandler();
            const before = await getSettings();
            expect(before.data.aiPowerUps.getSettings).toBeTruthy();

            const { updateSettings } = useGraphQLHandler({ permissions: [] });
            const response = await updateSettings(CONNECTIONS_INPUT);
            expect(response.data.aiPowerUps.updateSettings.error).toEqual(NOT_AUTHORIZED);

            const after = await getSettings();
            expect(after.data.aiPowerUps.getSettings).toEqual(before.data.aiPowerUps.getSettings);
        });

        test.each(WITH_SETTINGS_PERMISSION)(
            "passes with %s and masks the stored key",
            async (_, permissions) => {
                const { updateSettings } = useGraphQLHandler({ permissions });
                const response = await updateSettings(CONNECTIONS_INPUT);
                const result = response.data.aiPowerUps.updateSettings;
                expect(result.error).toBeNull();

                const maskedKey = result.data.connections.presets[0].apiKey;
                expect(maskedKey).not.toBe(API_KEY);
                expect(maskedKey.startsWith(API_KEY.slice(0, 8))).toBe(true);
                expect(maskedKey.endsWith(API_KEY.slice(-4))).toBe(true);
            }
        );

        test("keeps the stored key when a later update sends no key", async () => {
            const { updateSettings } = useGraphQLHandler();
            await updateSettings(CONNECTIONS_INPUT);

            const response = await updateSettings({
                connections: {
                    presets: [{ id: "default", name: "Renamed", sdkName: TEST_SDK_NAME }]
                }
            });
            expect(response.data.aiPowerUps.updateSettings.error).toBeNull();

            const context = await useContext();
            const result = await context.container.resolve(GetDecryptedSettingsUseCase).execute();
            expect(result.value.connections.presets[0]).toMatchObject({
                name: "Renamed",
                apiKey: API_KEY
            });
        });
    });

    describe("getSettings", () => {
        test("is refused for anonymous callers", async () => {
            const { getSettings } = useGraphQLHandler({ identity: null, permissions: [] });
            const response = await getSettings();
            expect(response.data.aiPowerUps.getSettings).toBeNull();
            expect(response.errors[0].message).toBe(NOT_AUTHORIZED.message);
        });

        test.each(WITHOUT_SETTINGS_PERMISSION)(
            "hides connection keys but keeps connections with %s",
            async (_, permissions) => {
                const { updateSettings } = useGraphQLHandler();
                const updateResponse = await updateSettings(CONNECTIONS_INPUT);
                expect(updateResponse.data.aiPowerUps.updateSettings.error).toBeNull();

                const { getSettings } = useGraphQLHandler({ permissions });
                const response = await getSettings();
                const preset = response.data.aiPowerUps.getSettings.connections.presets[0];
                expect(preset).toMatchObject({ id: "default", name: "Default", apiKey: null });
            }
        );

        test.each(WITH_SETTINGS_PERMISSION)(
            "returns the masked key with %s",
            async (_, permissions) => {
                const { updateSettings } = useGraphQLHandler();
                await updateSettings(CONNECTIONS_INPUT);

                const { getSettings } = useGraphQLHandler({ permissions });
                const response = await getSettings();
                const preset = response.data.aiPowerUps.getSettings.connections.presets[0];
                expect(preset.apiKey).not.toBeNull();
                expect(preset.apiKey).not.toBe(API_KEY);
            }
        );

        test("never returns the encrypted key", async () => {
            const { updateSettings, getSettings } = useGraphQLHandler();
            await updateSettings(CONNECTIONS_INPUT);

            const response = await getSettings();
            expect(JSON.stringify(response)).not.toContain("apiKeyEncrypted");
        });
    });

    describe("listModels", () => {
        test("is refused for anonymous callers", async () => {
            const { listModels } = useGraphQLHandler({ identity: null, permissions: [] });
            const response = await listModels();
            // `listModels` is non-null, so the error nulls the whole `aiPowerUps` object.
            expect(response.data.aiPowerUps).toBeNull();
            expect(response.errors[0].message).toBe(NOT_AUTHORIZED.message);
        });

        test("passes for logged-in users", async () => {
            const { listModels } = useGraphQLHandler({ permissions: [] });
            const response = await listModels();
            expect(response.data.aiPowerUps.listModels).toEqual([
                { providerId: "test", modelId: "model" }
            ]);
        });
    });

    describe("listCapabilities", () => {
        test("is refused for anonymous callers", async () => {
            const { listCapabilities } = useGraphQLHandler({ identity: null, permissions: [] });
            const response = await listCapabilities();
            expect(response.data.aiPowerUps).toBeNull();
            expect(response.errors[0].message).toBe(NOT_AUTHORIZED.message);
        });

        test("passes for logged-in users", async () => {
            const { listCapabilities } = useGraphQLHandler({ permissions: [] });
            const response = await listCapabilities();
            expect(response.errors).toBeUndefined();
            expect(Array.isArray(response.data.aiPowerUps.listCapabilities)).toBe(true);
        });
    });

    describe("generatePageContent", () => {
        test("is refused for anonymous callers and queues no task", async () => {
            const { generatePageContent, taskService } = useGraphQLHandler({
                identity: null,
                permissions: []
            });
            const response = await generatePageContent();
            // `generatePageContent` is non-null, so the error nulls the whole `aiPowerUps` object.
            expect(response.data.aiPowerUps).toBeNull();
            expect(response.errors[0].message).toBe(NOT_AUTHORIZED.message);
            expect(taskService.triggered).toHaveLength(0);
        });

        test.each<[string, SecurityPermission[]]>([
            ["no permissions", []],
            ["read-only pages", [{ name: "wb.page", rwd: "r" }]],
            ["another app", [{ name: "cms.*" }]]
        ])("is refused with %s and queues no task", async (_, permissions) => {
            const { generatePageContent, taskService } = useGraphQLHandler({ permissions });
            const response = await generatePageContent();
            expect(response.data.aiPowerUps).toBeNull();
            expect(response.errors[0].message).toBe(NOT_AUTHORIZED.message);
            expect(taskService.triggered).toHaveLength(0);
        });

        test.each<[string, SecurityPermission[]]>([
            ["page write", [{ name: "wb.page", rwd: "rw" }]],
            ["page access without rwd", [{ name: "wb.page" }]],
            ["website builder wildcard", [{ name: "wb.*" }]],
            ["full access", [{ name: "*" }]]
        ])("queues a task with %s", async (_, permissions) => {
            const { generatePageContent, taskService } = useGraphQLHandler({ permissions });
            const response = await generatePageContent();
            expect(response.data.aiPowerUps.generatePageContent).toEqual({ id: "task-1" });
            expect(taskService.triggered).toHaveLength(1);
        });

        test("queues a task when the caller can read every additional file", async () => {
            const { generatePageContent, taskService, getFile } = useGraphQLHandler({
                accessibleFileIds: ["file-1", "file-2"]
            });
            const response = await generatePageContent(["file-1", "file-2", "file-1"]);
            expect(response.data.aiPowerUps.generatePageContent).toEqual({ id: "task-1" });
            expect(taskService.triggered).toHaveLength(1);
            expect(getFile.requested).toEqual(["file-1", "file-2"]);
        });

        test("is refused when any additional file can't be read", async () => {
            const { generatePageContent, taskService } = useGraphQLHandler({
                accessibleFileIds: ["file-1"]
            });
            const response = await generatePageContent(["file-1", "other-tenant-file"]);
            expect(response.data.aiPowerUps).toBeNull();
            expect(response.errors[0].message).toBe("Not authorized.");
            expect(taskService.triggered).toHaveLength(0);
        });
    });

    describe("generateEntryContent", () => {
        test("is refused for anonymous callers and queues no task", async () => {
            const { generateEntryContent, taskService } = useGraphQLHandler({
                identity: null,
                permissions: []
            });
            const response = await generateEntryContent();
            expect(response.data.aiPowerUps).toBeNull();
            expect(response.errors[0].message).toBe(NOT_AUTHORIZED.message);
            expect(taskService.triggered).toHaveLength(0);
        });
    });

    describe("GetDecryptedSettingsUseCase", () => {
        test("returns the decrypted key to a logged-in identity without the settings permission", async () => {
            const { updateSettings } = useGraphQLHandler();
            await updateSettings(CONNECTIONS_INPUT);

            const context = await useContext({ permissions: [] });
            const result = await context.container.resolve(GetDecryptedSettingsUseCase).execute();
            expect(result.isOk()).toBe(true);
            expect(result.value.connections.presets[0].apiKey).toBe(API_KEY);
        });

        test("is refused for anonymous callers", async () => {
            const context = await useContext({ identity: null, permissions: [] });
            const result = await context.container.resolve(GetDecryptedSettingsUseCase).execute();
            expect(result.isFail()).toBe(true);
            expect(result.error.code).toBe("Security/Identity/NotAuthorized");
        });
    });
});
