import { inngest } from "@/lib/inngest";
import { analyzeApplication, purgeExpiredApplications } from "@/lib/queue";
import { serve } from "inngest/next";

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [analyzeApplication, purgeExpiredApplications],
});