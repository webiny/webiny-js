import type { InputHandler } from "~/features/kernel/InputHandler.js";
import type { InputContext } from "~/features/kernel/InputHandler.js";

export function executeChain(handlers: InputHandler.Interface[], input: any): Promise<any> {
    if (handlers.length === 0) {
        throw new Error("No handlers registered in container");
    }

    const initialCtx: InputContext = { input, metadata: {} };

    let chain = (_ctx: InputContext): Promise<any> => {
        throw new Error("No registered handler claimed this input");
    };

    for (let i = handlers.length - 1; i >= 0; i--) {
        const handler = handlers[i];
        const nextChain = chain;
        chain = (ctx: InputContext) => {
            const next = (newCtx?: InputContext) => nextChain(newCtx ?? ctx);
            return handler.execute(ctx, next);
        };
    }

    return chain(initialCtx);
}
