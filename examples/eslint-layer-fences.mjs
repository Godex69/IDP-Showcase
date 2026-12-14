// Reference excerpt from IDP's eslint.config.mjs demonstrating
// build-time unidirectional architectural boundary enforcement.

export const architecturalLayerFences = [
  {
    files: ["components/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "@/server/**",
                "@/app/api/**",
                "ioredis",
                "mem0ai",
                "@openrouter/ai-sdk-provider",
                "@ai-sdk/openai",
              ],
              message:
                "Client components must not import from server modules or provider/memory SDKs.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["app/api/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            { name: "ioredis", message: "API routes must delegate to server/services/." },
            { name: "mem0ai", message: "API routes must delegate to server/services/." },
            { name: "@openrouter/ai-sdk-provider", message: "API routes must delegate to server/services/." },
            { name: "@ai-sdk/openai", message: "API routes must delegate to server/services/." },
          ],
        },
      ],
    },
  },
  {
    files: ["server/services/**", "server/providers/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/app/**"],
              message: "Server layer must not import from Next.js App Router files.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["server/repositories/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/app/**", "@/components/**"],
              message: "Repositories must not import from UI components or app routes.",
            },
          ],
        },
      ],
    },
  },
];
