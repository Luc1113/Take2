import { openDb } from "./db.ts";
import { runSend } from "./send.ts";
import { enqueue, openMailer, readClient, readSecrets, webUrl } from "./setup.ts";

const TURN = 90_000; // Amazon stops this function after two minutes. A longer send carries on in another turn.

async function connect() {
  const client = readClient();
  const secrets = await readSecrets(client, ["google-key", "unsubscribe"]);
  return { db: openDb(client.firebaseProject, secrets["google-key"]).db, openMailer: () => openMailer(client, secrets.unsubscribe, webUrl()) };
}

let services: ReturnType<typeof connect> | undefined;
export async function handler({ Records }: { Records: { body: string }[] }): Promise<void> {
  services ??= connect().catch((error) => { services = undefined; throw error; });
  const { db, openMailer: open } = await services;
  for (const { body: id } of Records) {
    if (await runSend(db, await open(), id, Date.now() + TURN) === "more") await enqueue(id);
  }
}
