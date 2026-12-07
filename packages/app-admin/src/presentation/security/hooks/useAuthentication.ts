import { useFeature } from "@webiny/app";
import { LogInFeature } from "~/features/security/LogIn/feature.js";
import { LogOutFeature } from "~/features/security/LogOut/index.js";
import type { LogInUseCase } from "~/features/security/LogIn/abstractions.js";
import type { LogOutUseCase } from "~/features/security/LogOut/abstractions.js";
import { useIdentity } from "./useIdentity.js";
import type { Identity } from "~/domain/Identity.js";

export interface IUseAuthenticationReturn {
    identity: Identity;
    isAuthenticated: boolean;
    /** `LogInUseCase.execute`: resolves to its `Result`. */
    login: (params: LogInUseCase.Params) => LogInUseCase.Return;
    /** `LogOutUseCase.execute`: resolves to its `Result`. */
    logout: () => LogOutUseCase.Return;
}

export function useAuthentication(): IUseAuthenticationReturn {
    const { useCase: logInUseCase } = useFeature(LogInFeature);
    const { useCase: logOutUseCase } = useFeature(LogOutFeature);
    const { identity, isAuthenticated } = useIdentity();

    return {
        login: logInUseCase.execute.bind(logInUseCase),
        logout: logOutUseCase.execute.bind(logOutUseCase),
        identity,
        isAuthenticated
    };
}
