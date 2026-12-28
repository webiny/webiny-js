import { ModelFactory } from "@webiny/api-headless-cms/features/modelBuilder/index.js";

export const PRIVATE_TEST_MODEL_ID = "navCmsPrivateTest";

class PrivateTestModelFactory implements ModelFactory.Interface {
    async execute(builder: ModelFactory.Builder) {
        const model = builder.private({
            modelId: PRIVATE_TEST_MODEL_ID,
            name: "Navigation CMS Private Test"
        });

        model.fields(fields => ({
            title: fields.text().label("Title")
        }));

        return [model];
    }
}

export const PrivateTestModel = ModelFactory.createImplementation({
    implementation: PrivateTestModelFactory,
    dependencies: []
});
