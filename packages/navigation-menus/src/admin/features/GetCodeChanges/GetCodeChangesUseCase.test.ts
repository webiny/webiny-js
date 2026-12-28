import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GetCodeChangesFeature } from "./feature.js";

const withResponse = (respond: () => unknown): Container => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, {
        execute: async () => respond()
    } as unknown as MainGraphQLClient.Interface);
    GetCodeChangesFeature.register(container);
    return container;
};

const execute = (container: Container) => {
    return GetCodeChangesFeature.resolve(container).useCase.execute();
};

describe("GetCodeChangesUseCase", () => {
    it("returns the API's data as an ok Result", async () => {
        const data = {
            builtMenus: 3,
            outdatedMenus: 1,
            changes: [{ part: "Settings", names: [] }],
            truncated: true
        };
        const container = withResponse(() => ({
            navigationMenus: { getCodeChanges: { data, error: null } }
        }));

        const result = await execute(container);

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual(data);
    });

    it("fails with the API's code and keeps its data", async () => {
        const container = withResponse(() => ({
            navigationMenus: {
                getCodeChanges: {
                    data: null,
                    error: {
                        code: "NavigationMenus/Menu/NotAuthorized",
                        message: "Not authorized!",
                        data: { a: 1 }
                    }
                }
            }
        }));

        const result = await execute(container);

        expect(result.isFail()).toBe(true);
        expect(result.error.is("NavigationMenus/Menu/NotAuthorized")).toBe(true);
        expect(result.error.data).toEqual({ a: 1 });
    });

    it("fails with the default code when the request throws", async () => {
        const container = withResponse(() => {
            throw new Error("Network down");
        });

        const result = await execute(container);

        expect(result.error.code).toBe(DomainError.DEFAULT_CODE);
    });
});
