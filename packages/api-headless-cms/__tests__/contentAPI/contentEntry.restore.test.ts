import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { setupGroupAndModels } from "~tests/testHelpers/setup";
import { useCategoryManageHandler } from "~tests/testHelpers/useCategoryManageHandler";
import { useCategoryReadHandler } from "~tests/testHelpers/useCategoryReadHandler";
import { toSlug } from "~/utils/toSlug";
import { ROOT_FOLDER } from "~/constants";
import type { ICategoryInputValues } from "~tests/testHelpers/category/manage/types.js";
import type { ICategoryResponseValues } from "~tests/testHelpers/category/manage/types.js";
import type { IManageQueryBaseResponse } from "~tests/testHelpers/types.js";

vi.setConfig({
    testTimeout: 100_000
});

type ICategory = IManageQueryBaseResponse<ICategoryResponseValues>;

describe("restore entries", () => {
    const manager = useCategoryManageHandler({
        path: "manage"
    });
    const reader = useCategoryReadHandler({
        path: "read"
    });

    const createCategory = async (values: ICategoryInputValues) => {
        const [response] = await manager.createCategory({
            variables: {
                data: {
                    values
                }
            }
        });

        const createdCategory = response.data.createCategory.data!;

        if (response.data.createCategory.error) {
            throw new Error(response.data.createCategory.error.message);
        }

        const [publish] = await manager.publishCategory({
            variables: {
                revision: createdCategory.id
            }
        });
        if (publish.data.publishCategory.error) {
            throw new Error(publish.data.publishCategory.error.message);
        }

        return publish.data.publishCategory.data;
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
        const results: ICategory[] = [];
        for (const title of titles) {
            const result = await createCategory({
                title,
                slug: toSlug(title)
            });
            if (!result) {
                continue;
            }
            results.push(result);
        }

        return results;
    };

    const setupCategories = async () => {
        await setupGroupAndModels({
            manager,
            models: ["category"]
        });
        return await createCategories();
    };

    it("should move an entry to trash bin and then restore it", async () => {
        const categories = await setupCategories();

        const [listManageResponse] = await manager.listCategories();
        expect(listManageResponse.data.listCategories.data).toHaveLength(titles.length);
        const [listReadResponse] = await reader.listCategories();
        expect(listReadResponse.data.listCategories.data).toHaveLength(titles.length);

        const categoryToRestore = categories[0];

        /**
         * Let's move one entry to the trash bin.
         */
        const [deleteResponse] = await manager.deleteCategory({
            variables: {
                revision: categoryToRestore.entryId,
                options: {
                    permanently: false
                }
            }
        });
        expect(deleteResponse).toMatchObject({
            data: {
                deleteCategory: {
                    data: true,
                    error: null
                }
            }
        });

        /**
         * Let's check that has been removed from the list.
         */
        const [listAfterDeleteManageResponse] = await manager.listCategories();
        expect(listAfterDeleteManageResponse.data.listCategories.meta!.totalCount).toBe(
            titles.length - 1
        );
        const [listAfterDeleteReadResponse] = await reader.listCategories();
        expect(listAfterDeleteReadResponse.data.listCategories.data).toHaveLength(
            titles.length - 1
        );

        /**
         * ...and we should not be able to get the entry anymore.
         */
        const [getAfterDeleteManageResponse] = await manager.getCategory({
            variables: {
                revision: categoryToRestore.id
            }
        });
        const [getAfterDeleteReadResponse] = await manager.getCategory({
            variables: {
                revision: categoryToRestore.id
            }
        });
        expect(getAfterDeleteManageResponse).toMatchObject({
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
        expect(getAfterDeleteReadResponse).toMatchObject({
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

        /**
         * Let's list the deleted items found in the bin, via manage endpoint...
         */
        const [listDeletedManageResponse] = await manager.listDeletedCategories();
        expect(listDeletedManageResponse).toEqual({
            data: {
                listDeletedCategories: {
                    data: expect.arrayContaining([
                        expect.objectContaining({
                            entryId: categoryToRestore.entryId,
                            deletedBy: expect.any(Object),
                            deletedOn: expect.any(String)
                        })
                    ]),
                    error: null,
                    meta: {
                        cursor: null,
                        hasMoreItems: false,
                        totalCount: 1
                    }
                }
            }
        });

        /**
         * Let's try to restore an entry from the bin, we should get the success response...
         */
        const [restoreBinItemResponse] = await manager.restoreCategoryFromBin({
            variables: {
                revision: categoryToRestore.entryId
            }
        });

        expect(restoreBinItemResponse).toMatchObject({
            data: {
                restoreCategoryFromBin: {
                    data: {
                        ...categoryToRestore,
                        deletedOn: expect.any(String),
                        deletedBy: {
                            id: "id-12345678",
                            displayName: "John Doe",
                            type: "admin"
                        },
                        restoredOn: expect.any(String),
                        restoredBy: {
                            id: "id-12345678",
                            displayName: "John Doe",
                            type: "admin"
                        }
                    },
                    error: null
                }
            }
        });

        /**
         * ...but, if we try to repeat the operation, it should fail.
         */
        const [restoreAgainBinItemResponse] = await manager.restoreCategoryFromBin({
            variables: {
                revision: categoryToRestore.entryId
            }
        });
        expect(restoreAgainBinItemResponse).toMatchObject({
            data: {
                restoreCategoryFromBin: {
                    data: null,
                    error: {
                        code: "Cms/Entry/NotFound",
                        data: null,
                        message: `Entry "${categoryToRestore.entryId}" was not found!`
                    }
                }
            }
        });

        /**
         * Let's check that has been restored from the trash bin.
         */
        const [listAfterRestoreManageResponse] = await manager.listCategories();
        expect(listAfterRestoreManageResponse.data.listCategories.meta!.totalCount).toBe(
            titles.length
        );
        const [listAfterRestoreReadResponse] = await reader.listCategories();
        expect(listAfterRestoreReadResponse.data.listCategories.data).toHaveLength(titles.length);

        /**
         * ...and we should be able to get the entry.
         */
        const [getAfterRestoreManageResponse] = await manager.getCategory({
            variables: {
                revision: categoryToRestore.id
            }
        });
        const [getAfterRestoreReadResponse] = await manager.getCategory({
            variables: {
                revision: categoryToRestore.id
            }
        });
        expect(getAfterRestoreManageResponse).toMatchObject({
            data: {
                getCategory: {
                    data: {
                        ...categoryToRestore,
                        deletedOn: expect.any(String),
                        deletedBy: {
                            id: "id-12345678",
                            displayName: "John Doe",
                            type: "admin"
                        },
                        restoredOn: expect.any(String),
                        restoredBy: {
                            id: "id-12345678",
                            displayName: "John Doe",
                            type: "admin"
                        }
                    },
                    error: null
                }
            }
        });
        expect(getAfterRestoreReadResponse).toMatchObject({
            data: {
                getCategory: {
                    data: {
                        ...categoryToRestore,
                        deletedOn: expect.any(String),
                        deletedBy: {
                            id: "id-12345678",
                            displayName: "John Doe",
                            type: "admin"
                        },
                        restoredOn: expect.any(String),
                        restoredBy: {
                            id: "id-12345678",
                            displayName: "John Doe",
                            type: "admin"
                        }
                    },
                    error: null
                }
            }
        });

        /**
         * We should NOT be able to restore an entry that has not been moved to the trash bin.
         */
        const [restoreItemNotInTrashResponse] = await manager.restoreCategoryFromBin({
            variables: {
                revision: categoryToRestore.entryId
            }
        });
        expect(restoreItemNotInTrashResponse).toMatchObject({
            data: {
                restoreCategoryFromBin: {
                    data: null,
                    error: {
                        code: "Cms/Entry/NotFound",
                        data: null,
                        message: `Entry "${categoryToRestore.entryId}" was not found!`
                    }
                }
            }
        });
    });

    it("should restore an entry inside the original location", async () => {
        const categories = await setupCategories();

        const [listManageResponse] = await manager.listCategories();
        expect(listManageResponse.data.listCategories.data).toHaveLength(titles.length);

        const categoryToRestore = categories[0];
        const newFolderId = "anotherFolder";

        /**
         * Let's now move the entry into a different folder.
         */
        const [moveResponse] = await manager.moveCategory({
            variables: {
                revision: categoryToRestore.id,
                folderId: newFolderId
            }
        });

        expect(moveResponse).toMatchObject({
            data: {
                moveCategory: {
                    data: true,
                    error: null
                }
            }
        });

        /**
         * ...let's check the new location.
         */
        const [getAfterMoveManageResponse] = await manager.getCategory({
            variables: {
                revision: categoryToRestore.id
            }
        });

        expect(getAfterMoveManageResponse).toMatchObject({
            data: {
                getCategory: {
                    data: {
                        ...categoryToRestore,
                        wbyAco_location: {
                            folderId: newFolderId
                        }
                    },
                    error: null
                }
            }
        });

        /**
         * Let's now move the entry into the bin.
         */
        const [deleteResponse] = await manager.deleteCategory({
            variables: {
                revision: categoryToRestore.entryId,
                options: {
                    permanently: false
                }
            }
        });
        expect(deleteResponse).toMatchObject({
            data: {
                deleteCategory: {
                    data: true,
                    error: null
                }
            }
        });

        /**
         * Let's list the deleted items found in the bin, we should find it inside ROOT_FOLDER
         */
        const [listDeletedManageResponse] = await manager.listDeletedCategories();
        expect(listDeletedManageResponse).toEqual({
            data: {
                listDeletedCategories: {
                    data: expect.arrayContaining([
                        expect.objectContaining({
                            entryId: categoryToRestore.entryId,
                            deletedBy: expect.any(Object),
                            deletedOn: expect.any(String),
                            wbyAco_location: {
                                folderId: ROOT_FOLDER
                            }
                        })
                    ]),
                    error: null,
                    meta: {
                        cursor: null,
                        hasMoreItems: false,
                        totalCount: 1
                    }
                }
            }
        });

        /**
         * Let's try to restore an entry from the bin, we should get it with the original location
         */
        const [restoreBinItemResponse] = await manager.restoreCategoryFromBin({
            variables: {
                revision: categoryToRestore.entryId
            }
        });

        expect(restoreBinItemResponse).toMatchObject({
            data: {
                restoreCategoryFromBin: {
                    data: {
                        ...categoryToRestore,
                        deletedOn: expect.any(String),
                        deletedBy: {
                            id: "id-12345678",
                            displayName: "John Doe",
                            type: "admin"
                        },
                        restoredOn: expect.any(String),
                        restoredBy: {
                            id: "id-12345678",
                            displayName: "John Doe",
                            type: "admin"
                        },
                        wbyAco_location: {
                            folderId: newFolderId
                        }
                    },
                    error: null
                }
            }
        });
    });
});
