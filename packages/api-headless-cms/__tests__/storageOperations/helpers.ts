import type { CmsEntry } from "~/types";
import type { CmsIdentity } from "~/types";
import type { CmsModel } from "~/types";
import type { CmsModelField } from "~/types";
import { CmsGroupPlugin } from "~/plugins/CmsGroupPlugin";
import { createIdentifier } from "@webiny/utils";
import { generateAlphaNumericLowerCaseId } from "@webiny/utils";
import { mdbid } from "@webiny/utils";
import crypto from "crypto";
import type { PluginsContainer } from "@webiny/plugins";
import type { Container } from "@webiny/di";
import { CreateEntryStorageOperation } from "~/features/shared/storageOperations/entry/CreateEntryStorageOperation.js";
import { DeleteModelStorageOperation } from "~/features/shared/storageOperations/model/DeleteModelStorageOperation.js";

const baseGroup = new CmsGroupPlugin({
    name: "Base group",
    tenant: "root",
    id: "group",
    slug: "group",
    description: "",
    icon: ""
});

const biography = crypto.randomBytes(65536).toString("hex");

const nameId = generateAlphaNumericLowerCaseId(8);
const dateOfBirthId = generateAlphaNumericLowerCaseId(8);
const childrenId = generateAlphaNumericLowerCaseId(8);
const marriedId = generateAlphaNumericLowerCaseId(8);
const biographyId = generateAlphaNumericLowerCaseId(8);
const personModelFields: Record<string, CmsModelField> = {
    name: {
        id: nameId,
        storageId: `text@${nameId}`,
        fieldId: "name",
        label: "Name",
        list: false,
        type: "text"
    },
    dateOfBirth: {
        id: dateOfBirthId,
        storageId: `datetime@${dateOfBirthId}`,
        fieldId: "dateOfBirth",
        label: "Date Of Birth",
        list: false,
        type: "datetime",
        settings: {
            type: "date"
        }
    },
    children: {
        id: childrenId,
        storageId: `number@${childrenId}`,
        fieldId: "children",
        label: "Children",
        list: false,
        type: "number"
    },
    married: {
        id: marriedId,
        storageId: "married",
        fieldId: `boolean@${marriedId}`,
        label: "Married",
        list: false,
        type: "boolean"
    },
    biography: {
        id: biographyId,
        storageId: "biography",
        fieldId: `text@${biographyId}`,
        label: "Biography",
        list: false,
        type: "text"
    }
};

export const createPersonModel = (): CmsModel => {
    return {
        name: "Person Model",
        singularApiName: "PersonModel",
        pluralApiName: "PersonModels",
        group: {
            id: baseGroup.contentModelGroup.id,
            name: baseGroup.contentModelGroup.name
        },
        modelId: "personEntriesModel",
        tenant: "root",
        titleFieldId: personModelFields.name.id,
        fields: Object.values(personModelFields),
        layout: Object.values(personModelFields).map(field => {
            return [field.id];
        }),
        description: ""
    };
};

const revisionCreatedBy: CmsIdentity = {
    id: "admin",
    type: "admin",
    displayName: "admin"
};
const createdBy: CmsIdentity = {
    id: "admin",
    type: "admin",
    displayName: "admin"
};

interface CreatePersonEntriesParams {
    amount: number;
    container: Container;
    maxRevisions?: number;
    plugins?: PluginsContainer;
}

export interface PersonEntriesResult {
    [key: string]: {
        first: CmsEntry;
        revisions: CmsEntry[];
        last: CmsEntry;
    };
}
export const createPersonEntries = async (
    params: CreatePersonEntriesParams
): Promise<PersonEntriesResult> => {
    const { amount, container, maxRevisions = 1 } = params;
    const personModel = createPersonModel();
    const createEntry = container.resolve(CreateEntryStorageOperation);

    const entries: CmsEntry[] = [];

    for (let i = 1; i <= amount; i++) {
        const entryId = mdbid();
        const id = createIdentifier({
            id: entryId,
            version: 1
        });
        const entry: CmsEntry = {
            id,
            entryId,
            version: 1,
            revisionCreatedBy,
            createdBy,
            createdOn: new Date().toISOString(),
            savedOn: new Date().toISOString(),
            modelId: personModel.modelId,
            tenant: personModel.tenant,
            locked: false,
            status: "draft",
            values: {
                name: `Person #${i}`,
                biography
            }
        };

        const revisionAmount = (i % maxRevisions) + 1;

        const entryResult = await createEntry.execute(personModel, {
            entry,
            storageEntry: entry
        });

        entries.push(entryResult);

        let nextVersion = entry.version + 1;

        while (nextVersion <= revisionAmount) {
            const id = createIdentifier({
                id: entry.entryId,
                version: nextVersion
            });
            const revision: CmsEntry = {
                id,
                entryId,
                version: nextVersion,
                revisionCreatedBy,
                createdBy,
                createdOn: new Date().toISOString(),
                savedOn: new Date().toISOString(),
                modelId: personModel.modelId,
                tenant: personModel.tenant,
                locked: false,
                status: "draft",
                values: {
                    name: `Person #${i}-${nextVersion}`,
                    biography
                }
            };

            const entryRevisionResult = await createEntry.execute(personModel, {
                entry: revision,
                storageEntry: revision
            });
            entries.push(entryRevisionResult);
            /**
             * Need to increase for next version run.
             */
            nextVersion = revision.version + 1;
        }
    }

    const result: PersonEntriesResult = {};
    for (const entry of entries) {
        if (!result[entry.entryId]) {
            result[entry.entryId] = {
                first: entry,
                revisions: [entry],
                last: entry
            };
            continue;
        }
        if (entry.version < result[entry.entryId].first.version) {
            result[entry.entryId].first = entry;
        }
        if (entry.version > result[entry.entryId].last.version) {
            result[entry.entryId].last = entry;
        }
        result[entry.entryId].revisions.push(entry);
    }
    return result;
};

interface DeletePersonModelParams {
    container: Container;
}
export const deletePersonModel = async (params: DeletePersonModelParams) => {
    const { container } = params;
    try {
        const deleteModel = container.resolve(DeleteModelStorageOperation);
        await deleteModel.execute({
            model: createPersonModel()
        });
    } catch (ex) {
        console.log("Trying to delete person model... failed...");
        console.log(ex.message);
        console.log(JSON.stringify(ex));
    }
};
