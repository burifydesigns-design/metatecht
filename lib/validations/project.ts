import { z } from "zod";

export const projectSchema = z.object({
  title: z.string().min(3),
  description: z.string().optional().or(z.literal("")),
  project_type: z.string().optional().or(z.literal("")),
  location: z.string().optional().or(z.literal("")),
  country: z.string().optional().or(z.literal("")),
  city: z.string().optional().or(z.literal("")),
  client_name: z.string().optional().or(z.literal("")),
  developer_name: z.string().optional().or(z.literal("")),
  budget_currency: z.string().default("USD"),
  stage: z.enum(["concept","feasibility","design","planning","tender","procurement","construction","commissioning","completed"]).default("concept"),
  status: z.enum(["draft","active","on_hold","completed","archived"]).default("draft"),
  visibility: z.enum(["public","private","organization"]).default("private"),
});
