import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { PublicSigningJwk } from "~/api/domain/types.js";
import type { SigningKeys } from "~/api/features/signingKeys/abstractions.js";

export interface JsonWebKeySet {
    keys: PublicSigningJwk[];
}

type UseCaseError = SigningKeys.Error;

export interface IGetJwksUseCase {
    execute(): Promise<Result<JsonWebKeySet, UseCaseError>>;
}

/** What `/oauth/jwks` serves: the public half of every key a Webiny token may be signed with. */
export const GetJwksUseCase = createAbstraction<IGetJwksUseCase>("OAuth/GetJwksUseCase");

export namespace GetJwksUseCase {
    export type Interface = IGetJwksUseCase;
    export type Error = UseCaseError;
    export type Jwks = JsonWebKeySet;
}
