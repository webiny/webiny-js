import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/admin";
import { LayoutsRepository } from "../shared/abstractions.js";
import { CreateLayoutUseCase as UseCaseAbstraction } from "./abstractions.js";
import { CreateLayoutUseCase } from "./CreateLayoutUseCase.js";

describe("CreateLayoutUseCase", () => {
    const createUseCase = () => {
        const repository = {
            create: vi.fn(async (data: any) => Result.ok({ id: "new#0001", ...data }))
        };
        const container = new Container();
        container.registerInstance(LayoutsRepository, repository as any);
        container.register(CreateLayoutUseCase);
        return { useCase: container.resolve(UseCaseAbstraction), repository };
    };

    it("sends the title, the slug and the language", async () => {
        const { useCase, repository } = createUseCase();
        await useCase.execute({ title: " Blog ", slug: " blog-post ", language: "en" });
        expect(repository.create).toHaveBeenCalledWith({
            title: "Blog",
            slug: "blog-post",
            language: "en"
        });
    });

    it("leaves out an empty slug, for the API to make one", async () => {
        const { useCase, repository } = createUseCase();
        await useCase.execute({ title: "Blog", slug: "" });
        expect(repository.create).toHaveBeenCalledWith({ title: "Blog", language: null });
    });

    it("fails with a validation error for an empty title, without calling the API", async () => {
        const { useCase, repository } = createUseCase();
        const result = await useCase.execute({ title: "  " });
        expect(result.isFail()).toBe(true);
        expect(result.isFail() && result.error.is("WebsiteBuilder/Layout/ValidationError")).toBe(
            true
        );
        expect(repository.create).not.toHaveBeenCalled();
    });
});
