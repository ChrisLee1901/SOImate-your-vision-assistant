import { checkBotId } from "botid/server";
import { env } from "./env";

/** true = human. `req` unused: checkBotId() reads the request headers itself. */
export async function verifyHuman(_req?: Request): Promise<boolean> {
  if (env.PROVIDERS === "fake") return true;
  return !(await checkBotId()).isBot;
}
