import { env } from "../env";
import { jsonChatProvider } from "./jsonChat";

// Unverified in spikes: free models 429 often; the chain just moves on.
export const openrouterProvider = jsonChatProvider("openrouter", {
  baseURL: () => "https://openrouter.ai/api/v1",
  apiKey: () => env.OPENROUTER_API_KEY,
  model: "google/gemma-4-31b-it:free",
});
