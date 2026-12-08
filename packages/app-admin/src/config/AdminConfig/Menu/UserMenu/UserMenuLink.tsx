import { UserMenuLink as BaseUserMenuLink } from "~/base/ui/UserMenu/UserMenuLink.js";
import { UserMenuLinkIcon as BaseUserMenuLinkIcon } from "~/base/ui/UserMenu/UserMenuLink.js";

const UserMenuLink = Object.assign(BaseUserMenuLink, {
    Icon: BaseUserMenuLinkIcon
});

export { UserMenuLink };
