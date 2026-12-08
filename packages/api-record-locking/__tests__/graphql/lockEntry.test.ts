import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { useGraphQLHandler } from "~tests/helpers/useGraphQLHandler";
import { createIdentity } from "~tests/helpers/identity";

describe("lock entry", () => {
    const { getLockRecordQuery, isEntryLockedQuery, lockEntryMutation } = useGraphQLHandler();

    it("should create a lock record", async () => {
        const [isEntryLockedResponse] = await isEntryLockedQuery({
            id: "someId",
            type: "cms#author"
        });

        expect(isEntryLockedResponse).toEqual({
            data: {
                recordLocking: {
                    isEntryLocked: {
                        data: false,
                        error: null
                    }
                }
            }
        });

        const [response] = await lockEntryMutation({
            id: "someId#0001",
            type: "cms#author"
        });

        expect(response).toEqual({
            data: {
                recordLocking: {
                    lockEntry: {
                        data: {
                            id: "someId",
                            lockedBy: {
                                displayName: "John Doe",
                                id: "id-12345678",
                                type: "admin"
                            },
                            lockedOn: expect.toBeDateString(),
                            updatedOn: expect.toBeDateString(),
                            expiresOn: expect.toBeDateString(),
                            targetId: "someId#0001",
                            type: "cms#author",
                            actions: []
                        },
                        error: null
                    }
                }
            }
        });

        const [getResponse] = await getLockRecordQuery({
            id: "someId",
            type: "cms#author"
        });
        expect(getResponse).toEqual({
            data: {
                recordLocking: {
                    getLockRecord: {
                        data: {
                            id: "someId",
                            lockedBy: {
                                displayName: "John Doe",
                                id: "id-12345678",
                                type: "admin"
                            },
                            lockedOn: expect.toBeDateString(),
                            updatedOn: expect.toBeDateString(),
                            expiresOn: expect.toBeDateString(),
                            targetId: "someId#0001",
                            type: "cms#author",
                            actions: []
                        },
                        error: null
                    }
                }
            }
        });
    });

    it("should return error if entry is already locked", async () => {
        const anotherUserGraphQL = useGraphQLHandler({
            identity: createIdentity({
                displayName: "Jane Doe",
                id: "id-87654321",
                type: "admin"
            })
        });
        const [firstLockResponse] = await lockEntryMutation({
            id: "someId#0001",
            type: "cms#author"
        });

        expect(firstLockResponse).toEqual({
            data: {
                recordLocking: {
                    lockEntry: {
                        data: {
                            id: "someId",
                            lockedBy: {
                                displayName: "John Doe",
                                id: "id-12345678",
                                type: "admin"
                            },
                            lockedOn: expect.toBeDateString(),
                            updatedOn: expect.toBeDateString(),
                            expiresOn: expect.toBeDateString(),
                            targetId: "someId#0001",
                            type: "cms#author",
                            actions: []
                        },
                        error: null
                    }
                }
            }
        });

        const [response] = await anotherUserGraphQL.lockEntryMutation({
            id: "someId#0001",
            type: "cms#author"
        });
        expect(response).toEqual({
            data: {
                recordLocking: {
                    lockEntry: {
                        data: null,
                        error: {
                            code: "RecordLocking/Entry/AlreadyLockedError",
                            message: "Entry is already locked for editing.",
                            data: {
                                id: "someId#0001",
                                type: "cms#author"
                            }
                        }
                    }
                }
            }
        });
    });
});
