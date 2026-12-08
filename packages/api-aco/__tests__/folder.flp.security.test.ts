import { describe } from "vitest";
import { it } from "vitest";
import { test } from "vitest";
import { expect } from "vitest";
import { useGraphQlHandler } from "./utils/useGraphQlHandler";
import { expectNotAuthorized } from "~tests/utils/expectNotAuthorized.js";
import type { IdentityData } from "@webiny/api-core/features/security/IdentityContext/index.js";

const FOLDER_TYPE = "test-folders";

const identityA: IdentityData = { id: "1", type: "admin", displayName: "A" };
const identityB: IdentityData = { id: "2", type: "admin", displayName: "B" };

describe("Folder Level Permissions - Security Checks", () => {
    const { aco: acoIdentityA } = useGraphQlHandler({ identity: identityA });
    const { aco: acoIdentityB } = useGraphQlHandler({
        identity: identityB,
        permissions: []
    });

    test("as a full-access user, I should be able to create folders anywhere in the folder tree", async () => {
        const folder = await acoIdentityA
            .createFolder({
                data: {
                    title: "Folder A",
                    slug: "folder-a",
                    type: FOLDER_TYPE
                }
            })
            .then(([response]) => {
                return response.data.aco.createFolder.data;
            });

        expect(folder.id).toBeTruthy();

        await expect(
            acoIdentityA
                .updateFolder({
                    id: folder.id,
                    data: { title: "Folder A - Updated" }
                })
                .then(([response]) => {
                    return response.data.aco.updateFolder.data;
                })
        ).resolves.toMatchObject({
            title: "Folder A - Updated"
        });
    });

    test("as a non-full-access user, I should have access folders that don't have FLP set", async () => {
        const createdFolders = [];
        for (let i = 1; i <= 4; i++) {
            createdFolders.push(
                await acoIdentityA
                    .createFolder({
                        data: {
                            title: `Folder ${i}`,
                            slug: `folder-${i}`,
                            type: FOLDER_TYPE
                        }
                    })
                    .then(([response]) => {
                        return response.data.aco.createFolder.data;
                    })
            );
        }

        await expect(
            acoIdentityB.listFolders({ where: { type: FOLDER_TYPE } }).then(([result]) => {
                return result.data.aco.listFolders.data;
            })
        ).resolves.toMatchObject([
            {
                id: createdFolders[0].id,
                parentId: null,
                permissions: [
                    {
                        inheritedFrom: "public",
                        level: "public",
                        target: "admin:2"
                    }
                ],
                canManageStructure: true,
                canManagePermissions: false,
                hasNonInheritedPermissions: false,
                slug: "folder-1"
            },
            {
                id: createdFolders[1].id,
                parentId: null,
                permissions: [
                    {
                        inheritedFrom: "public",
                        level: "public",
                        target: "admin:2"
                    }
                ],
                canManageStructure: true,
                canManagePermissions: false,
                hasNonInheritedPermissions: false,
                slug: "folder-2"
            },
            {
                id: createdFolders[2].id,
                parentId: null,
                permissions: [
                    {
                        inheritedFrom: "public",
                        level: "public",
                        target: "admin:2"
                    }
                ],
                canManageStructure: true,
                canManagePermissions: false,
                hasNonInheritedPermissions: false,
                slug: "folder-3"
            },
            {
                id: createdFolders[3].id,
                parentId: null,
                permissions: [
                    {
                        inheritedFrom: "public",
                        level: "public",
                        target: "admin:2"
                    }
                ],
                canManageStructure: true,
                canManagePermissions: false,
                hasNonInheritedPermissions: false,
                slug: "folder-4"
            }
        ]);
    });

    it("should not allow updating folder if a user is about to loose access", async () => {
        const folderA = await acoIdentityA
            .createFolder({
                data: {
                    title: "Folder A",
                    slug: "folder-a",
                    type: FOLDER_TYPE
                }
            })
            .then(([response]) => {
                return response.data.aco.createFolder.data;
            });

        await acoIdentityA.updateFolder({
            id: folderA.id,
            data: {
                permissions: [{ level: "owner", target: `admin:${identityB.id}` }]
            }
        });

        // Should be allowed because the user is not loosing access.
        await expect(
            acoIdentityB
                .updateFolder({
                    id: folderA.id,
                    data: {
                        permissions: [
                            { level: "owner", target: `admin:${identityB.id}` }, // Include previous permissions.
                            { level: "owner", target: `admin:random-id` } // Include new permissions.
                        ]
                    }
                })
                .then(([response]) => {
                    return response.data.aco.updateFolder.data;
                })
        ).resolves.toMatchObject({
            canManagePermissions: true,
            hasNonInheritedPermissions: true,
            id: folderA.id,
            parentId: null,
            permissions: [
                { inheritedFrom: null, level: "owner", target: "admin:2" },
                { inheritedFrom: null, level: "owner", target: "admin:random-id" }
            ]
        });

        // Should not be allowed because the user is loosing access.
        await expect(
            acoIdentityB
                .updateFolder({
                    id: folderA.id,
                    data: {
                        permissions: [
                            { level: "owner", target: `admin:${identityA.id}` } // Include previous permissions.
                        ]
                    }
                })
                .then(([response]) => {
                    return response.data.aco.updateFolder.error;
                })
        ).resolves.toEqual({
            code: "Aco/Folder/ValidationError",
            data: null,
            message: "Cannot continue because you would loose access to this folder."
        });
    });

    it(`should reset folder access level back to "public"`, async () => {
        const folderA = await acoIdentityA
            .createFolder({
                data: {
                    title: "Folder A",
                    slug: "folder-a",
                    type: FOLDER_TYPE
                }
            })
            .then(([response]) => {
                return response.data.aco.createFolder.data;
            });

        await acoIdentityA.updateFolder({
            id: folderA.id,
            data: {
                permissions: [{ level: "owner", target: `admin:${identityB.id}` }]
            }
        });

        // Should be allowed because the user is not loosing access.
        await expect(
            acoIdentityB
                .updateFolder({
                    id: folderA.id,
                    data: {
                        permissions: [
                            { level: "owner", target: `admin:${identityB.id}` }, // Include previous permissions.
                            { level: "owner", target: `admin:random-id` } // Include new permissions.
                        ]
                    }
                })
                .then(([response]) => {
                    return response.data.aco.updateFolder.data;
                })
        ).resolves.toMatchObject({
            canManagePermissions: true,
            hasNonInheritedPermissions: true,
            id: folderA.id,
            parentId: null,
            permissions: [
                { inheritedFrom: null, level: "owner", target: "admin:2" },
                { inheritedFrom: null, level: "owner", target: "admin:random-id" }
            ]
        });

        await expect(
            acoIdentityA
                .updateFolder({
                    id: folderA.id,
                    data: {
                        permissions: []
                    }
                })
                .then(([response]) => {
                    return response.data.aco.updateFolder.data;
                })
        ).resolves.toMatchObject({
            canManagePermissions: true,
            hasNonInheritedPermissions: false,
            id: folderA.id,
            parentId: null,
            permissions: [
                {
                    inheritedFrom: "role:full-access",
                    level: "owner",
                    target: "admin:1"
                }
            ]
        });

        // Should not be allowed because the user is loosing access.
        await expect(
            acoIdentityB.getFolder({ id: folderA.id }).then(([response]) => {
                return response.data.aco.getFolder.data;
            })
        ).resolves.toMatchObject({
            canManagePermissions: false,
            hasNonInheritedPermissions: false,
            id: folderA.id,
            parentId: null,
            permissions: [
                {
                    inheritedFrom: "public",
                    level: "public",
                    target: "admin:2"
                }
            ]
        });
    });

    it("should not allow moving a folder to an inaccessible folder", async () => {
        const folderA = await acoIdentityA
            .createFolder({
                data: {
                    title: "Folder A",
                    slug: "folder-a",
                    type: FOLDER_TYPE
                }
            })
            .then(([response]) => {
                return response.data.aco.createFolder.data;
            });

        const folderB = await acoIdentityA
            .createFolder({
                data: {
                    title: "Folder B",
                    slug: "folder-b",
                    type: FOLDER_TYPE
                }
            })
            .then(([response]) => {
                return response.data.aco.createFolder.data;
            });

        const folderC = await acoIdentityA
            .createFolder({
                data: { title: "Folder C", slug: "folder-c", type: FOLDER_TYPE }
            })
            .then(([response]) => {
                return response.data.aco.createFolder.data;
            });

        await acoIdentityA.updateFolder({
            id: folderA.id,
            data: {
                permissions: [{ level: "owner", target: `admin:${identityB.id}` }]
            }
        });

        await acoIdentityA.updateFolder({
            id: folderB.id,
            data: {
                permissions: [{ level: "owner", target: `admin:${identityB.id}` }]
            }
        });

        await acoIdentityA.updateFolder({
            id: folderC.id,
            data: {
                permissions: [{ level: "owner", target: `admin:not-b` }]
            }
        });

        // Should be allowed because the user is moving the folder into an accessible folder.
        await expect(
            acoIdentityB
                .updateFolder({
                    id: folderB.id,
                    data: { parentId: folderA.id }
                })
                .then(([response]) => {
                    return response.data.aco.updateFolder.data;
                })
        ).resolves.toMatchObject({ id: folderB.id, parentId: folderA.id });

        // Should not be allowed because the user is moving the folder into an inaccessible folder.
        await expect(
            acoIdentityB
                .updateFolder({
                    id: folderB.id,
                    data: { parentId: folderC.id }
                })
                .then(([response]) => {
                    return response.data.aco.updateFolder.error;
                })
        ).resolves.toEqual({
            code: "Aco/Folder/CannotMoveToNewParent",
            data: null,
            message:
                "Cannot move folder to a new parent because you don't have access to the new parent."
        });
    });

    it("should not allow moving a folder to an inaccessible folder, based on permission level (owner vs editor vs viewer)", async () => {
        const folderA = await acoIdentityA
            .createFolder({
                data: {
                    title: "Folder A",
                    slug: "folder-a",
                    type: FOLDER_TYPE
                }
            })
            .then(([response]) => {
                return response.data.aco.createFolder.data;
            });

        const folderB = await acoIdentityA
            .createFolder({
                data: {
                    title: "Folder B",
                    slug: "folder-b",
                    type: FOLDER_TYPE
                }
            })
            .then(([response]) => {
                return response.data.aco.createFolder.data;
            });

        const folderC = await acoIdentityA
            .createFolder({
                data: {
                    title: "Folder C",
                    slug: "folder-c",
                    type: FOLDER_TYPE
                }
            })
            .then(([response]) => {
                return response.data.aco.createFolder.data;
            });

        const subFolder = await acoIdentityA
            .createFolder({
                data: {
                    title: "Sub Folder",
                    slug: "subfolder",
                    type: FOLDER_TYPE,
                    parentId: folderA.id
                }
            })
            .then(([response]) => {
                return response.data.aco.createFolder.data;
            });

        await acoIdentityA.updateFolder({
            id: folderA.id,
            data: {
                permissions: [{ level: "owner", target: `admin:${identityB.id}` }]
            }
        });

        await acoIdentityA.updateFolder({
            id: folderB.id,
            data: {
                permissions: [{ level: "editor", target: `admin:${identityB.id}` }]
            }
        });

        await acoIdentityA.updateFolder({
            id: folderC.id,
            data: {
                permissions: [{ level: "viewer", target: `admin:${identityB.id}` }]
            }
        });

        // Should be allowed to move a subfolder from folder A to folder B, because user B has "owner" access to folder A and "editor" access to folder B.
        await expect(
            acoIdentityB
                .updateFolder({
                    id: subFolder.id,
                    data: { parentId: folderB.id }
                })
                .then(([response]) => {
                    return response.data.aco.updateFolder.data;
                })
        ).resolves.toMatchObject({ id: subFolder.id, parentId: folderB.id });

        // Should be allowed to move a subfolder from folder B to folder A, because user B has "owner" access to folder A and "editor" access to folder B.
        await expect(
            acoIdentityB
                .updateFolder({
                    id: subFolder.id,
                    data: { parentId: folderA.id }
                })
                .then(([response]) => {
                    return response.data.aco.updateFolder.data;
                })
        ).resolves.toMatchObject({ id: subFolder.id, parentId: folderA.id });

        // Should not be allowed to move a subfolder from folder A to folder C, because user A has "owner" access to folder A and "viewer" access to folder C.
        await expect(
            acoIdentityB
                .updateFolder({
                    id: folderB.id,
                    data: { parentId: folderC.id }
                })
                .then(([response]) => {
                    return response.data.aco.updateFolder.error;
                })
        ).resolves.toEqual({
            code: "Aco/Folder/CannotMoveToNewParent",
            data: null,
            message:
                "Cannot move folder to a new parent because you don't have access to the new parent."
        });
    });

    it("should still be be able to access a folder if its parent is inaccessible", async () => {
        const folderA = await acoIdentityA
            .createFolder({
                data: {
                    title: "Folder A",
                    slug: "folder-a",
                    type: FOLDER_TYPE
                }
            })
            .then(([response]) => {
                return response.data.aco.createFolder.data;
            });

        const folderB = await acoIdentityA
            .createFolder({
                data: {
                    title: "Folder B",
                    slug: "folder-b",
                    type: FOLDER_TYPE
                }
            })
            .then(([response]) => {
                return response.data.aco.createFolder.data;
            });

        // User B should have access to folder C. No permissions will be set here.
        const folderC = await acoIdentityA
            .createFolder({
                data: {
                    title: "Folder C",
                    slug: "folder-c",
                    type: FOLDER_TYPE
                }
            })
            .then(([response]) => {
                return response.data.aco.createFolder.data;
            });

        await acoIdentityA.updateFolder({
            id: folderA.id,
            data: {
                permissions: [{ level: "owner", target: `admin:not-b` }]
            }
        });

        await acoIdentityA.updateFolder({
            id: folderB.id,
            data: {
                permissions: [{ level: "owner", target: `admin:${identityB.id}` }]
            }
        });

        // User B should have access to folder B.
        await expect(
            acoIdentityB.getFolder({ id: folderB.id }).then(([result]) => {
                return result.data.aco.getFolder.data;
            })
        ).resolves.toMatchObject({
            id: folderB.id
        });

        // Moving folder B to folder A, which is inaccessible to user B.
        // Still, user B should not lose access to folder B.
        await acoIdentityA.updateFolder({
            id: folderB.id,
            data: { parentId: folderA.id }
        });

        await expect(
            acoIdentityB.getFolder({ id: folderB.id }).then(([result]) => {
                return result.data.aco.getFolder.data;
            })
        ).resolves.toMatchObject({
            id: folderB.id
        });

        await expect(
            acoIdentityB.listFolders({ where: { type: FOLDER_TYPE } }).then(([result]) => {
                return result.data.aco.listFolders.data;
            })
        ).resolves.toMatchObject([
            {
                id: folderB.id,
                canManagePermissions: true,
                canManageStructure: true,
                canManageContent: true,
                hasNonInheritedPermissions: true,
                permissions: [
                    {
                        target: "admin:2",
                        level: "owner",
                        inheritedFrom: null
                    },
                    {
                        inheritedFrom: `parent:${folderA.id}`,
                        level: "owner",
                        target: "admin:not-b"
                    }
                ]
            },
            {
                id: folderC.id,
                canManagePermissions: false,
                canManageStructure: true,
                canManageContent: true,
                hasNonInheritedPermissions: false,
                permissions: [
                    {
                        target: "admin:2",
                        level: "public",
                        inheritedFrom: "public"
                    }
                ]
            }
        ]);
    });

    it("as an owner, I should be able to manage permissions on nested folders", async () => {
        const folderA = await acoIdentityA
            .createFolder({
                data: {
                    title: "Folder A",
                    slug: "folder-a",
                    type: FOLDER_TYPE
                }
            })
            .then(([response]) => {
                return response.data.aco.createFolder.data;
            });

        const folderB = await acoIdentityA
            .createFolder({
                data: {
                    title: "Folder B",
                    slug: "folder-b",
                    type: FOLDER_TYPE,
                    parentId: folderA.id
                }
            })
            .then(([response]) => {
                return response.data.aco.createFolder.data;
            });

        const folderC = await acoIdentityA
            .createFolder({
                data: {
                    title: "Folder C",
                    slug: "folder-c",
                    type: FOLDER_TYPE,
                    parentId: folderB.id
                }
            })
            .then(([response]) => {
                return response.data.aco.createFolder.data;
            });

        const folderD = await acoIdentityA
            .createFolder({
                data: {
                    title: "Folder D",
                    slug: "folder-d",
                    type: FOLDER_TYPE,
                    parentId: folderC.id
                }
            })
            .then(([response]) => {
                return response.data.aco.createFolder.data;
            });

        // We're updating the permissions on folder B. Meaning, identity B should have access to
        // folders B, C and D.
        await acoIdentityA.updateFolder({
            id: folderB.id,
            data: {
                permissions: [{ level: "owner", target: `admin:${identityB.id}` }]
            }
        });

        // User B should have access to folder B.
        const [postFlpChangeFolderB] = await acoIdentityB.getFolder({ id: folderB.id });
        const [postFlpChangeFolderC] = await acoIdentityB.getFolder({ id: folderC.id });
        const [postFlpChangeFolderD] = await acoIdentityB.getFolder({ id: folderD.id });

        const matchObject = {
            canManagePermissions: true,
            canManageStructure: true,
            canManageContent: true
        };

        expect(postFlpChangeFolderB.data.aco.getFolder.data).toMatchObject({
            slug: "folder-b",
            ...matchObject
        });
        expect(postFlpChangeFolderC.data.aco.getFolder.data).toMatchObject({
            slug: "folder-c",
            ...matchObject
        });
        expect(postFlpChangeFolderD.data.aco.getFolder.data).toMatchObject({
            slug: "folder-d",
            ...matchObject
        });

        // Should not be able to change permissions on a public folder.
        const [postFlpChangeFolderA] = await acoIdentityB.getFolder({ id: folderA.id });
        expect(postFlpChangeFolderA.data.aco.getFolder.data).toMatchObject({
            slug: "folder-a",
            canManagePermissions: false,
            canManageStructure: true,
            canManageContent: true
        });
    });

    it("as an editor, I should not be able to clear the folder permissions with null", async () => {
        const folder = await acoIdentityA
            .createFolder({
                data: {
                    title: "Folder Null",
                    slug: "folder-null",
                    type: FOLDER_TYPE,
                    permissions: [{ level: "editor", target: `admin:${identityB.id}` }]
                }
            })
            .then(([response]) => {
                return response.data.aco.createFolder.data;
            });

        const [nullResponse] = await acoIdentityB.updateFolder({
            id: folder.id,
            data: { permissions: null }
        });
        expect(nullResponse.data.aco.updateFolder.data).toBeNull();
        expect(nullResponse.data.aco.updateFolder.error).toMatchObject({
            message: "Not allowed to change the folder permissions."
        });

        const [emptyResponse] = await acoIdentityB.updateFolder({
            id: folder.id,
            data: { permissions: [] }
        });
        expect(emptyResponse.data.aco.updateFolder.error).toMatchObject({
            message: "Not allowed to change the folder permissions."
        });

        // Still restricted: identity B keeps the "editor" level.
        const [afterwards] = await acoIdentityA.getFolder({ id: folder.id });
        expect(afterwards.data.aco.getFolder.data.permissions).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ target: `admin:${identityB.id}`, level: "editor" })
            ])
        );

        // A rename without permissions still works for the editor.
        const [renamed] = await acoIdentityB.updateFolder({
            id: folder.id,
            data: { title: "Folder Null Renamed" }
        });
        expect(renamed.data.aco.updateFolder.error).toBeNull();
    });

    it("owner access inherited from a full access role should not be overridable", async () => {
        const folderA = await acoIdentityA
            .createFolder({
                data: {
                    title: "Folder A",
                    slug: "folder-a",
                    type: FOLDER_TYPE
                }
            })
            .then(([response]) => {
                return response.data.aco.createFolder.data;
            });

        // Full-access user A gives "owner" access to user B.
        await acoIdentityA.updateFolder({
            id: folderA.id,
            data: { permissions: [{ level: "owner", target: `admin:${identityB.id}` }] }
        });

        // User B assigns full-access user A as a viewer.
        await acoIdentityB.updateFolder({
            id: folderA.id,
            data: {
                permissions: [
                    { level: "owner", target: `admin:${identityB.id}` },
                    {
                        level: "viewer",
                        target: `admin:${identityA.id}`
                    }
                ]
            }
        });

        const [postFlpChangeFolderAIdentityB] = await acoIdentityB.getFolder({ id: folderA.id });
        expect(postFlpChangeFolderAIdentityB).toMatchObject({
            data: {
                aco: {
                    getFolder: {
                        data: {
                            permissions: [
                                {
                                    target: "admin:2",
                                    level: "owner",
                                    inheritedFrom: null
                                },
                                {
                                    target: "admin:1",
                                    level: "viewer",
                                    inheritedFrom: null
                                }
                            ],
                            hasNonInheritedPermissions: true,
                            canManagePermissions: true,
                            canManageStructure: true,
                            canManageContent: true
                        },
                        error: null
                    }
                }
            }
        });

        const [postFlpChangeFolderAIdentityA] = await acoIdentityA.getFolder({ id: folderA.id });
        expect(postFlpChangeFolderAIdentityA).toMatchObject({
            data: {
                aco: {
                    getFolder: {
                        data: {
                            permissions: [
                                {
                                    target: "admin:1",
                                    level: "owner",
                                    inheritedFrom: "role:full-access"
                                },
                                {
                                    target: "admin:2",
                                    level: "owner",
                                    inheritedFrom: null
                                }
                            ],
                            hasNonInheritedPermissions: true,
                            canManagePermissions: true,
                            canManageStructure: true,
                            canManageContent: true
                        },
                        error: null
                    }
                }
            }
        });
    });

    it("as a `no-access` user, it should not be able to access the folder", async () => {
        // Let's create a couple folder.
        const folderA = await acoIdentityA
            .createFolder({
                data: {
                    title: "Folder A",
                    slug: "folder-a",
                    type: FOLDER_TYPE
                }
            })
            .then(([response]) => {
                return response.data.aco.createFolder.data;
            });

        const folderB = await acoIdentityA
            .createFolder({
                data: {
                    title: "Folder B",
                    slug: "folder-b",
                    type: FOLDER_TYPE
                }
            })
            .then(([response]) => {
                return response.data.aco.createFolder.data;
            });

        // Let's update it and assign the `no-access` permission to one of the users.
        await expect(
            acoIdentityA
                .updateFolder({
                    id: folderA.id,
                    data: {
                        permissions: [
                            {
                                target: `admin:${identityB.id}`,
                                level: "no-access"
                            }
                        ]
                    }
                })
                .then(([result]) => {
                    return result.data.aco.updateFolder.data;
                })
        ).resolves.toMatchObject({
            id: folderA.id,
            parentId: null,
            permissions: [
                {
                    inheritedFrom: "role:full-access",
                    level: "owner",
                    target: `admin:${identityA.id}`
                },
                {
                    inheritedFrom: null,
                    level: "no-access",
                    target: `admin:${identityB.id}`
                }
            ]
        });

        // The owner user should be able to see the newly created folder, together with the `no-access` permission.
        await expect(
            acoIdentityA.getFolder({ id: folderA.id }).then(([result]) => {
                return result.data.aco.getFolder.data;
            })
        ).resolves.toMatchObject({
            id: folderA.id,
            parentId: null,
            permissions: [
                {
                    inheritedFrom: "role:full-access",
                    level: "owner",
                    target: `admin:${identityA.id}`
                },
                {
                    inheritedFrom: null,
                    level: "no-access",
                    target: `admin:${identityB.id}`
                }
            ]
        });

        // The user with `no-access` level should not be able to get the folder with `no-access` permission.
        await expectNotAuthorized(
            acoIdentityB.getFolder({ id: folderA.id }).then(([result]) => {
                return result.data.aco.getFolder;
            })
        );

        // But should be able to get or list other folders.
        await expect(
            acoIdentityB.getFolder({ id: folderB.id }).then(([result]) => {
                return result.data.aco.getFolder.data;
            })
        ).resolves.toMatchObject({
            id: folderB.id,
            parentId: null,
            permissions: [
                {
                    inheritedFrom: "public",
                    level: "public",
                    target: `admin:${identityB.id}`
                }
            ]
        });

        await expect(
            acoIdentityB.listFolders({ where: { type: FOLDER_TYPE } }).then(([result]) => {
                return result.data.aco.listFolders.data;
            })
        ).resolves.toMatchObject([
            {
                id: folderB.id,
                parentId: null,
                permissions: [
                    {
                        inheritedFrom: "public",
                        level: "public",
                        target: `admin:${identityB.id}`
                    }
                ]
            }
        ]);
    });
});
