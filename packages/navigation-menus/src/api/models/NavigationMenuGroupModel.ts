import { ModelFactory } from "@webiny/api-headless-cms/features/modelBuilder/index.js";
import { NAVIGATION_MENU_GROUP_MODEL_ID } from "~/api/domain/constants.js";
import { MAX_SLUG_LENGTH } from "~/shared/menuSlug.js";
import { MIN_SLUG_LENGTH } from "~/shared/menuSlug.js";
import { SLUG_PATTERN } from "~/shared/menuSlug.js";

class NavigationMenuGroupModelFactory implements ModelFactory.Interface {
    async execute(builder: ModelFactory.Builder) {
        const model = builder
            .private({
                modelId: NAVIGATION_MENU_GROUP_MODEL_ID,
                name: "Navigation Menu Group",
                lifecycleEvents: false
            })
            .tags(["$publishing:false", "$hidden:true"]);

        model.fields(fields => ({
            groupId: fields.text().label("Group ID").required(),
            rootMenuId: fields.text().label("Root Menu ID").required(),
            slug: fields
                .text()
                .label("Slug")
                .required()
                .minLength(
                    MIN_SLUG_LENGTH,
                    `Slug must be at least ${MIN_SLUG_LENGTH} characters long.`
                )
                .maxLength(
                    MAX_SLUG_LENGTH,
                    `Slug must be at most ${MAX_SLUG_LENGTH} characters long.`
                )
                .pattern(
                    SLUG_PATTERN,
                    "",
                    "Slug can only contain lowercase letters, numbers, and hyphens, and must start and end with a letter or number."
                ),
            duplicating: fields.boolean().label("Duplicating"),
            duplicateOf: fields.text().label("Duplicate Of"),
            duplicateTaskId: fields.text().label("Duplicate Task ID")
        }));

        return [model];
    }
}

export const NavigationMenuGroupModel = ModelFactory.createImplementation({
    implementation: NavigationMenuGroupModelFactory,
    dependencies: []
});
