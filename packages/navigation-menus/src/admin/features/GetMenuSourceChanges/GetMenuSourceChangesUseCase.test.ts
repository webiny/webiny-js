import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { GetMenuSourceChangesFeature } from "./feature.js";
import type { MenuSourceChange } from "~/admin/domain/MenuSourceChange.js";

const withResponse = (respond: () => unknown): Container => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, {
        execute: async () => respond()
    } as unknown as MainGraphQLClient.Interface);
    GetMenuSourceChangesFeature.register(container);
    return container;
};

const execute = (container: Container) => {
    return GetMenuSourceChangesFeature.resolve(container).useCase.execute("copy-1");
};

const changes: MenuSourceChange[] = [
    {
        kind: "added",
        sourceNodeId: "n1",
        nodeId: null,
        title: "News",
        settings: null,
        fieldLabels: null
    },
    {
        kind: "removed",
        sourceNodeId: "n2",
        nodeId: "c2",
        title: null,
        settings: null,
        fieldLabels: null
    }
];

describe("GetMenuSourceChangesUseCase", () => {
    it("returns the API's data as an ok Result", async () => {
        const container = withResponse(() => ({
            navigationMenus: { getMenuSourceChanges: { data: changes, error: null } }
        }));

        const result = await execute(container);

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual(changes);
    });

    it("fails with the API's code and keeps its data", async () => {
        const container = withResponse(() => ({
            navigationMenus: {
                getMenuSourceChanges: {
                    data: null,
                    error: {
                        code: "NavigationMenus/Menu/NotACopy",
                        message: "Refused.",
                        data: { menuId: "copy-1" }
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
        expect(error.is("NavigationMenus/Menu/NotACopy")).toBe(true);
        expect(error.message).toBe("Refused.");
        expect(error.data).toEqual({ menuId: "copy-1" });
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
