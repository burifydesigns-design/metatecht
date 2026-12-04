import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export const registerSchema = z.object({
  fullName: z.string().min(2, "Full name is required"),
  email: z.string().email(),
  password: z.string().min(8, "Password must be at least 8 characters"),
  accountType: z.enum(["individual", "organization", "client", "student", "supplier", "contractor", "other"]),
});

export const profileSchema = z.object({
  full_name: z.string().min(2).optional().or(z.literal("")),
  display_name: z.string().optional().or(z.literal("")),
  professional_title: z.string().optional().or(z.literal("")),
  discipline: z.string().optional().or(z.literal("")),
  country: z.string().optional().or(z.literal("")),
  city: z.string().optional().or(z.literal("")),
  bio: z.string().max(2000).optional().or(z.literal("")),
  availability: z.string().optional().or(z.literal("")),
  website: z.string().url().optional().or(z.literal("")),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
