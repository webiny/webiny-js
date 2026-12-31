import { useCallback } from "react";
import { useToast } from "@webiny/admin-ui";
import type { TenantMovesRepository } from "./abstractions.js";

/* Sends what root asked for about a move, and says why when the API refused it. */
export const useMoveRequest = (send: () => TenantMovesRepository.Return, failedTitle: string) => {
    const toast = useToast();

    return useCallback(async () => {
        const result = await send();
        if (result.isFail()) {
            toast.showWarningToast({
                title: failedTitle,
                description: result.error.message,
                duration: Infinity
            });
        }
    }, [send, failedTitle]);
};
