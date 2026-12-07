import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        studio: {
          bg: "#101114",
          panel: "#17181d",
          line: "#292a31",
          muted: "#8e909b",
          accent: "#b5f36d",
        },
      },
    },
  },
  plugins: [],
};

export default config;
