import type { Config } from "tailwindcss";

export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: { beige: "var(--beige)", paper: "var(--paper)", ink: "var(--ink)", muted: "var(--muted)", clay: "var(--clay)", line: "var(--line)", butter: "var(--butter)", gold: "var(--gold)" },
      fontFamily: { sans: ["var(--font-sans)", "system-ui", "sans-serif"] },
    },
  },
} satisfies Config;
