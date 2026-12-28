import { createFeature } from "@webiny/feature/admin";
import { MenuBuildMessages as Abstraction } from "./abstractions.js";
import { MenuBuildMessages } from "./MenuBuildMessages.js";
import { ForwardMenuBuildMessages } from "./ForwardMenuBuildMessages.js";

export const MenuBuildMessagesFeature = createFeature({
    name: "NavigationMenus/MenuBuildMessages",
    register(container) {
        container.register(MenuBuildMessages).inSingletonScope();
        container.register(ForwardMenuBuildMessages);
    },
    resolve(container) {
        return {
            messages: container.resolve(Abstraction)
        };
    }
});
