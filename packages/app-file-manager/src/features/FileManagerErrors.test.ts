import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { Container } from "@webiny/di";
import { ApiError } from "@webiny/sdk";
import { HttpError } from "@webiny/sdk";
import { Result as SdkResult } from "@webiny/sdk";
import { GatewayError } from "@webiny/app/errors/index.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { ApiStreamClient } from "@webiny/app/features/apiStreamClient/index.js";
import { ApiStreamRequestError } from "@webiny/app/features/apiStreamClient/index.js";
import { WebinySdk } from "@webiny/app-admin/features/webinySdk/abstractions.js";
import { FileNotFoundError } from "~/domain/file/errors.js";
import { FileModelNotFoundError } from "~/domain/fileModel/errors.js";
import { FilesListCache } from "./shared/abstractions.js";
import { ListCache } from "./shared/FilesListCache.js";
import { FileFieldsProvider } from "./shared/FileFieldsProvider.js";
import type { FmFile } from "./shared/types.js";
import { GetFileFeature } from "./getFile/feature.js";
import { GetFileUseCase } from "./getFile/abstractions.js";
import { UpdateFileFeature } from "./updateFile/feature.js";
import { UpdateFileUseCase } from "./updateFile/abstractions.js";
import { GetSettingsFeature } from "./settings/feature.js";
import { GetSettingsUseCase } from "./settings/abstractions.js";
import { GetSettingsRepository } from "./settings/abstractions.js";
import { FileModelProviderFeature } from "./fileModel/feature.js";
import { FileModelProvider } from "./fileModel/abstractions.js";
import { ReenrichFileGateway } from "~/modules/AiEnrichment/ReenrichFileGateway.js";
import { ReenrichFileGateway as ReenrichFileGatewayAbstraction } from "~/modules/AiEnrichment/abstractions.js";

/*
 * Failure paths through the real gateways: what the SDK or the GraphQL client answers with becomes a
 * `GatewayError` with the API's own code and data, and the use case returns it as the failed `Result`.
 */

type SdkAnswer = SdkResult<any, any>;

function setupSdk(answer: () => SdkAnswer) {
    const container = new Container();
    const sdk = {
        fileManager: {
            getFile: async () => answer(),
            updateFile: async () => answer()
        }
    } as unknown as WebinySdk.Interface;

    container.registerInstance(WebinySdk, sdk);
    container.registerInstance(FilesListCache, new ListCache<FmFile>());
    container.register(FileFieldsProvider).inSingletonScope();
    GetFileFeature.register(container);
    UpdateFileFeature.register(container);

    return {
        getFile: container.resolve(GetFileUseCase),
        updateFile: container.resolve(UpdateFileUseCase)
    };
}

function setupGraphQL(answer: { fileManager?: Record<string, unknown>; error?: unknown }) {
    const container = new Container();
    const client: MainGraphQLClient.Interface = {
        execute: async () => {
            if (answer.error) {
                throw answer.error;
            }
            return { fileManager: answer.fileManager } as any;
        }
    };
    container.registerInstance(MainGraphQLClient, client);
    GetSettingsFeature.register(container);
    FileModelProviderFeature.register(container);

    return {
        getSettings: container.resolve(GetSettingsUseCase),
        settingsRepository: container.resolve(GetSettingsRepository),
        fileModelProvider: container.resolve(FileModelProvider)
    };
}

describe("File Manager errors", () => {
    it("an API error from the SDK fails with the API's own code", async () => {
        const { getFile } = setupSdk(() =>
            SdkResult.fail(
                new ApiError('File with ID "file-1" not found.', "FileManager/File/NotFoundError")
            )
        );

        const result = await getFile.execute({ id: "file-1" });

        expect(result.isFail()).toBe(true);
        if (result.isFail()) {
            expect(result.error).toBeInstanceOf(DomainError);
            expect((result.error as DomainError).reason).toBeInstanceOf(GatewayError);
            expect(result.error.is("FileManager/File/NotFoundError")).toBe(true);
            expect(result.error.message).toBe('File with ID "file-1" not found.');
        }
    });

    it("an SDK failure that isn't an API error keeps the SDK's code and data", async () => {
        const { updateFile } = setupSdk(() =>
            SdkResult.fail(new HttpError(502, "HTTP error! status: 502"))
        );

        const result = await updateFile.execute({ id: "file-1", data: { name: "a.jpg" } });

        expect(result.isFail()).toBe(true);
        if (result.isFail()) {
            expect(result.error.code).toBe("HTTP_ERROR");
            expect(result.error.data).toEqual({ status: 502 });
        }
    });

    it("an API error without a code fails with the default gateway code", async () => {
        const { getFile } = setupSdk(() => SdkResult.fail(new ApiError("Something broke.")));

        const result = await getFile.execute({ id: "file-1" });

        expect(result.isFail()).toBe(true);
        if (result.isFail()) {
            expect(result.error.code).toBe(DomainError.DEFAULT_CODE);
            expect(result.error.message).toBe("Something broke.");
        }
    });

    it("a file the API doesn't return fails with FileNotFoundError", async () => {
        const { getFile } = setupSdk(() => SdkResult.ok(null));

        const result = await getFile.execute({ id: "file-9" });

        expect(result.isFail()).toBe(true);
        if (result.isFail()) {
            const error = result.error;
            expect(error).toBeInstanceOf(FileNotFoundError);
            expect(error.is("FileManager/File/NotFoundError")).toBe(true);
            if (error.is("FileManager/File/NotFoundError")) {
                expect(error.data.id).toBe("file-9");
            }
            expect(error.is("FileManager/File/NotAuthorizedError")).toBe(false);
        }
    });

    it("a settings error envelope fails with its code and data", async () => {
        const invalidFields = {
            srcPrefix: { code: "invalid_string", message: "Invalid URL.", data: null }
        };
        const { getSettings } = setupGraphQL({
            fileManager: {
                getSettings: {
                    data: null,
                    error: {
                        code: "FileManager/Settings/ValidationError",
                        message: "Validation failed.",
                        data: { invalidFields }
                    }
                }
            }
        });

        const result = await getSettings.execute();

        expect(result.isFail()).toBe(true);
        if (result.isFail()) {
            expect(result.error.code).toBe("FileManager/Settings/ValidationError");
            expect(result.error.message).toBe("Validation failed.");
            expect(result.error.data).toEqual({ invalidFields });
        }
    });

    it("settings the API doesn't return fail with SettingsNotFoundError", async () => {
        const { getSettings, settingsRepository } = setupGraphQL({
            fileManager: { getSettings: { data: null, error: null } }
        });

        const result = await getSettings.execute();

        expect(result.isFail()).toBe(true);
        if (result.isFail()) {
            expect(result.error.is("FileManager/Settings/NotFoundError")).toBe(true);
        }
        expect(settingsRepository.settings).toBeNull();
    });

    it("a client failure with no code fails with the default gateway code", async () => {
        const { getSettings } = setupGraphQL({ error: new Error("Network error: offline") });

        const result = await getSettings.execute();

        expect(result.isFail()).toBe(true);
        if (result.isFail()) {
            expect(result.error.code).toBe(DomainError.DEFAULT_CODE);
            expect(result.error.message).toBe("Network error: offline");
        }
    });

    it("the file model provider rejects with the repository's error", async () => {
        const { fileModelProvider } = setupGraphQL({
            fileManager: { getFileModel: { data: null, error: null } }
        });

        await expect(fileModelProvider.getModel()).rejects.toBeInstanceOf(FileModelNotFoundError);
    });
});

describe("ReenrichFileGateway", () => {
    function setupStream(execute: ApiStreamClient.Interface["execute"]) {
        const container = new Container();
        container.registerInstance(ApiStreamClient, { execute });
        container.register(ReenrichFileGateway);
        return container.resolve(ReenrichFileGatewayAbstraction);
    }

    async function drain(gateway: ReenrichFileGatewayAbstraction.Interface) {
        for await (const event of gateway.execute("file-1")) {
            void event;
        }
    }

    it("a refused stream rejects with a GatewayError that keeps its code and status", async () => {
        const gateway = setupStream(async () => {
            throw new ApiStreamRequestError("Not an image.", 400, "FileManager/File/NotAnImage");
        });

        const error = await drain(gateway).catch(error => error);

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe("FileManager/File/NotAnImage");
        expect(error.message).toBe("Not an image.");
        expect(error.data).toEqual({ statusCode: 400 });
    });

    it("an abort by the caller stays an AbortError", async () => {
        const gateway = setupStream(async () => {
            throw new DOMException("The operation was aborted.", "AbortError");
        });

        const error = await drain(gateway).catch(error => error);

        expect(error).toBeInstanceOf(DOMException);
        expect(error.name).toBe("AbortError");
    });
});
