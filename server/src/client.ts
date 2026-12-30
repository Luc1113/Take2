/** Whose emails these are. Each client has their own copy of the server, with these from server/clients/<id>.json. */
export type Client = { id: string; name: string; siteUrl: string; from: string; firebaseProject: string };
