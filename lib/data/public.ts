import { createClient } from "@/lib/supabase/server";

export async function getPublicProjects(limit=12) {
  const supabase = await createClient();
  return supabase.from("projects").select("id,title,description,project_type,city,country,stage,status,cover_image_url,created_at").eq("visibility","public").order("created_at",{ascending:false}).limit(limit);
}
export async function getPublicProfessionals(limit=12) {
  const supabase = await createClient();
  return supabase.from("profiles").select("id,full_name,professional_title,discipline,country,city,bio,avatar_url,availability").not("full_name","is",null).order("created_at",{ascending:false}).limit(limit);
}
export async function getPublicOrganizations(limit=12) {
  const supabase = await createClient();
  return supabase.from("organizations").select("id,name,category,country,city,description,logo_url,services").eq("is_suspended",false).order("created_at",{ascending:false}).limit(limit);
}
export async function getPublicOpportunities(limit=12) {
  const supabase = await createClient();
  return supabase.from("opportunities").select("id,title,type,country,city,deadline,status,created_at,organizations(name)").eq("status","published").order("created_at",{ascending:false}).limit(limit);
}
