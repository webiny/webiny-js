import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { setupGroupAndModels } from "~tests/testHelpers/setup";
import { useCategoryManageHandler } from "~tests/testHelpers/useCategoryManageHandler";
import { toSlug } from "~/utils/toSlug";
import { useCategoryReadHandler } from "~tests/testHelpers/useCategoryReadHandler";
import { parseIdentifier } from "@webiny/utils";
import type { IManageQueryBaseResponse } from "~tests/testHelpers/types.js";
import type { ICategoryInputValues } from "~tests/testHelpers/category/manage/types.js";
import type { ICategoryResponseValues } from "~tests/testHelpers/category/manage/types.js";

vi.setConfig({
    testTimeout: 100_000
});

type ICategory = IManageQueryBaseResponse<ICategoryResponseValues>;

interface Result {
    category: ICategory;
    revisions: ICategory[];
}

describe("delete multiple entries", () => {
    const manager = useCategoryManageHandler({
        path: "manage"
    });
    const reader = useCategoryReadHandler({
        path: "read"
    });

    beforeEach(async () => [
        await setupGroupAndModels({
            manager,
            models: ["category"]
        })
    ]);

    const createCategory = async (input: ICategoryInputValues & { amount: number }) => {
        const { amount, ...values } = input;
        const [createResponse] = await manager.createCategory({
            variables: {
                data: {
                    values: values
                }
            }
        });
        const category = createResponse.data.createCategory.data!;
        if (!amount) {
            return {
                category,
                revisions: []
            };
        }
        let prev = category;
        const revisions: ICategory[] = [];
        for (let current = 1; current <= amount; current++) {
            await manager.publishCategory({
                variables: {
                    revision: prev.id
                }
            });
            const [createFromResponse] = await manager.createCategoryFrom({
                variables: {
                    revision: prev.id,
                    data: {
                        values: {
                            title: `${values.title} ${current}`,
                            slug: `${values.slug}-${current}`
                        }
                    }
                }
            });
            const revision = createFromResponse.data.createCategoryFrom.data!;
            prev = revision;
            revisions.push(revision);
        }
        return {
            category,
            revisions
        };
    };

    const titles = [
        "Space Exploration",
        "Food Production",
        "Tech Industry",
        "Mental Health",
        "Maritime Industry",
        "Space Industry",
        "Bug Reporting",
        "Car Reviews",
        "Mobile Phone Reviews",
        "Movie Reviews",
        "Book Reviews",
        "Music Reviews",
        "Game Reviews",
        "TV Show Reviews"
    ];

    const createCategories = async () => {
        const results: Result[] = [];
        for (const title of titles) {
            const result = await createCategory({
                amount: 3,
                title,
                slug: toSlug(title)
            });
            results.push(result);
        }
        return results;
    };

    it("should delete all entries with the given IDs", async () => {
        const results = await createCategories();

        const [validateLatestResponse] = await manager.listCategories({
            variables: {
                limit: 100
            }
        });
        expect(validateLatestResponse.data.listCategories.data).toHaveLength(titles.length);
        const [validatePublishedResponse] = await reader.listCategories({
            limit: 100
        });
        expect(validatePublishedResponse.data.listCategories.data).toHaveLength(titles.length);

        const entries = results.map(r => r.category.id);
        /**
         * Let's now delete all the entries.
         */
        const [deleteResponse] = await manager.deleteCategories({
            variables: {
                entries
            }
        });
        /**
         * ... and check that all are deleted (response).
         */
        expect(deleteResponse).toMatchObject({
            data: {
                deleteCategories: {
                    error: null
                }
            }
        });
        expect(deleteResponse.data.deleteCategories.data).toHaveLength(entries.length);

        for (const { id } of deleteResponse.data.deleteCategories.data!) {
            const { id: entryId } = parseIdentifier(id);
            const exists = results.some(result => {
                return entryId === result.category.entryId;
            });
            expect(exists).toBe(true);
        }
        /**
         * Next thing is we will get each of the revisions and check that the API throws not found error.
         * The manage API.
         */
        const revisions = results.map(r => r.revisions).flat();
        for (const revision of revisions) {
            const [result] = await manager.getCategory({
                variables: {
                    revision: revision.id
                }
            });
            expect(result).toMatchObject({
                data: {
                    getCategory: {
                        data: null,
                        error: {
                            code: "Cms/Entry/NotFound",
                            message: expect.any(String)
                        }
                    }
                }
            });
        }

        /**
         * ... then the read API.
         */
        for (const revision of revisions) {
            let [result] = await reader.getCategory({
                where: {
                    id: revision.id
                }
            });
            /**
             * In case of the entry still existing, let's run a check again (Elasticsearch is not realtime).
             */
            if (result.data.getCategory.data) {
                [result] = await reader.getCategory({
                    where: {
                        id: revision.id
                    }
                });
            }

            expect(result).toMatchObject({
                data: {
                    getCategory: {
                        data: null,
                        error: {
                            code: "Cms/Entry/NotFound",
                            message: expect.any(String)
                        }
                    }
                }
            });
        }
        /**
         * Then let's check that nothing is in the latest list.
         */
        const [latestResponse] = await manager.listCategories();
        expect(latestResponse.data.listCategories.data).toHaveLength(0);
        expect(latestResponse.data.listCategories.error).toBeNull();
        /**
         * And finally,  let's check that nothing is in the published list.
         */
        const [publishedResponse] = await reader.listCategories();
        expect(publishedResponse.data.listCategories.data).toHaveLength(0);
        expect(publishedResponse.data.listCategories.error).toBeNull();
    });
});
