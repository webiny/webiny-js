import { RecordChangedEventHandler } from "@webiny/app/features/recordChanges/index.js";
import { NAVIGATION_MENUS_BUILD_RECORD_TYPE } from "~/shared/buildRecordType.js";
import { MenuBuildMessages } from "./abstractions.js";

/** Hands every `navigationMenus.build` record change to the subscribed presenters. */
class ForwardMenuBuildMessagesImpl implements RecordChangedEventHandler.Interface {
    constructor(private readonly messages: MenuBuildMessages.Interface) {}

    async handle(event: RecordChangedEventHandler.Event): Promise<void> {
        if (event.payload.type !== NAVIGATION_MENUS_BUILD_RECORD_TYPE) {
            return;
        }
        this.messages.received(event.payload.id);
    }
}

export const ForwardMenuBuildMessages = RecordChangedEventHandler.createImplementation({
    implementation: ForwardMenuBuildMessagesImpl,
    dependencies: [MenuBuildMessages]
});
