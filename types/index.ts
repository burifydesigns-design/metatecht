export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type AccountType =
  | "individual"
  | "organization"
  | "client"
  | "student"
  | "supplier"
  | "contractor"
  | "other";

export type PlatformRole = "user" | "admin" | "moderator";
export type OrganizationRole =
  | "owner"
  | "administrator"
  | "project_manager"
  | "member"
  | "viewer";

export interface Profile {
  id: string;
  account_type: AccountType | null;
  full_name: string | null;
  display_name: string | null;
  professional_title: string | null;
  discipline: string | null;
  country: string | null;
  city: string | null;
  bio: string | null;
  avatar_url: string | null;
  availability: string | null;
  onboarding_completed: boolean;
  created_at: string;
  updated_at: string;
}
