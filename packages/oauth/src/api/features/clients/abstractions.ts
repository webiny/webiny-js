import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { ClientCredentials } from "~/api/domain/ClientCredentials.js";
import type { ClientMetadataDocumentUrl } from "~/api/domain/ClientMetadataDocumentUrl.js";
import type { MetadataDocumentFetchError } from "~/api/domain/errors.js";
import type { MetadataDocumentLifetime } from "~/api/domain/MetadataDocumentLifetime.js";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { OAuthUnknownClientError } from "~/api/domain/errors.js";
import type { OAuthClient } from "~/api/domain/OAuthClient.js";
import type { OAuthProtocolError } from "~/api/domain/OAuthProtocolError.js";

type OAuthClientsError = OAuthUnknownClientError | OAuthPersistenceError;

/**
 * The clients Webiny issues tokens to, by `client_id`: one that registered itself (RFC 7591), or one
 * whose `client_id` is the `https` URL of its metadata document, fetched on demand. The project's
 * client policy decides whether metadata documents are accepted. Resolve it from root's scope,
 * where registered clients are stored.
 */
export interface IOAuthClients {
    get(clientId: string): Promise<Result<OAuthClient, OAuthClientsError>>;
}

export const OAuthClients = createAbstraction<IOAuthClients>("OAuth/Clients");

export namespace OAuthClients {
    export type Interface = IOAuthClients;
    export type Error = OAuthClientsError;
}

/**
 * Registered clients, by id. A client whose registration lapsed before a user approved it is unknown,
 * as if it never registered. Resolve it from root's scope.
 */
export interface IClientRepository {
    create(client: OAuthClient): Promise<Result<void, OAuthPersistenceError>>;
    get(id: string): Promise<Result<OAuthClient, OAuthClientsError>>;
    /** A user approved the client: its registration stops lapsing. */
    approve(client: OAuthClient): Promise<Result<void, OAuthPersistenceError>>;
}

export const ClientRepository = createAbstraction<IClientRepository>("OAuth/ClientRepository");

export namespace ClientRepository {
    export type Interface = IClientRepository;
    export type GetError = OAuthClientsError;
}

type ClientMetadataDocumentOutcome = Result<OAuthClient, OAuthUnknownClientError>;

/**
 * A client named by the URL of its metadata document: fetched, checked, and reused for as long as
 * the document's `Cache-Control` allows. Requests for the same document while it's being fetched
 * share that fetch, and a document that couldn't be fetched or read stays refused for a short while.
 */
export interface IClientMetadataDocuments {
    load(url: ClientMetadataDocumentUrl): Promise<ClientMetadataDocumentOutcome>;
}

export const ClientMetadataDocuments = createAbstraction<IClientMetadataDocuments>(
    "OAuth/ClientMetadataDocuments"
);

export namespace ClientMetadataDocuments {
    export type Interface = IClientMetadataDocuments;
    export type Outcome = ClientMetadataDocumentOutcome;
}

export interface FetchedMetadataDocument {
    // The parsed JSON.
    document: unknown;
    // How long it may be reused, from its `Cache-Control`.
    lifetime: MetadataDocumentLifetime;
}

/**
 * Fetches a metadata document from the internet, safely: `https` only, never from a private,
 * loopback or link-local address (checked on every address the host resolves to, and the
 * connection goes to the address that was checked), no redirects, a size cap and a timeout.
 */
export interface IMetadataDocumentFetcher {
    fetch(
        url: ClientMetadataDocumentUrl
    ): Promise<Result<FetchedMetadataDocument, MetadataDocumentFetchError>>;
}

export const MetadataDocumentFetcher = createAbstraction<IMetadataDocumentFetcher>(
    "OAuth/MetadataDocumentFetcher"
);

export namespace MetadataDocumentFetcher {
    export type Interface = IMetadataDocumentFetcher;
    export type Fetched = FetchedMetadataDocument;
}

/** A settled load of a metadata document, and when (ms) it stops being reused. */
export interface ClientMetadataDocumentLoad {
    outcome: ClientMetadataDocumentOutcome;
    expiresAt: number;
}

/**
 * Loads of metadata documents, by URL, for the life of the process: one in progress, shared by
 * every request for that URL until it settles, then its outcome (a client or a refusal) until the
 * `expiresAt` it settled with.
 */
export interface IClientMetadataDocumentCache {
    get(url: string, now: number): Promise<ClientMetadataDocumentOutcome> | null;
    set(url: string, load: Promise<ClientMetadataDocumentLoad>): void;
}

export const ClientMetadataDocumentCache = createAbstraction<IClientMetadataDocumentCache>(
    "OAuth/ClientMetadataDocumentCache"
);

export namespace ClientMetadataDocumentCache {
    export type Interface = IClientMetadataDocumentCache;
    export type Load = ClientMetadataDocumentLoad;
}

/** What a request to the token, device or revocation endpoint carries about its client. */
export interface ClientRequest {
    params: Record<string, string>;
    // The `Authorization` header, for `client_secret_basic`.
    authorization: string | undefined;
}

/**
 * Finds the client a request comes from and checks it may use `grantType`. `identify` is for
 * `/oauth/authorize`, where a client only names itself; `authenticate` also checks the secret of a
 * confidential client. Every failure is the protocol's answer: `invalid_client`,
 * `unauthorized_client`, or `server_error` when the clients couldn't be read. Resolve it from
 * root's scope.
 */
export interface IClientAuthenticator {
    identify(
        clientId: string | undefined,
        grantType: string
    ): Promise<Result<OAuthClient, OAuthProtocolError>>;
    authenticate(
        credentials: ClientCredentials,
        grantType: string
    ): Promise<Result<OAuthClient, OAuthProtocolError>>;
}

export const ClientAuthenticator = createAbstraction<IClientAuthenticator>(
    "OAuth/ClientAuthenticator"
);

export namespace ClientAuthenticator {
    export type Interface = IClientAuthenticator;
    export type Request = ClientRequest;
}
