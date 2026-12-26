import { createModelPlugin } from "@webiny/api-headless-cms";
import { model } from "./models.js";

type TestModel = typeof model;

const createVariant = (modelId: string, name: string, pluralApiName: string): TestModel => {
    return { ...model, modelId, name, singularApiName: name.replace(/ /g, ""), pluralApiName };
};

const makePrivate = (input: TestModel): TestModel => {
    return { ...input, isPrivate: true } as TestModel;
};

const makeUnpublishable = (input: TestModel): TestModel => {
    return { ...input, tags: ["$publishing:false"] } as TestModel;
};

const makeSingleton = (input: TestModel): TestModel => {
    return { ...input, tags: ["singleEntry"] } as TestModel;
};

export const createExtraModelPlugins = () => {
    return [
        createModelPlugin(createVariant("article", "Article", "Articles")),
        createModelPlugin(createVariant("book", "Book", "Books")),
        createModelPlugin(createVariant("termEntry", "Glossary", "Glossaries")),
        createModelPlugin(makePrivate(createVariant("secretNote", "Secret Note", "SecretNotes"))),
        createModelPlugin(
            makeUnpublishable(createVariant("siteSetting", "Site Setting", "SiteSettings"))
        ),
        createModelPlugin(
            makeSingleton(createVariant("homeSetting", "Home Setting", "HomeSettings"))
        )
    ];
};
