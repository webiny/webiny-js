import { describe, expect, it } from "vitest";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { CheckMenuSlugFeature } from "./feature.js";

const withResponse = (respond: () => unknown): Container => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, {
        execute: async () => respond()
    } as unknown as MainGraphQLClient.Interface);
    CheckMenuSlugFeature.register(container);
    return container;
};

const execute = (container: Container) => {
    return CheckMenuSlugFeature.resolve(container).useCase.execute("main");
};

describe("CheckMenuSlugUseCase", () => {
    it("returns the API's data as an ok Result", async () => {
        const container = withResponse(() => ({
            navigationMenus: {
                checkMenuSlug: {
                    data: {
                        available: false,
                        takenBy: { groupId: "g1", rootMenuId: "menu-1", title: "Main menu" }
                    },
                    error: null
                }
            }
        }));

        const result = await execute(container);

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual({ available: false, takenByTitle: "Main menu" });
    });

    it("fails with the API's code and keeps its data", async () => {
        const data = {
            issues: [
                {
                    path: "tree.0.data.title",
                    nodeId: "n1",
                    code: "titleRequired",
                    message: "Title is required."
                }
            ]
        };
        const container = withResponse(() => ({
            navigationMenus: {
                checkMenuSlug: {
                    data: null,
                    error: {
                        code: "NavigationMenus/Menu/ValidationError",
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
        expect((error as DomainError).reason).toBeInstanceOf(GatewayError);
        expect(error.message).toBe("The API refused.");
        expect(error.is("NavigationMenus/Menu/ValidationError")).toBe(true);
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
