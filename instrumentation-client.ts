import { initBotId } from "botid/client/core";

initBotId({
  protect: [
    { path: "/api/vision", method: "POST" },
    { path: "/api/tts", method: "POST" },
    { path: "/api/stt", method: "POST" },
  ],
});
