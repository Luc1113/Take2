import { randomUUID } from "node:crypto";
import { GetAccountCommand, SESv2Client } from "@aws-sdk/client-sesv2";
import { SendMessageCommand, SQSClient } from "@aws-sdk/client-sqs";
import { GetParametersCommand, SSMClient } from "@aws-sdk/client-ssm";
import { unsubscribeUrl } from "./blocked.ts";
import type { Client } from "./client.ts";
import { carefulSes, sesMailer, withLock, type Mailer } from "./mailer.ts";

const setting = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} isn't set.`);
  return value;
};

export const readClient = () => JSON.parse(setting("CLIENT")) as Client;

/** Reads this client's secrets. `only-to` may be missing, which stops all sending. Any other missing one is an error. */
export async function readSecrets<Name extends string>(client: Client, names: Name[]): Promise<Record<Name, string>> {
  const path = `/email/${client.id}/`;
  const { Parameters = [] } = await new SSMClient().send(new GetParametersCommand({ Names: names.map((name) => path + name), WithDecryption: true }));
  const found = new Map(Parameters.map(({ Name, Value }) => [Name, Value]));
  return Object.fromEntries(names.map((name) => {
    const value = found.get(path + name);
    if (!value && name !== "only-to") throw new Error(`The ${name} setting is missing.`);
    return [name, value ?? ""];
  })) as Record<Name, string>;
}

const patient = new SESv2Client();
const careful = carefulSes();
const ses = { send: (command: object) => (command instanceof GetAccountCommand ? patient : careful).send(command as never) } as Pick<SESv2Client, "send">;

/** Reads the lock each time, so changing it also reaches servers that are already running. */
export async function openMailer(client: Client, secret: string, base: string): Promise<Mailer> {
  const { "only-to": onlyTo } = await readSecrets(client, ["only-to"]);
  return withLock(sesMailer(ses, client, (email) => unsubscribeUrl(base, secret, email)), onlyTo);
}

const sqs = new SQSClient();
/** One group, so sends go out one at a time. The random id lets the same send be queued again to carry on. */
export async function enqueue(id: string): Promise<void> {
  await sqs.send(new SendMessageCommand({ QueueUrl: setting("QUEUE_URL"), MessageBody: id, MessageGroupId: "send", MessageDeduplicationId: randomUUID() }));
}
/** The web server's address, without the slash Amazon puts at the end. */
export const webUrl = () => setting("WEB_URL").replace(/\/$/, "");
