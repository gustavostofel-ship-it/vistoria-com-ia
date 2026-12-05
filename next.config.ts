import type { NextConfig } from "next";

const config: NextConfig = {
  // O prompt fica em /prompts (editável sem mexer em código) e é lido em runtime.
  outputFileTracingIncludes: { "/api/**/*": ["./prompts/**/*"] },
  serverExternalPackages: ["sharp"],
};

export default config;
