import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { CreateMenuFeature } from "./feature.js";

const withResponse = (respond: () => unknown): Container => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, {
        execute: async () => respond()
    } as unknown as MainGraphQLClient.Interface);
    CreateMenuFeature.register(container);
    return container;
};

const execute = (container: Container) => {
    return CreateMenuFeature.resolve(container).useCase.execute({
        title: "Main",
        slug: "main",
        language: null
    });
};

describe("CreateMenuUseCase", () => {
    it("returns the API's data as an ok Result", async () => {
        const container = withResponse(() => ({
            navigationMenus: { createMenu: { data: { menu: { menuId: "menu-1" } }, error: null } }
        }));

        const result = await execute(container);

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual("menu-1");
    });

    it("fails with the API's code and keeps its data", async () => {
        const data = { language: "de", menuId: "menu-2" };
        const container = withResponse(() => ({
            navigationMenus: {
                createMenu: {
                    data: null,
                    error: {
                        code: "NavigationMenus/Menu/LanguageTaken",
                        message: "The API refused.",
                        data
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
        expect(error.message).toBe("The API refused.");
        expect(error.is("NavigationMenus/Menu/LanguageTaken")).toBe(true);
        expect(error.data).toEqual(data);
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
});
