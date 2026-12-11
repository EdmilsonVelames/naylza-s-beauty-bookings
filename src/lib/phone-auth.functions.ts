import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const schema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("signin"), phone: z.string().min(10).max(30), password: z.string().min(1).max(72) }),
  z.object({ mode: z.literal("signup"), phone: z.string().min(10).max(30), password: z.string().min(6).max(72), name: z.string().trim().min(2).max(100) }),
]);

export const phonePasswordAuth = createServerFn({ method: "POST" })
  .inputValidator((input) => schema.parse(input))
  .handler(async ({ data }) => {
    const { authenticatePhone } = await import("./phone-auth.server");
    return authenticatePhone(data);
  });