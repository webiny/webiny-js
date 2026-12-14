import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { ListNodeTypesFeature } from "./feature.js";

const withResponse = (respond: () => unknown): Container => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, {
        execute: async () => respond()
    } as unknown as MainGraphQLClient.Interface);
    ListNodeTypesFeature.register(container);
    return container;
};

const execute = (container: Container) => {
    return ListNodeTypesFeature.resolve(container).useCase.execute();
};

describe("ListNodeTypesUseCase", () => {
    it("returns the API's data as an ok Result", async () => {
        const container = withResponse(() => ({
            navigationMenus: {
                listNodeTypes: {
                    data: [
                        {
                            type: "link",
                            label: "Link",
                            group: null,
                            languageAware: false,
                            expands: false,
                            overridableSettings: []
                        }
                    ],
                    error: null
                }
            }
        }));

        const result = await execute(container);

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual([
            {
                type: "link",
                label: "Link",
                group: null,
                languageAware: false,
                expands: false,
                overridableSettings: []
            }
        ]);
    });

    it("fails with the API's code and keeps its data", async () => {
        const data = { originalMessage: "Table is gone." };
        const container = withResponse(() => ({
            navigationMenus: {
                listNodeTypes: {
                    data: null,
                    error: {
                        code: "NavigationMenus/Menu/PersistenceError",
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
        expect(error.is("NavigationMenus/Menu/PersistenceError")).toBe(true);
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

    it("reads the list once for the session", async () => {
        const respond = vi.fn(() => ({
            navigationMenus: {
                listNodeTypes: {
                    data: [
                        {
                            type: "link",
                            label: "Link",
                            group: null,
                            languageAware: false,
                            expands: false,
                            overridableSettings: []
                        }
                    ],
                    error: null
                }
            }
        }));
        const container = withResponse(respond);

        const first = await execute(container);
        const second = await execute(container);

        expect(respond).toHaveBeenCalledTimes(1);
        expect(second.isOk()).toBe(true);
        expect(second.value).toEqual(first.value);
    });

    it("reads the list again after a failed read", async () => {
        const respond = vi
            .fn()
            .mockImplementationOnce(() => {
                throw new Error("Network down");
            })
            .mockImplementation(() => ({
                navigationMenus: {
                    listNodeTypes: {
                        data: [
                            {
                                type: "link",
                                label: "Link",
                                group: null,
                                languageAware: false,
                                expands: false,
                                overridableSettings: []
                            }
                        ],
                        error: null
                    }
                }
            }));
        const container = withResponse(respond);

        const first = await execute(container);
        const second = await execute(container);

        expect(first.isFail()).toBe(true);
        expect(second.isOk()).toBe(true);
        expect(respond).toHaveBeenCalledTimes(2);
    });
});
