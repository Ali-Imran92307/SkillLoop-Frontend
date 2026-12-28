import { expect, type APIRequestContext } from "@playwright/test";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

// Only use links for the disposable account just registered by the test.
export async function verifyMember(request: APIRequestContext, email: string) {
  const dir = process.env.TEST_OUTBOX;
  if (!dir) throw Error("Set TEST_OUTBOX to the disposable API mail directory");
  let token: string | null = null;
  await expect
    .poll(async () => {
      for (const name of await readdir(dir)) {
        if (!name.includes("-verify-")) continue;
        const mail = await readFile(join(dir, name), "utf8");
        if (!mail.startsWith("To: " + email + "\n")) continue;
        token = new URLSearchParams(
          new URL(mail.split("\n")[2]).hash.slice(1),
        ).get("verify");
        if (token) return true;
      }
      return false;
    })
    .toBe(true);
  const res = await request.post("http://127.0.0.1:3100/api/auth/finish", {
    headers: { Origin: "http://127.0.0.1:3100" },
    data: { purpose: "verify", token },
  });
  expect(res.ok()).toBeTruthy();
}
