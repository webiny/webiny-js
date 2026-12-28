import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { SettingPlaceholder } from "~/admin/domain/settings/SettingPlaceholder.js";
import { ListSettingPlaceholdersGateway } from "./abstractions/index.js";
import { ListSettingPlaceholdersRepository as RepositoryAbstraction } from "./abstractions/index.js";
import { ListSettingPlaceholdersRepository } from "./ListSettingPlaceholdersRepository.js";

const placeholders: SettingPlaceholder[] = [
    { key: "slug", label: "Slug", kind: "field", uniquePerEntry: false, warning: null }
];

const createRepository = (execute: ReturnType<typeof vi.fn>): RepositoryAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(ListSettingPlaceholdersGateway, {
        execute
    } as unknown as ListSettingPlaceholdersGateway.Interface);
    container.register(ListSettingPlaceholdersRepository).inSingletonScope();
    return container.resolve(RepositoryAbstraction);
};

describe("ListSettingPlaceholdersRepository", () => {
    it("calls the gateway once for two calls with the same key and context", async () => {
        const execute = vi.fn().mockResolvedValue(placeholders);
        const repository = createRepository(execute);

        const first = await repository.execute("k", { a: 1 });
        const second = await repository.execute("k", { a: 1 });

        expect(execute).toHaveBeenCalledTimes(1);
        expect(first.value).toEqual(placeholders);
        expect(second.value).toEqual(placeholders);
    });

    it("shares one pending call between concurrent callers", async () => {
        const execute = vi.fn().mockResolvedValue(placeholders);
        const repository = createRepository(execute);

        await Promise.all([repository.execute("k", null), repository.execute("k", null)]);

        expect(execute).toHaveBeenCalledTimes(1);
    });

    it("calls the gateway again for another context", async () => {
        const execute = vi.fn().mockResolvedValue(placeholders);
        const repository = createRepository(execute);

        await repository.execute("k", { a: 1 });
        await repository.execute("k", { a: 2 });

        expect(execute).toHaveBeenCalledTimes(2);
    });

    it("does not cache a failure", async () => {
        const execute = vi
            .fn()
            .mockRejectedValueOnce(new GatewayError({ message: "Down" }))
            .mockResolvedValueOnce(placeholders);
        const repository = createRepository(execute);

        const failed = await repository.execute("k", null);
        const retried = await repository.execute("k", null);

        expect(failed.isFail()).toBe(true);
        expect(retried.isOk()).toBe(true);
        expect(execute).toHaveBeenCalledTimes(2);
    });
});
