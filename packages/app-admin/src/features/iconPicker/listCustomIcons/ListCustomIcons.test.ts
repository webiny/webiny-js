import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { ListCustomIconsFeature } from "./feature.js";

const setup = (respond: () => unknown) => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, {
        execute: async () => respond()
    } as unknown as MainGraphQLClient.Interface);
    ListCustomIconsFeature.register(container);
    return ListCustomIconsFeature.resolve(container).useCase;
};

describe("ListCustomIconsUseCase", () => {
    it("lists the icon files as custom icons", async () => {
        const useCase = setup(() => ({
            fileManager: {
                listFiles: {
                    data: [{ name: "star.svg", src: "/files/star.svg", tags: [] }],
                    error: null
                }
            }
        }));

        const result = await useCase.execute();

        expect(result.value).toEqual([
            { type: "custom", name: "star.svg", value: "/files/star.svg" }
        ]);
    });

    it("fails with the API's error, code and data unchanged", async () => {
        const useCase = setup(() => ({
            fileManager: {
                listFiles: {
                    data: null,
                    error: {
                        code: "Security/NotAuthorized",
                        message: "Not authorized!",
                        data: { reason: "fm" }
                    }
                }
            }
        }));

        const result = await useCase.execute();

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBeInstanceOf(GatewayError);
        expect(result.error.is("Security/NotAuthorized")).toBe(true);
        expect(result.error.message).toBe("Not authorized!");
        expect(result.error.data).toEqual({ reason: "fm" });
    });

    it("fails with the default gateway code when the request fails without one", async () => {
        const useCase = setup(() => {
            throw new Error("Network error: Failed to fetch");
        });

        const result = await useCase.execute();

        expect(result.isFail()).toBe(true);
        expect(result.error.is("Core/Error/Unknown")).toBe(true);
        expect(result.error.message).toBe("Network error: Failed to fetch");
    });
});
