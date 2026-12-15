import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { CreateMenuCopyFeature } from "./feature.js";
import type { MenuWriteResult } from "~/admin/domain/MenuDetails.js";
import type { CreateMenuCopyInput } from "./abstractions/index.js";

const withResponse = (respond: () => unknown): Container => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, {
        execute: async () => respond()
    } as unknown as MainGraphQLClient.Interface);
    CreateMenuCopyFeature.register(container);
    return container;
};

const execute = (container: Container) => {
    return CreateMenuCopyFeature.resolve(container).useCase.execute(input);
};

const input: CreateMenuCopyInput = { menuId: "menu-1", language: "de", syncMode: "draft" };

const writeResult: MenuWriteResult = {
    menu: {
        id: "copy-1#0001",
        menuId: "copy-1",
        version: 1,
        status: "draft",
        locked: false,
        title: "Main de",
        language: "de",
        tree: [],
        settings: { baseUrl: "x" },
        savedOn: "2026-01-02T00:00:00.000Z",
        savedBy: null
    },
    token: {
        systemStamp: "stamp-1",
        savedOn: "2026-01-02T00:00:00.000Z",
        latestRevisionId: "copy-1#0001",
        publishedRevisionId: null
    },
    warnings: [],
    syncModeChanged: null
};

const { warnings: _warnings, ...apiData } = writeResult;

describe("CreateMenuCopyUseCase", () => {
    it("returns the API's data as an ok Result", async () => {
        const container = withResponse(() => ({
            navigationMenus: { createMenuCopy: { data: apiData, error: null } }
        }));

        const result = await execute(container);

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual(writeResult);
    });

    it("fails with the API's code and keeps its data", async () => {
        const container = withResponse(() => ({
            navigationMenus: {
                createMenuCopy: {
                    data: null,
                    error: {
                        code: "NavigationMenus/Menu/LanguageTaken",
                        message: "Refused.",
                        data: { language: "de", menuId: "menu-1" }
                    }
                }
            }
        }));

        const result = await execute(container);

        expect(result.isFail()).toBe(true);
        const error = result.error;
        expect(error).toBeInstanceOf(DomainError);
        const reason = error instanceof DomainError ? error.reason : undefined;
        expect(reason).toBeInstanceOf(GatewayError);
        expect(error.is("NavigationMenus/Menu/LanguageTaken")).toBe(true);
        expect(error.message).toBe("Refused.");
        expect(error.data).toEqual({ language: "de", menuId: "menu-1" });
    });

    it("fails with the default code when the request throws", async () => {
        const container = withResponse(() => {
            throw new Error("Network down");
        });

        const result = await execute(container);

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe(DomainError.DEFAULT_CODE);
        expect(result.error.message).toBe("Network down");
    });

    it("reads LanguageTaken, Duplicating and NotACopy as error.is", async () => {
        for (const code of [
            "NavigationMenus/Menu/LanguageTaken",
            "NavigationMenus/Menu/Duplicating",
            "NavigationMenus/Menu/NotACopy"
        ]) {
            const container = withResponse(() => ({
                navigationMenus: {
                    createMenuCopy: { data: null, error: { code, message: "x", data: null } }
                }
            }));
            const result = await execute(container);
            expect(result.error.is(code)).toBe(true);
        }
    });
});
