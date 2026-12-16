import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { ListSettingPlaceholdersFeature } from "./feature.js";
import { ListSettingPlaceholdersRepository } from "./ListSettingPlaceholdersRepository.js";

const withResponse = (respond: () => unknown): Container => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, {
        execute: vi.fn(async () => respond())
    } as unknown as MainGraphQLClient.Interface);
    ListSettingPlaceholdersFeature.register(container);
    container.register(ListSettingPlaceholdersRepository).inSingletonScope();
    return container;
};

describe("ListSettingPlaceholdersUseCase", () => {
    it("returns the placeholders as an ok Result", async () => {
        const container = withResponse(() => ({
            navigationMenus: {
                listSettingPlaceholders: {
                    data: [
                        { key: "s", label: "S", kind: "f", uniquePerEntry: true, warning: null }
                    ],
                    error: null
                }
            }
        }));

        const result = await ListSettingPlaceholdersFeature.resolve(container).useCase.execute(
            "k",
            null
        );

        expect(result.value).toEqual([
            { key: "s", label: "S", kind: "f", uniquePerEntry: true, warning: null }
        ]);
    });

    it("fails with a DomainError when the request throws", async () => {
        const container = withResponse(() => {
            throw new Error("Network down");
        });

        const result = await ListSettingPlaceholdersFeature.resolve(container).useCase.execute(
            "k",
            null
        );

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
    });
});
