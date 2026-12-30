// Puts a client's email server on AWS:
//   node server/deploy.mjs take2 --check   builds and checks everything, and creates nothing
//   node server/deploy.mjs take2           creates it, or updates it
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const PROFILE = "clients";
const REGION = "us-east-2"; // The only region this AWS account can use.
const root = fileURLToPath(new URL(".", import.meta.url));
const [id, flag] = process.argv.slice(2);
if (!/^[a-z0-9-]+$/.test(id ?? "") || (flag && flag !== "--check")) throw new Error("Use: node server/deploy.mjs <client> [--check]");

const client = JSON.parse(readFileSync(`${root}clients/${id}.json`, "utf8"));
if (client.id !== id) throw new Error(`clients/${id}.json says its id is ${client.id}.`);
const aws = (args, show = false) => execFileSync("aws", [...args, "--profile", PROFILE, "--region", REGION], { cwd: root, encoding: "utf8", stdio: ["ignore", show ? "inherit" : "pipe", "inherit"] });

execFileSync("node", ["build.mjs"], { cwd: root, stdio: "inherit" });
aws(["cloudformation", "validate-template", "--template-body", "file://template.yaml"]);
console.log(`The template for ${client.name} is valid.`);
if (flag) process.exit(0);

const { Account } = JSON.parse(aws(["sts", "get-caller-identity", "--output", "json"]));
const bucket = `email-server-uploads-${Account}`;
const buckets = JSON.parse(aws(["s3api", "list-buckets", "--output", "json"])).Buckets.map(({ Name }) => Name);
if (!buckets.includes(bucket)) aws(["s3api", "create-bucket", "--bucket", bucket, "--create-bucket-configuration", `LocationConstraint=${REGION}`]);

const stack = `${id}-email`;
aws(["cloudformation", "package", "--template-file", "template.yaml", "--s3-bucket", bucket, "--s3-prefix", id, "--output-template-file", "build/packaged.yaml"]);
aws(["cloudformation", "deploy", "--template-file", "build/packaged.yaml", "--stack-name", stack, "--capabilities", "CAPABILITY_IAM", "CAPABILITY_AUTO_EXPAND", "--no-fail-on-empty-changeset",
  "--parameter-overrides", `ClientId=${id}`, `ClientJson=${JSON.stringify(client)}`, `SendingDomain=${client.from.split("@")[1]}`, `SiteUrl=${client.siteUrl}`], true);
console.log(aws(["cloudformation", "describe-stacks", "--stack-name", stack, "--query", "Stacks[0].Outputs[0].OutputValue", "--output", "text"]).trim());
