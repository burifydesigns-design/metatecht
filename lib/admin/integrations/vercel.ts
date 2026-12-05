export type VercelDeploymentHealth = {
  state: "healthy" | "info" | "unavailable" | "not_configured";
  detail: string;
  deploymentUrl?: string;
};

export async function getVercelDeploymentHealth(): Promise<VercelDeploymentHealth> {
  const token = process.env.VERCEL_TOKEN;
  const projectId = process.env.VERCEL_PROJECT_ID;
  if (!token || !projectId) {
    return {
      state: "not_configured",
      detail: "Set VERCEL_TOKEN and VERCEL_PROJECT_ID to enable live deployment checks.",
    };
  }

  try {
    const url = new URL("https://api.vercel.com/v6/deployments");
    url.searchParams.set("projectId", projectId);
    url.searchParams.set("limit", "1");
    if (process.env.VERCEL_TEAM_ID) url.searchParams.set("teamId", process.env.VERCEL_TEAM_ID);

    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) {
      return { state: "unavailable", detail: `Vercel API returned HTTP ${response.status}.` };
    }
    const payload = await response.json() as {
      deployments?: { state?: string; url?: string; createdAt?: number }[];
    };
    const deployment = payload.deployments?.[0];
    if (!deployment) return { state: "unavailable", detail: "Vercel returned no deployments for the configured project." };

    const state = (deployment.state ?? "UNKNOWN").toUpperCase();
    const deploymentUrl = deployment.url ? `https://${deployment.url}` : undefined;
    const detail = `Latest deployment state: ${state}${deployment.createdAt ? ` · ${new Date(deployment.createdAt).toLocaleString()}` : ""}.`;
    if (state === "READY") return { state: "healthy", detail, deploymentUrl };
    if (["BUILDING", "QUEUED", "INITIALIZING"].includes(state)) return { state: "info", detail, deploymentUrl };
    return { state: "unavailable", detail, deploymentUrl };
  } catch (error) {
    return {
      state: "unavailable",
      detail: error instanceof Error ? `Vercel API check failed: ${error.message}` : "Vercel API check failed.",
    };
  }
}
