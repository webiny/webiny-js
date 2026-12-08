import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { useFruitManageHandler } from "~tests/testHelpers/useFruitManageHandler";
import { setupGroupAndModels } from "~tests/testHelpers/setup";
import { useCategoryManageHandler } from "~tests/testHelpers/useCategoryManageHandler";
import { toSlug } from "~/utils/toSlug";
import type { IManageQueryBaseResponse } from "~tests/testHelpers/types.js";
import type { ICategoryResponseValues } from "~tests/testHelpers/category/manage/types.js";

describe("search", () => {
    const categoryManager = useCategoryManageHandler({
        path: "manage"
    });
    const fruitManager = useFruitManageHandler({
        path: "manage"
    });
    const { createFruit, listFruits } = fruitManager;

    const createFruitRecord = async (values: Record<string, any>) => {
        const [response] = await createFruit({
            data: {
                values
            }
        });

        if (response.data.createFruit.error) {
            console.log(JSON.stringify(response.data.createFruit.error, null, 2));
            throw new Error(response.data.createFruit.error.message);
        }
        return response.data.createFruit.data;
    };

    const createName = (fruit: string): string => {
        return `A ${fruit} a`;
    };

    const createFruits = async (input?: string[]) => {
        const fruits = input || ["strawb-erry", "straw-berry", "strawberry"];

        return Promise.all(
            fruits.map(fruit => {
                return createFruitRecord({
                    name: createName(fruit),
                    date: "2020-12-15",
                    dateTime: new Date("2020-12-15T12:12:21").toISOString(),
                    dateTimeZ: "2020-12-15T14:52:41+01:00",
                    time: "11:39:58",
                    numbers: [5, 6, 7.2, 10.18, 12.05]
                });
            })
        );
    };

    const setupFruits = async (input?: string[]) => {
        await setupGroupAndModels({
            manager: fruitManager,
            models: ["fruit", "category"]
        });
        return createFruits(input);
    };

    it("should find record with dash in the middle of two words", async () => {
        await setupFruits();
        const [response] = await listFruits({
            where: {
                values: {
                    name_contains: "straw-berry"
                }
            }
        });

        expect(response).toMatchObject({
            data: {
                listFruits: {
                    data: [
                        {
                            values: {
                                name: createName("straw-berry")
                            }
                        }
                    ],
                    error: null
                }
            }
        });
    });

    it("should find record with w/ in title", async () => {
        const fruits = {
            apple: "app w/ le",
            banana: "banana w/",
            orange: "w/ orange",
            grape: "gr w/ ape"
        };
        await setupFruits(Object.values(fruits));

        const [initialResponse] = await listFruits({
            sort: ["createdOn_ASC"]
        });
        expect(initialResponse).toMatchObject({
            data: {
                listFruits: {
                    data: expect.any(Array),
                    meta: {
                        totalCount: 4,
                        hasMoreItems: false,
                        cursor: null
                    },
                    error: null
                }
            }
        });
        /**
         * Apple
         */
        const [appleOnEnd] = await listFruits({
            where: {
                values: {
                    name_contains: "app w/"
                }
            }
        });
        expect(appleOnEnd).toMatchObject({
            data: {
                listFruits: {
                    data: [
                        {
                            values: {
                                name: createName(fruits.apple)
                            }
                        }
                    ],
                    meta: {
                        totalCount: 1,
                        hasMoreItems: false,
                        cursor: null
                    },
                    error: null
                }
            }
        });

        const [appleOnStart] = await listFruits({
            where: {
                values: {
                    name_contains: "w/ le"
                }
            }
        });
        expect(appleOnStart).toMatchObject({
            data: {
                listFruits: {
                    data: [
                        {
                            values: {
                                name: createName(fruits.apple)
                            }
                        }
                    ],
                    meta: {
                        totalCount: 1,
                        hasMoreItems: false,
                        cursor: null
                    },
                    error: null
                }
            }
        });

        const [appleInMiddle] = await listFruits({
            where: {
                values: {
                    name_contains: "p w/ l"
                }
            }
        });
        expect(appleInMiddle).toMatchObject({
            data: {
                listFruits: {
                    data: [
                        {
                            values: {
                                name: createName(fruits.apple)
                            }
                        }
                    ],
                    meta: {
                        totalCount: 1,
                        hasMoreItems: false,
                        cursor: null
                    },
                    error: null
                }
            }
        });
        /**
         * Banana
         */
        const [bananaOnEnd] = await listFruits({
            where: {
                values: {
                    name_contains: "ana w/"
                }
            }
        });
        expect(bananaOnEnd).toMatchObject({
            data: {
                listFruits: {
                    data: [
                        {
                            values: {
                                name: createName(fruits.banana)
                            }
                        }
                    ],
                    meta: {
                        totalCount: 1,
                        hasMoreItems: false,
                        cursor: null
                    },
                    error: null
                }
            }
        });

        const [bananaInMiddle] = await listFruits({
            where: {
                values: {
                    name_contains: "banana w/"
                }
            }
        });
        expect(bananaInMiddle).toMatchObject({
            data: {
                listFruits: {
                    data: [
                        {
                            values: {
                                name: createName(fruits.banana)
                            }
                        }
                    ],
                    meta: {
                        totalCount: 1,
                        hasMoreItems: false,
                        cursor: null
                    },
                    error: null
                }
            }
        });
        /**
         * Orange
         */
        const [orangeOnStart] = await listFruits({
            where: {
                values: {
                    name_contains: "w/ ora"
                }
            }
        });
        expect(orangeOnStart).toMatchObject({
            data: {
                listFruits: {
                    data: [
                        {
                            values: {
                                name: createName(fruits.orange)
                            }
                        }
                    ],
                    meta: {
                        totalCount: 1,
                        hasMoreItems: false,
                        cursor: null
                    },
                    error: null
                }
            }
        });

        const [orangeInMiddle] = await listFruits({
            where: {
                values: {
                    name_contains: "w/ orange"
                }
            }
        });
        expect(orangeInMiddle).toMatchObject({
            data: {
                listFruits: {
                    data: [
                        {
                            values: {
                                name: createName(fruits.orange)
                            }
                        }
                    ],
                    meta: {
                        totalCount: 1,
                        hasMoreItems: false,
                        cursor: null
                    },
                    error: null
                }
            }
        });
        /**
         * Grape
         */
        const [grapeOnEnd] = await listFruits({
            where: {
                values: {
                    name_contains: "gr w/"
                }
            }
        });
        expect(grapeOnEnd).toMatchObject({
            data: {
                listFruits: {
                    data: [
                        {
                            values: {
                                name: createName(fruits.grape)
                            }
                        }
                    ],
                    meta: {
                        totalCount: 1,
                        hasMoreItems: false,
                        cursor: null
                    },
                    error: null
                }
            }
        });

        const [grapeOnStart] = await listFruits({
            where: {
                values: {
                    name_contains: "w/ ape"
                }
            }
        });
        expect(grapeOnStart).toMatchObject({
            data: {
                listFruits: {
                    data: [
                        {
                            values: {
                                name: createName(fruits.grape)
                            }
                        }
                    ],
                    meta: {
                        totalCount: 1,
                        hasMoreItems: false,
                        cursor: null
                    },
                    error: null
                }
            }
        });

        const [grapeInMiddle] = await listFruits({
            where: {
                values: {
                    name_contains: "r w/ ap"
                }
            }
        });
        expect(grapeInMiddle).toMatchObject({
            data: {
                listFruits: {
                    data: [
                        {
                            values: {
                                name: createName(fruits.grape)
                            }
                        }
                    ],
                    meta: {
                        totalCount: 1,
                        hasMoreItems: false,
                        cursor: null
                    },
                    error: null
                }
            }
        });
    });

    it("should find a record with special characters in the title", async () => {
        await setupFruits();
        const categories = {
            apple: "A Tasty Fruit: Apple w/ Black Dots?",
            banana: "A Not So Tasty Fruit: Banana w/ Yellow Dots",
            orange: "Awesome Fruit: Orange w/ Leaves",
            grape: "Wine - An Autumn Fruit: Grape w/ Seeds?",
            tangerine: "An Autumn Fruit: Tangerine w/ Seeds?",
            cleaning: "Clean Building Day | The Ultimate Cleaning Trick Tips!",
            car: "2001 CarMaker Car type: SVO Reborn? - Burn Epi. 917"
        };
        const results: IManageQueryBaseResponse<ICategoryResponseValues>[] = [];
        for (const title of Object.values(categories)) {
            const [result] = await categoryManager.createCategory({
                variables: {
                    data: {
                        values: {
                            title,
                            slug: toSlug(title)
                        }
                    }
                }
            });
            const category = result.data?.createCategory?.data;
            const error = result.data?.createCategory?.error;
            if (!category || error) {
                console.log(JSON.stringify(error, null, 2));
                throw new Error(error?.message || "Could not create category.");
            }
            results.push(category);
        }
        expect(results).toHaveLength(Object.values(categories).length);

        const [initialResponse] = await categoryManager.listCategories({
            variables: {
                sort: ["createdOn_ASC"]
            }
        });
        expect(initialResponse).toMatchObject({
            data: {
                listCategories: {
                    data: expect.any(Array),
                    meta: {
                        totalCount: Object.values(categories).length,
                        hasMoreItems: false,
                        cursor: null
                    },
                    error: null
                }
            }
        });

        const [appleListResponse] = await categoryManager.listCategories({
            variables: {
                where: {
                    values: {
                        title_contains: "tasty fruit: apple w/ black dots"
                    }
                }
            }
        });
        expect(appleListResponse).toMatchObject({
            data: {
                listCategories: {
                    data: [
                        {
                            values: {
                                title: categories.apple
                            }
                        }
                    ],
                    meta: {
                        totalCount: 1,
                        hasMoreItems: false,
                        cursor: null
                    },
                    error: null
                }
            }
        });

        const [dotsListResponse] = await categoryManager.listCategories({
            variables: {
                where: {
                    values: {
                        title_contains: "tasty fruit: w/ dots"
                    }
                }
            }
        });
        expect(dotsListResponse).toMatchObject({
            data: {
                listCategories: {
                    data: [
                        {
                            values: {
                                title: categories.banana
                            }
                        },
                        {
                            values: {
                                title: categories.apple
                            }
                        }
                    ],
                    meta: {
                        totalCount: 2,
                        hasMoreItems: false,
                        cursor: null
                    },
                    error: null
                }
            }
        });

        const [questionMarksListResponse] = await categoryManager.listCategories({
            variables: {
                where: {
                    values: {
                        title_contains: "autumn fruit: seeds?"
                    }
                }
            }
        });
        expect(questionMarksListResponse).toMatchObject({
            data: {
                listCategories: {
                    data: [
                        {
                            values: {
                                title: categories.tangerine
                            }
                        },
                        {
                            values: {
                                title: categories.grape
                            }
                        }
                    ],
                    meta: {
                        totalCount: 2,
                        hasMoreItems: false,
                        cursor: null
                    },
                    error: null
                }
            }
        });

        const [cleaningListResponse] = await categoryManager.listCategories({
            variables: {
                where: {
                    values: {
                        title_contains: "Clean Building Day | The Ultimate Cleaning Trick Tips!"
                    }
                }
            }
        });
        expect(cleaningListResponse).toMatchObject({
            data: {
                listCategories: {
                    data: [
                        {
                            values: {
                                title: categories.cleaning
                            }
                        }
                    ],
                    meta: {
                        totalCount: 1,
                        hasMoreItems: false,
                        cursor: null
                    },
                    error: null
                }
            }
        });

        const [carListResponse] = await categoryManager.listCategories({
            variables: {
                where: {
                    values: {
                        title_contains: "2001 CarMaker Car type: SVO Reborn? - Burn Epi. 917"
                    }
                }
            }
        });
        expect(carListResponse).toMatchObject({
            data: {
                listCategories: {
                    data: [
                        {
                            values: {
                                title: categories.car
                            }
                        }
                    ],
                    meta: {
                        totalCount: 1,
                        hasMoreItems: false,
                        cursor: null
                    },
                    error: null
                }
            }
        });
        const [searchFullTextResponse] = await categoryManager.listCategories({
            variables: {
                search: results[0].entryId
            }
        });
        expect(searchFullTextResponse).toMatchObject({
            data: {
                listCategories: {
                    data: [
                        {
                            id: results[0].id,
                            values: {
                                title: results[0].values.title
                            }
                        }
                    ],
                    meta: {
                        totalCount: 1,
                        hasMoreItems: false,
                        cursor: null
                    },
                    error: null
                }
            }
        });
    });
});
