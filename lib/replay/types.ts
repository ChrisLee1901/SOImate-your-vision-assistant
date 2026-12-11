import { z } from "zod";
import { Mode, VisionResult } from "../vision/schema";

export const RecordingSchema = z.object({
  id: z.string().min(1),
  scene: z.string().min(1),
  locale: z.enum(["vi", "en"]),
  mode: Mode.exclude(["money"]),
  question: z.string().optional(),
  result: VisionResult,
  audio: z.string().optional(),
});

export type Recording = z.infer<typeof RecordingSchema>;
