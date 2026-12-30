import { block, readSesEvent } from "./blocked.ts";
import { openDb } from "./db.ts";
import { readClient, readSecrets } from "./setup.ts";

async function connect() {
  const client = readClient();
  return openDb(client.firebaseProject, (await readSecrets(client, ["google-key"]))["google-key"]).db;
}

let services: ReturnType<typeof connect> | undefined;
export async function handler({ Records }: { Records: { Sns: { Message: string; Timestamp: string } }[] }): Promise<void> {
  services ??= connect().catch((error) => { services = undefined; throw error; });
  const db = await services;
  for (const { Sns } of Records) {
    for (const { email, reason } of readSesEvent(Sns.Message)) await block(db, email, reason, new Date(Sns.Timestamp));
  }
}
