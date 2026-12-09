import {
    ListLatestEntriesUseCase,
    ListPublishedEntriesUseCase
} from "~/features/contentEntry/ListEntries/index.js";
import { CreateEntryUseCase } from "~/features/contentEntry/CreateEntry/index.js";
import { GetEntryByIdUseCase } from "~/features/contentEntry/GetEntryById/index.js";
import { GetModelUseCase } from "~/features/contentModel/GetModel/index.js";
import { PublishEntryUseCase } from "~/features/contentEntry/PublishEntry/index.js";
import { beforeEach, describe, expect, it } from "vitest";
import { createAuthorWithSearchableJsonContextHandler } from "~tests/__helpers/handler/authorWithSearchableJson/context.js";
import type { IAuthorWithSearchableJsonCmsEntryValues } from "~tests/__helpers/models/authorWithSearchableJson.js";
import { AUTHOR_WITH_SEARCHABLE_JSON_MODEL_ID } from "~tests/__helpers/models/authorWithSearchableJson.js";
import type { CmsContext, CmsEntry, CmsModel } from "~/types/index.js";
import { useAuthorWithSearchableJsonReader } from "~tests/__helpers/handler/authorWithSearchableJson/reader";
import { createDefaultGroup } from "~tests/__helpers/groups/defaultGroup.js";
import { createAuthorWithSearchableJson } from "~tests/__helpers/models/authorWithSearchableJson.js";
import { ValueFilter } from "@webiny/db-utils/valueFilter/abstractions/ValueFilter.js";
import type { Container } from "@webiny/di";

class IsFilterImpl implements ValueFilter.Interface {
    public readonly operation = "is";

    public is(operation: string): boolean {
        return this.operation === operation;
    }

    public canUse(): boolean {
        return true;
    }

    public matches(): ValueFilter.Result {
        return true;
    }
}

const IsFilter = ValueFilter.createImplementation({
    implementation: IsFilterImpl,
    dependencies: []
});

/*
 * The ValueFilter registry applies to the in-memory storages (DynamoDB, SQL). OpenSearch builds
 * queries without it, so a key ending in a custom operator name is covered by the ddb-es unit test.
 */
const registerIsFilter = (container: Container) => {
    container.register(IsFilter);
};

describe("searchable-json field - read - author", () => {
    const reader = useAuthorWithSearchableJsonReader();
    const readerWithCustomOperator = useAuthorWithSearchableJsonReader({
        plugins: [createDefaultGroup(), createAuthorWithSearchableJson(), registerIsFilter]
    });

    const values: IAuthorWithSearchableJsonCmsEntryValues = Object.freeze({
        name: "John Doe",
        info: {
            age: 30,
            nickname: "Johnny",
            first_name: "John",
            price_in: 5,
            title_is: "Mr",
            discount: "50%_off*?\\",
            hobbies: ["reading", "gaming"],
            address: {
                street: "123 Main St",
                city: "Anytown",
                country: "Country"
            }
        }
    });

    let context: CmsContext;
    let model: CmsModel;
    let entry: CmsEntry<IAuthorWithSearchableJsonCmsEntryValues>;
    /**
     *
     */
    beforeEach(async () => {
        const contextHandler = createAuthorWithSearchableJsonContextHandler();
        context = await contextHandler.handler();

        model = (
            await context.container
                .resolve(GetModelUseCase)
                .execute(AUTHOR_WITH_SEARCHABLE_JSON_MODEL_ID)
        ).value;

        const createdEntry = (
            await context.container
                .resolve(CreateEntryUseCase)
                .execute<IAuthorWithSearchableJsonCmsEntryValues>(model, {
                    values
                })
        ).value;
        entry = (
            await context.container
                .resolve(PublishEntryUseCase)
                .execute<IAuthorWithSearchableJsonCmsEntryValues>(model, createdEntry.id)
        ).value;
    });

    it("should have an entry with searchable-json field", async () => {
        expect(entry).toMatchObject({
            id: expect.stringMatching(/^([a-zA-Z0-9]+)#0001$/),
            values
        });
        expect(entry.values).toEqual(values);

        const getEntryResult = (
            await context.container.resolve(GetEntryByIdUseCase).execute(model, entry.id)
        ).value;
        expect(getEntryResult).toMatchObject({
            id: entry.id,
            values
        });

        const listLatestEntriesResult = (
            await context.container.resolve(ListLatestEntriesUseCase).execute(model)
        ).value.entries;
        expect(listLatestEntriesResult[0]).toMatchObject({
            id: entry.id,
            values
        });

        const listPublishedEntriesResult = (
            await context.container.resolve(ListPublishedEntriesUseCase).execute(model)
        ).value.entries;
        expect(listPublishedEntriesResult[0]).toMatchObject({
            id: entry.id,
            values
        });
    });

    /**
     * Unknown
     */
    it("should find nothing because subfield does not exist", async () => {
        const [searchUnknownResult] = await reader.listAuthors({
            where: {
                values: {
                    info: {
                        unknownId: "value"
                    }
                }
            }
        });
        expect(searchUnknownResult.errors).toBeUndefined();
        expect(searchUnknownResult.data.content.data).toHaveLength(0);
    });

    it("should find entry because subfield does not exist - negate", async () => {
        const [searchUnknownNotResult] = await reader.listAuthors({
            where: {
                values: {
                    info: {
                        unknownId_not: "value"
                    }
                }
            }
        });
        expect(searchUnknownNotResult.data.content.data).toHaveLength(1);
        expect(searchUnknownNotResult.data.content.data[0].values.name).toBe("John Doe");
    });
    /**
     * Name
     */
    it("should use name to search for an entry - equal", async () => {
        const [searchNameResult] = await reader.listAuthors({
            where: {
                values: {
                    name: "John Doe"
                }
            }
        });
        expect(searchNameResult.data.content.data).toHaveLength(1);
        expect(searchNameResult.data.content.data[0].values.name).toBe("John Doe");

        const [searchNameFailResult] = await reader.listAuthors({
            where: {
                values: {
                    name: "Jane Doe"
                }
            }
        });
        expect(searchNameFailResult.data.content.data).toHaveLength(0);
    });

    it("should use name to search for an entry - not_equal", async () => {
        const [searchNameFailResult] = await reader.listAuthors({
            where: {
                values: {
                    name_not: "John Doe"
                }
            }
        });
        expect(searchNameFailResult.data.content.data).toHaveLength(0);

        const [searchNameResult] = await reader.listAuthors({
            where: {
                values: {
                    name_not: "Jane Doe"
                }
            }
        });
        expect(searchNameResult.data.content.data).toHaveLength(1);
        expect(searchNameResult.data.content.data[0].values.name).toBe("John Doe");
    });

    it("should use name to search for an entry - contains", async () => {
        const [searchNameResult] = await reader.listAuthors({
            where: {
                values: {
                    name_contains: "John"
                }
            }
        });
        expect(searchNameResult.data.content.data).toHaveLength(1);
        expect(searchNameResult.data.content.data[0].values.name).toBe("John Doe");

        const [searchNameFailResult] = await reader.listAuthors({
            where: {
                values: {
                    name_contains: "Jane"
                }
            }
        });
        expect(searchNameFailResult.data.content.data).toHaveLength(0);
    });

    it("should use name to search for an entry - not_contains", async () => {
        const [searchNameFailResult] = await reader.listAuthors({
            where: {
                values: {
                    name_not_contains: "John"
                }
            }
        });
        expect(searchNameFailResult.data.content.data).toHaveLength(0);

        const [searchNameResult] = await reader.listAuthors({
            where: {
                values: {
                    name_not_contains: "Jane"
                }
            }
        });
        expect(searchNameResult.data.content.data).toHaveLength(1);
        expect(searchNameResult.data.content.data[0].values.name).toBe("John Doe");
    });
    /**
     * Info.Age
     */

    it("should use info.age to search for an entry - equal", async () => {
        const [searchAgeResult] = await reader.listAuthors({
            where: {
                values: {
                    info: {
                        age: 30
                    }
                }
            }
        });
        expect(searchAgeResult.data.content.data).toHaveLength(1);
        expect(searchAgeResult.data.content.data[0].values.name).toBe("John Doe");

        const [searchAgeFailResult] = await reader.listAuthors({
            where: {
                values: {
                    info: {
                        age: 31
                    }
                }
            }
        });
        expect(searchAgeFailResult.data.content.data).toHaveLength(0);
    });

    it("should use info.age to search for an entry - not_equal", async () => {
        const [searchAgeFailResult] = await reader.listAuthors({
            where: {
                values: {
                    info: {
                        age_not: 30
                    }
                }
            }
        });
        expect(searchAgeFailResult.data.content.data).toHaveLength(0);

        const [searchAgeResult] = await reader.listAuthors({
            where: {
                values: {
                    info: {
                        age_not: 31
                    }
                }
            }
        });

        expect(searchAgeResult.data.content.data).toHaveLength(1);
        expect(searchAgeResult.data.content.data[0].values.name).toBe("John Doe");
    });

    it("should use info.age to search for an entry - gte", async () => {
        const [searchAgeResult] = await reader.listAuthors({
            where: {
                values: {
                    info: {
                        age_gte: 30
                    }
                }
            }
        });
        expect(searchAgeResult.data.content.data).toHaveLength(1);
        expect(searchAgeResult.data.content.data[0].values.name).toBe("John Doe");

        const [searchAgeFailResult] = await reader.listAuthors({
            where: {
                values: {
                    info: {
                        age_gte: 31
                    }
                }
            }
        });
        expect(searchAgeFailResult.data.content.data).toHaveLength(0);
    });

    it("should use info.age to search for an entry - lte", async () => {
        const [searchAgeResult] = await reader.listAuthors({
            where: {
                values: {
                    info: {
                        age_lte: 30
                    }
                }
            }
        });
        expect(searchAgeResult.data.content.data).toHaveLength(1);
        expect(searchAgeResult.data.content.data[0].values.name).toBe("John Doe");

        const [searchAgeFailResult] = await reader.listAuthors({
            where: {
                values: {
                    info: {
                        age_lte: 29
                    }
                }
            }
        });
        expect(searchAgeFailResult.data.content.data).toHaveLength(0);
    });
    /**
     * Info.Hobbies
     */
    it("should use info.hobbies to search for an entry - equal", async () => {
        const [searchHobbiesResult] = await reader.listAuthors({
            where: {
                values: {
                    info: {
                        hobbies: "reading"
                    }
                }
            }
        });
        expect(searchHobbiesResult.data.content.data).toHaveLength(1);
        expect(searchHobbiesResult.data.content.data[0].values.name).toBe("John Doe");

        const [searchHobbiesFailResult] = await reader.listAuthors({
            where: {
                values: {
                    info: {
                        hobbies: "swimming"
                    }
                }
            }
        });
        expect(searchHobbiesFailResult.data.content.data).toHaveLength(0);
    });
    /**
     * Info.Address.Street
     */
    it("should use info.address.street to search for an entry - equal", async () => {
        const [searchStreetResult] = await reader.listAuthors({
            where: {
                values: {
                    info: {
                        address: {
                            street: "123 Main St"
                        }
                    }
                }
            }
        });
        expect(searchStreetResult.data.content.data).toHaveLength(1);
        expect(searchStreetResult.data.content.data[0].values.name).toBe("John Doe");

        const [searchStreetFailResult] = await reader.listAuthors({
            where: {
                values: {
                    info: {
                        address: {
                            street: "456 Elm St"
                        }
                    }
                }
            }
        });
        expect(searchStreetFailResult.data.content.data).toHaveLength(0);
    });

    it("should use info.address.street to search for an entry - not_equal", async () => {
        const [searchStreetFailResult] = await reader.listAuthors({
            where: {
                values: {
                    info: {
                        address: {
                            street_not: "123 Main St"
                        }
                    }
                }
            }
        });
        expect(searchStreetFailResult.data.content.data).toHaveLength(0);

        const [searchStreetResult] = await reader.listAuthors({
            where: {
                values: {
                    info: {
                        address: {
                            street_not: "456 Elm St"
                        }
                    }
                }
            }
        });
        expect(searchStreetResult.data.content.data).toHaveLength(1);
        expect(searchStreetResult.data.content.data[0].values.name).toBe("John Doe");
    });

    it("should use info.address.street to search for an entry - contains", async () => {
        const [searchStreetResult] = await reader.listAuthors({
            where: {
                values: {
                    info: {
                        address: {
                            street_contains: "Main"
                        }
                    }
                }
            }
        });
        expect(searchStreetResult.data.content.data).toHaveLength(1);
        expect(searchStreetResult.data.content.data[0].values.name).toBe("John Doe");

        const [searchStreetFailResult] = await reader.listAuthors({
            where: {
                values: {
                    info: {
                        address: {
                            street_contains: "Elm"
                        }
                    }
                }
            }
        });
        expect(searchStreetFailResult.data.content.data).toHaveLength(0);
    });

    it("should use info.address.street to search for an entry - not_contains", async () => {
        const [searchStreetFailResult] = await reader.listAuthors({
            where: {
                values: {
                    info: {
                        address: {
                            street_not_contains: "Main"
                        }
                    }
                }
            }
        });
        expect(searchStreetFailResult.data.content.data).toHaveLength(0);

        const [searchStreetResult] = await reader.listAuthors({
            where: {
                values: {
                    info: {
                        address: {
                            street_not_contains: "Elm"
                        }
                    }
                }
            }
        });
        expect(searchStreetResult.data.content.data).toHaveLength(1);
        expect(searchStreetResult.data.content.data[0].values.name).toBe("John Doe");
    });

    /**
     * Operators on inner keys
     */
    const listByInfo = async (info: Record<string, any>) => {
        const [result] = await reader.listAuthors({ where: { values: { info } } });
        expect(result.errors).toBeUndefined();
        return result.data.content.data;
    };

    it("should use info.nickname to search for an entry - contains", async () => {
        expect(await listByInfo({ nickname_contains: "ohn" })).toHaveLength(1);
        expect(await listByInfo({ nickname_contains: "zzz" })).toHaveLength(0);
    });

    it("should use info.nickname to search for an entry - startsWith", async () => {
        expect(await listByInfo({ nickname_startsWith: "John" })).toHaveLength(1);
        expect(await listByInfo({ nickname_startsWith: "ohn" })).toHaveLength(0);
    });

    it("should use info.nickname to search for an entry - not_contains", async () => {
        expect(await listByInfo({ nickname_not_contains: "x" })).toHaveLength(1);
        expect(await listByInfo({ nickname_not_contains: "ohn" })).toHaveLength(0);
    });

    it("should use info.address.street to search for an entry - startsWith", async () => {
        expect(await listByInfo({ address: { street_startsWith: "123" } })).toHaveLength(1);
        expect(await listByInfo({ address: { street_startsWith: "456" } })).toHaveLength(0);
    });

    it("should use info.address.city to search for an entry - contains", async () => {
        expect(await listByInfo({ address: { city_contains: "Any" } })).toHaveLength(1);
        expect(await listByInfo({ address: { city_contains: "Nowhere" } })).toHaveLength(0);
    });

    it("should use info.age to search for an entry - in", async () => {
        expect(await listByInfo({ age_in: [30] })).toHaveLength(1);
        expect(await listByInfo({ age_in: [31] })).toHaveLength(0);
    });

    /**
     * Searchable JSON conditions behave the same on every storage
     */
    const listByInfoWith = async (
        listReader: typeof reader,
        info: Record<string, any>
    ): Promise<any[]> => {
        const [result] = await listReader.listAuthors({ where: { values: { info } } });
        expect(result.errors).toBeUndefined();
        return result.data.content.data;
    };

    const listLatestError = async (where: Record<string, any>): Promise<string> => {
        const result = await context.container
            .resolve(ListLatestEntriesUseCase)
            .execute(model, { where });
        expect(result.isFail()).toBe(true);
        return `${result.error.code}: ${result.error.message}`;
    };

    it("should read a key with an underscore as one key", async () => {
        expect(await listByInfo({ first_name: "John" })).toHaveLength(1);
        expect(await listByInfo({ first_name: "Jane" })).toHaveLength(0);
    });

    it("should read a key with an unknown suffix as an equality on the whole key", async () => {
        expect(await listByInfo({ nickname_foo: "Johnny" })).toHaveLength(0);
        expect(await listByInfo({ title_is: "Mr" })).toHaveLength(1);
        expect(await listByInfo({ title_is: "Ms" })).toHaveLength(0);
    });

    it("should keep a registered custom operator out of the key suffix", async () => {
        expect(await listByInfoWith(readerWithCustomOperator, { title_is: "Mr" })).toHaveLength(1);
        expect(await listByInfoWith(readerWithCustomOperator, { title_is: "Ms" })).toHaveLength(0);
    });

    it("should combine the leaves of one object with AND", async () => {
        expect(await listByInfo({ nickname_contains: "ohn", age_gte: 31 })).toHaveLength(0);
        expect(await listByInfo({ nickname_contains: "ohn", age_gte: 30 })).toHaveLength(1);
    });

    it("should read a dotted key as a nested path", async () => {
        expect(await listByInfo({ "address.street_startsWith": "123" })).toHaveLength(1);
        expect(await listByInfo({ "address.street_startsWith": "456" })).toHaveLength(0);
    });

    it("should negate every operator", async () => {
        expect(await listByInfo({ age_not_in: [30] })).toHaveLength(0);
        expect(await listByInfo({ age_not_in: [31] })).toHaveLength(1);
        expect(await listByInfo({ nickname_not_startsWith: "John" })).toHaveLength(0);
        expect(await listByInfo({ nickname_not_startsWith: "ohn" })).toHaveLength(1);
        expect(await listByInfo({ age_not_gte: 31 })).toHaveLength(1);
        expect(await listByInfo({ age_not_gte: 30 })).toHaveLength(0);
    });

    it("should read price_in_eq as an equality on the key price_in", async () => {
        expect(await listByInfo({ price_in_eq: 5 })).toHaveLength(1);
        expect(await listByInfo({ price_in_eq: 6 })).toHaveLength(0);
    });

    it("should treat an empty info object as no condition", async () => {
        expect(await listByInfo({})).toHaveLength(1);
    });

    it("should match a missing key with null", async () => {
        expect(await listByInfo({ missing: null })).toHaveLength(1);
        expect(await listByInfo({ missing_not: null })).toHaveLength(0);
        expect(await listByInfo({ age: null })).toHaveLength(0);
        expect(await listByInfo({ age_not: null })).toHaveLength(1);
    });

    it("should match every word of contains in any order", async () => {
        expect(await listByInfo({ address: { street_contains: "Main 123" } })).toHaveLength(1);
        expect(await listByInfo({ address: { street_contains: "St  main" } })).toHaveLength(1);
        expect(await listByInfo({ address: { street_contains: "Main Elm" } })).toHaveLength(0);
        expect(await listByInfo({ address: { street_not_contains: "St 123" } })).toHaveLength(0);
        expect(await listByInfo({ address: { street_not_contains: "Main Elm" } })).toHaveLength(1);
    });

    it("should match special characters literally in contains", async () => {
        expect(await listByInfo({ discount_contains: "%_o" })).toHaveLength(1);
        expect(await listByInfo({ discount_contains: "off*?" })).toHaveLength(1);
        expect(await listByInfo({ discount_contains: "50%_off*?\\" })).toHaveLength(1);
        expect(await listByInfo({ discount_contains: "%o" })).toHaveLength(0);
        expect(await listByInfo({ discount_contains: "0_" })).toHaveLength(0);
        expect(await listByInfo({ discount_contains: "o?f" })).toHaveLength(0);
        expect(await listByInfo({ discount_contains: "5*f" })).toHaveLength(0);
        expect(await listByInfo({ discount_contains: "off.*" })).toHaveLength(0);
        expect(await listByInfo({ discount_not_contains: "%o" })).toHaveLength(1);
    });

    it("should match special characters literally in startsWith", async () => {
        expect(await listByInfo({ discount_startsWith: "50%_" })).toHaveLength(1);
        expect(await listByInfo({ discount_startsWith: "5%" })).toHaveLength(0);
        expect(await listByInfo({ discount_startsWith: "5*" })).toHaveLength(0);
    });

    it("should reject an operator on the searchable JSON field itself", async () => {
        const message = await listLatestError({ values: { info_contains: "x" } });
        expect(message).toContain("Cms/Entry/InvalidWhereCondition");
        expect(message).toContain(
            "Put the operator on the key, for example `info: { title_contains: ... }`."
        );
    });

    it("should reject a prototype key", async () => {
        const message = await listLatestError({
            values: { info: JSON.parse('{"__proto__":{"polluted":1}}') }
        });
        expect(message).toContain("Cms/Entry/InvalidWhereCondition");
        expect(message).toContain("__proto__");
        expect(({} as any).polluted).toBeUndefined();
    });
});
