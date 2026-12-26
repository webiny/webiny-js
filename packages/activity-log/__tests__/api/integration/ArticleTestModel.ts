import { ModelFactory } from "@webiny/api-headless-cms/features/modelBuilder/index.js";

export const ARTICLE_TEST_MODEL_ID = "activityLogTestArticle";

/**
 * A public model for the capture integration tests: public because private models are never
 * recorded. Shaped to cover the differ's cases: a scalar, a nested object, and a list of objects.
 */
class ArticleTestModelImpl implements ModelFactory.Interface {
    public async execute(builder: ModelFactory.Builder) {
        return [
            builder
                .public({
                    modelId: ARTICLE_TEST_MODEL_ID,
                    name: "Activity Log Test Article",
                    group: "activityLogTests"
                })
                .fields(fields => ({
                    title: fields.text().label("Title"),
                    author: fields
                        .object()
                        .label("Author")
                        .fields(child => ({
                            name: child.text().label("Name")
                        })),
                    sections: fields
                        .object()
                        .label("Sections")
                        .list()
                        .fields(child => ({
                            heading: child.text().label("Heading")
                        }))
                }))
        ];
    }
}

export const ArticleTestModel = ModelFactory.createImplementation({
    implementation: ArticleTestModelImpl,
    dependencies: []
});
