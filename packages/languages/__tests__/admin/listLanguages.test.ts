// @vitest-environment jsdom
import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/feature/admin";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { ListLanguagesFeature } from "~/admin/features/listLanguages/feature.js";

const createFeature = (respond: () => unknown) => {
    const execute = vi.fn(async () => respond());
    const container = new Container();
    container.registerInstance(MainGraphQLClient, {
        execute
    } as unknown as MainGraphQLClient.Interface);
    ListLanguagesFeature.register(container);
    return { ...ListLanguagesFeature.resolve(container), execute };
};

const languages = [
    { id: "2", code: "hr", name: "Croatian", isDefault: false, enabled: true },
    { id: "1", code: "en", name: "English", isDefault: true, enabled: true }
];

describe("ListLanguages", () => {
    it("returns the languages sorted by name and caches them", async () => {
        const { useCase, repository, execute } = createFeature(() => ({
            languages: { listLanguages: { data: [...languages].reverse(), error: null } }
        }));

        const result = await useCase.execute();

        expect(result.isOk()).toBe(true);
        expect(result.value.map(language => language.code)).toEqual(["hr", "en"]);
        expect(repository.getLanguages()).toHaveLength(2);

        // A second call reads the cache.
        const again = await useCase.execute();
        expect(again.value).toHaveLength(2);
        expect(execute).toHaveBeenCalledTimes(1);
    });

    it("fails with the API's error, code and data unchanged, and caches nothing", async () => {
        const { useCase, repository } = createFeature(() => ({
            languages: {
                listLanguages: {
                    data: null,
                    error: {
                        code: "Languages/Language/PersistenceError",
                        message: "Languages storage is unavailable.",
                        data: { table: "languages" }
                    }
                }
            }
        }));

        const result = await useCase.execute();

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBeInstanceOf(GatewayError);
        expect(result.error.is("Languages/Language/PersistenceError")).toBe(true);
        expect(result.error.message).toBe("Languages storage is unavailable.");
        expect(result.error.data).toEqual({ table: "languages" });
        expect(repository.getLanguages()).toEqual([]);
    });

    it("tries the API again after a failure", async () => {
        let fail = true;
        const { useCase, execute } = createFeature(() => {
            if (fail) {
                fail = false;
                throw new Error("Network error: offline");
            }
            return { languages: { listLanguages: { data: languages, error: null } } };
        });

        const first = await useCase.execute();
        expect(first.isFail()).toBe(true);
        expect(first.error.is("Core/Error/Unknown")).toBe(true);
        expect(first.error.message).toBe("Network error: offline");

        const second = await useCase.execute();
        expect(second.isOk()).toBe(true);
        expect(second.value).toHaveLength(2);
        expect(execute).toHaveBeenCalledTimes(2);
    });
});
