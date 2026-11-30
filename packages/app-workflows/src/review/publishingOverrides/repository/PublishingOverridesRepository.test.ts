import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { GraphQLOperationError } from "@webiny/app/errors/index.js";
import { PublishingOverridesGateway } from "../gateway/abstractions.js";
import { PublishingOverridesRepository as RepositoryAbstraction } from "./abstractions.js";
import { PublishingOverridesRepository } from "./PublishingOverridesRepository.js";

describe("PublishingOverridesRepository", () => {
    const gateway = { list: vi.fn() };
    let repository: RepositoryAbstraction.Interface;

    beforeEach(() => {
        gateway.list.mockReset();
        const container = new Container();
        container.registerInstance(PublishingOverridesGateway, gateway);
        container.register(PublishingOverridesRepository).inSingletonScope();
        repository = container.resolve(RepositoryAbstraction);
    });

    it("loads overrides once and matches namespaces", async () => {
        gateway.list.mockResolvedValue([{ userId: "u1", app: "cms", targets: ["article"] }]);

        expect(repository.canForcePublish("cms.article")).toBe(false);
        await repository.load();
        await repository.load();

        expect(gateway.list).toHaveBeenCalledTimes(1);
        expect(repository.canForcePublish("cms.article")).toBe(true);
        expect(repository.canForcePublish("cms.art")).toBe(false);
        expect(repository.canForcePublish("cms.article2")).toBe(false);
        expect(repository.canForcePublish("wb.page")).toBe(false);
    });

    it("matches every target of the app for a wildcard row, whole app prefix only", async () => {
        gateway.list.mockResolvedValue([{ userId: "u1", app: "cms", targets: ["*"] }]);
        await repository.load();

        expect(repository.canForcePublish("cms.anything")).toBe(true);
        expect(repository.canForcePublish("cmsx.anything")).toBe(false);
        expect(repository.canForcePublish("wb.page")).toBe(false);
    });

    it("shares one request in flight", async () => {
        gateway.list.mockResolvedValue([]);
        await Promise.all([repository.load(), repository.load()]);
        expect(gateway.list).toHaveBeenCalledTimes(1);
    });

    it("cannot force publish after a failed load, and retries on the next load", async () => {
        gateway.list.mockRejectedValueOnce(new GraphQLOperationError({ message: "no" }));
        await expect(repository.load()).resolves.toBeUndefined();
        expect(repository.canForcePublish("cms.article")).toBe(false);

        gateway.list.mockResolvedValue([{ userId: "u1", app: "cms", targets: ["article"] }]);
        await repository.load();
        expect(repository.canForcePublish("cms.article")).toBe(true);
    });
});
