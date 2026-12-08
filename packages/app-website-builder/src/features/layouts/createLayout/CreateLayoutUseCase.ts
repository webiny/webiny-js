import { Result } from "@webiny/feature/admin";
import { LayoutValidationError } from "~/domain/Layout/errors.js";
import { type CreateLayoutData } from "../shared/abstractions.js";
import { LayoutsRepository } from "../shared/abstractions.js";
import { CreateLayoutUseCase as UseCaseAbstraction } from "./abstractions.js";

class CreateLayoutUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: LayoutsRepository.Interface) {}

    async execute(data: CreateLayoutData): UseCaseAbstraction.Return {
        const title = (data.title ?? "").trim();
        if (!title) {
            return Result.fail(new LayoutValidationError("A layout needs a title."));
        }

        const language = data.language ? data.language.trim() : null;
        // Left out, the API makes the slug from the title.
        const slug = data.slug ? data.slug.trim() : "";

        return this.repository.create({
            title,
            ...(slug ? { slug } : {}),
            language: language || null
        });
    }
}

export const CreateLayoutUseCase = UseCaseAbstraction.createImplementation({
    implementation: CreateLayoutUseCaseImpl,
    dependencies: [LayoutsRepository]
});
