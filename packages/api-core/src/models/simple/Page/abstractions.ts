import { Abstraction } from "@webiny/di";
import { createModelSchema } from "~/models/base/ModelBuilder.js";
import type { IModel } from "~/models/base/abstractions.js";
import type { IModelBuilder } from "~/models/base/abstractions.js";
import type { IModelFactory } from "~/models/base/abstractions.js";
import type { IModelInput } from "~/models/base/abstractions.js";

export const PageSchema = createModelSchema(z => ({
    id: z.string(),
    title: z.string(),
    content: z.string(),
    publishedAt: z.date().nullable()
}));

export interface IPageExtensions {}

export interface IPage extends IModel<typeof PageSchema> {
    hasTitle(): boolean;
    cancel(): void;
    bokPavel(): void;
    extensions?: IPageExtensions;
}

export const PageModelFactory = new Abstraction<IModelFactory<IPage>>("PageModelFactory");

export namespace PageModelFactory {
    export type Interface = IModelFactory<IPage>;
    export type CreateInput = IModelInput<IPage>;
}

export const PageModelBuilder = new Abstraction<IModelBuilder<IPage>>("PageModelBuilder");

export namespace PageModelBuilder {
    export type Interface = IModelBuilder<IPage>;
}
