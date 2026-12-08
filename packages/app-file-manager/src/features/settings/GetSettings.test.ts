import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { beforeEach } from "vitest";
import type { Mock } from "vitest";
import { Container } from "@webiny/di";
import { GatewayError } from "@webiny/app/errors/index.js";
import { GetSettingsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { GetSettingsRepository as RepositoryAbstraction } from "./abstractions.js";
import { GetSettingsGateway as GatewayAbstraction } from "./abstractions.js";
import { SaveSettingsGateway as SaveGatewayAbstraction } from "./abstractions.js";
import { type IGetSettingsGateway } from "./abstractions.js";
import { type ISaveSettingsGateway } from "./abstractions.js";
import { GetSettingsUseCase } from "./GetSettingsUseCase.js";
import { GetSettingsRepository } from "./GetSettingsRepository.js";
import type { FmSettings } from "../shared/types.js";
import type { FmSettingsInput } from "../shared/types.js";
import { SettingsNotFoundError } from "~/domain/settings/errors.js";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function createSettings(overrides?: Partial<FmSettings>): FmSettings {
    return {
        uploadMinFileSize: "0",
        uploadMaxFileSize: "26214400",
        srcPrefix: "https://cdn.example.com/files/",
        defaultSrcPrefix: "https://api.example.com/files/",
        ...overrides
    };
}

type MockGateway = IGetSettingsGateway & { execute: Mock };

function createMockGateway(settings: FmSettings = createSettings()): MockGateway {
    const execute = vi.fn<() => Promise<FmSettings | null>>();
    execute.mockResolvedValue(settings);
    return { execute };
}

type MockSaveGateway = ISaveSettingsGateway & { execute: Mock };

function createMockSaveGateway(): MockSaveGateway {
    const execute = vi.fn<(data: FmSettingsInput) => Promise<FmSettings | null>>();
    execute.mockImplementation(async (data: FmSettingsInput) => ({
        ...data,
        defaultSrcPrefix: "https://api.example.com/files/"
    }));
    return { execute };
}

function createContainer(
    mockGateway: MockGateway,
    saveGateway: MockSaveGateway = createMockSaveGateway()
) {
    const container = new Container();

    // Register the mock gateway instances.
    container.registerInstance(GatewayAbstraction, mockGateway);
    container.registerInstance(SaveGatewayAbstraction, saveGateway);

    // Register the real repository and use case.
    container.register(GetSettingsRepository).inSingletonScope();
    container.register(GetSettingsUseCase);

    return container;
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("GetSettings Feature", () => {
    let mockGateway: MockGateway;
    let container: Container;

    beforeEach(() => {
        mockGateway = createMockGateway();
        container = createContainer(mockGateway);
    });

    // -----------------------------------------------------------------------
    // UseCase invokes gateway.
    // -----------------------------------------------------------------------

    it("should call gateway to retrieve settings", async () => {
        const useCase = container.resolve(UseCaseAbstraction);

        await useCase.execute();

        expect(mockGateway.execute).toHaveBeenCalledTimes(1);
    });

    // -----------------------------------------------------------------------
    // UseCase returns settings.
    // -----------------------------------------------------------------------

    it("should return settings from the gateway", async () => {
        const settings = createSettings({ srcPrefix: "https://custom.cdn/files/" });
        mockGateway.execute.mockResolvedValue(settings);

        const useCase = container.resolve(UseCaseAbstraction);
        const result = await useCase.execute();

        expect(result.value).toEqual(settings);
    });

    // -----------------------------------------------------------------------
    // Repository caches settings as MobX observable state.
    // -----------------------------------------------------------------------

    it("should cache settings in the repository after fetch", async () => {
        const settings = createSettings();
        mockGateway.execute.mockResolvedValue(settings);

        const repository = container.resolve(RepositoryAbstraction);

        // Initially null.
        expect(repository.settings).toBeNull();

        await repository.execute();

        // Settings should be cached.
        expect(repository.settings).toEqual(settings);
    });

    // -----------------------------------------------------------------------
    // Repository updates cached settings on subsequent calls.
    // -----------------------------------------------------------------------

    it("should update cached settings on subsequent fetches", async () => {
        const initial = createSettings({ uploadMaxFileSize: "26214400" });
        const updated = createSettings({ uploadMaxFileSize: "52428800" });

        mockGateway.execute.mockResolvedValueOnce(initial).mockResolvedValueOnce(updated);

        const repository = container.resolve(RepositoryAbstraction);

        // First fetch.
        await repository.execute();
        expect(repository.settings).toEqual(initial);

        // Second fetch.
        await repository.execute();
        expect(repository.settings).toEqual(updated);
    });

    // -----------------------------------------------------------------------
    // Gateway error propagation.
    // -----------------------------------------------------------------------

    it("should fail with the gateway's error, keeping its code", async () => {
        mockGateway.execute.mockRejectedValue(
            new GatewayError({
                code: "FileManager/Settings/NotAuthorizedError",
                message: "Not authorized."
            })
        );

        const useCase = container.resolve(UseCaseAbstraction);
        const result = await useCase.execute();

        expect(result.isFail()).toBe(true);
        if (result.isFail()) {
            expect(result.error.is("FileManager/Settings/NotAuthorizedError")).toBe(true);
            expect(result.error.message).toBe("Not authorized.");
        }
    });

    it("should fail with SettingsNotFoundError when the API returns no settings", async () => {
        mockGateway.execute.mockResolvedValue(null);

        const useCase = container.resolve(UseCaseAbstraction);
        const result = await useCase.execute();

        expect(result.isFail()).toBe(true);
        if (result.isFail()) {
            expect(result.error).toBeInstanceOf(SettingsNotFoundError);
            expect(result.error.is("FileManager/Settings/NotFoundError")).toBe(true);
        }
    });

    it("should fail a save with the validation error's invalid fields", async () => {
        const invalidFields = {
            uploadMaxFileSize: { code: "too_small", message: "Too small.", data: null }
        };
        const saveGateway = createMockSaveGateway();
        saveGateway.execute.mockRejectedValue(
            new GatewayError({
                code: "FileManager/Settings/ValidationError",
                message: "Validation failed.",
                data: { invalidFields }
            })
        );
        const repository = createContainer(mockGateway, saveGateway).resolve(RepositoryAbstraction);
        const result = await repository.save({
            uploadMinFileSize: "0",
            uploadMaxFileSize: "-1",
            srcPrefix: ""
        });

        expect(result.isFail()).toBe(true);
        if (result.isFail()) {
            const error = result.error;
            expect(error.is("FileManager/Settings/ValidationError")).toBe(true);
            if (error.is("FileManager/Settings/ValidationError")) {
                expect(error.data.invalidFields).toEqual(invalidFields);
            }
        }
        expect(repository.settings).toBeNull();
    });

    // -----------------------------------------------------------------------
    // Repository settings remain null on error.
    // -----------------------------------------------------------------------

    it("should not update cached settings when gateway throws", async () => {
        mockGateway.execute.mockRejectedValue(new Error("Server error"));

        const repository = container.resolve(RepositoryAbstraction);

        const result = await repository.execute();
        expect(result.isFail()).toBe(true);

        // Settings should remain null.
        expect(repository.settings).toBeNull();
    });
});
