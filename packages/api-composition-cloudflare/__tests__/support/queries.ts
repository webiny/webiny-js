export const INSTALL = /* GraphQL */ `
    mutation Install($installationInput: JSON!) {
        system {
            installSystem(installationInput: $installationInput) {
                data
                error {
                    code
                    message
                }
            }
        }
    }
`;

export const LOGIN = /* GraphQL */ `
    mutation Login($email: String!, $password: String!) {
        selfHostedAuthLogin(email: $email, password: $password) {
            data {
                token
            }
            error {
                code
                message
            }
        }
    }
`;

export const CREATE_GROUP = /* GraphQL */ `
    mutation CreateGroup($data: CmsContentModelGroupInput!) {
        createContentModelGroup(data: $data) {
            data {
                slug
            }
            error {
                code
                message
                data
            }
        }
    }
`;

export const CREATE_MODEL = /* GraphQL */ `
    mutation CreateModel($data: CmsContentModelCreateInput!) {
        createContentModel(data: $data) {
            data {
                modelId
            }
            error {
                code
                message
                data
            }
        }
    }
`;

export const CREATE_ENTRY = /* GraphQL */ `
    mutation CreateNote($data: NoteInput!) {
        createNote(data: $data) {
            data {
                id
            }
            error {
                code
                message
                data
            }
        }
    }
`;

export const PUBLISH_ENTRY = /* GraphQL */ `
    mutation PublishNote($revision: ID!) {
        publishNote(revision: $revision) {
            data {
                id
            }
            error {
                code
                message
                data
            }
        }
    }
`;

export const LIST_ENTRIES = /* GraphQL */ `
    query ListNotes {
        listNotes {
            data {
                values {
                    title
                }
            }
            error {
                code
                message
                data
            }
        }
    }
`;
