import { execSync } from "node:child_process";

if (process.env.CONVEX_DEPLOY_KEY) {
  execSync(
    "npx convex deploy --cmd-url-env-var-name NEXT_PUBLIC_CONVEX_URL --cmd 'npm run build'",
    { stdio: "inherit" },
  );
} else {
  console.log(
    "CONVEX_DEPLOY_KEY not set — skipping Convex deploy, building Next.js only.",
  );
  execSync("npm run build", { stdio: "inherit" });
}
