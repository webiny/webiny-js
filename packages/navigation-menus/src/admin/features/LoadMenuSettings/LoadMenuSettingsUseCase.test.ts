import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { LoadMenuSettingsFeature } from "./feature.js";

const withResponse = (respond: () => unknown): Container => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, {
        execute: async () => respond()
    } as unknown as MainGraphQLClient.Interface);
    LoadMenuSettingsFeature.register(container);
    return container;
};

describe("LoadMenuSettingsUseCase", () => {
    it("returns the context as an ok Result", async () => {
        const fields = [{ key: "baseUrl", label: "Base URL", group: "URLs", description: null }];
        const container = withResponse(() => ({
            navigationMenus: {
                getMenuEffectiveSettings: {
                    data: { values: [], levels: [{ level: "global", values: { a: 1 } }] },
                    error: null
                },
                listSettingsFields: { data: fields, error: null }
            }
        }));

        const result = await LoadMenuSettingsFeature.resolve(container).useCase.execute("m1");

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual({ levels: [{ level: "global", values: { a: 1 } }], fields });
    });

    it("fails with the default code when the request throws", async () => {
        const container = withResponse(() => {
            throw new Error("Network down");
        });

        const result = await LoadMenuSettingsFeature.resolve(container).useCase.execute("m1");

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe(DomainError.DEFAULT_CODE);
    });
});
