import { randomBytes, scryptSync } from "node:crypto";

if (process.stdin.isTTY) {
  console.error("Pipe a password to this command. Use at least 20 characters.");
  process.exit(1);
}
let password = "";
process.stdin.setEncoding("utf8");
for await (const chunk of process.stdin) password += chunk;
password = password.replace(/\r?\n$/, "");
if (password.length < 20 || password.length > 200) {
  console.error("Use a password between 20 and 200 characters.");
  process.exit(1);
}
const salt = randomBytes(16);
console.log(`${salt.toString("hex")}:${scryptSync(password, salt, 32).toString("hex")}`);
