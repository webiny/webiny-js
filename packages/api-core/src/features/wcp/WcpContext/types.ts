import { IWcpContext } from "./abstractions.js";

export type WcpContextObject = IWcpContext;

export type AaclPermission = {
    name: "aacl";
    legacy: boolean;
    teams: boolean;
};
