import { env } from "../env";
import { jsonChatProvider } from "./jsonChat";

export const cloudflareProvider = jsonChatProvider("cloudflare", {
  baseURL: () => `https://api.cloudflare.com/client/v4/accounts/${env.CLOUDFLARE_ACCOUNT_ID}/ai/v1`,
  apiKey: () => (env.CLOUDFLARE_ACCOUNT_ID ? env.CLOUDFLARE_API_TOKEN : undefined),
  model: "@cf/meta/llama-4-scout-17b-16e-instruct",
});
