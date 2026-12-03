import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "#f3efe4",
        ink: "#1c2118",
        moss: "#1f6b4a",
        mossdeep: "#143d2c",
        clay: "#b24a24",
        line: "#e4d9c8",
        card: "#fffdf8",
      },
      fontFamily: {
        serif: ["var(--font-serif)", "Georgia", "serif"],
        sans: ["var(--font-sans)", "Segoe UI", "sans-serif"],
      },
      boxShadow: {
        sheet: "0 18px 50px rgba(48, 36, 16, 0.14)",
      },
    },
  },
  plugins: [],
};

export default config;
