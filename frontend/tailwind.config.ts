import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          950: "#090E1A",
          900: "#0F172A",
          800: "#1E293B",
          700: "#334155",
        },
        tealmed: {
          50: "#F0FDFA",
          100: "#CCFBF1",
          200: "#99F6E4",
          400: "#2DD4BF",
          500: "#14B8A6",
          600: "#0D9488",
          700: "#0F766E",
          800: "#115E59",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "sans-serif"],
      },
      boxShadow: {
        clinical: "0 10px 30px -10px rgba(15, 23, 42, 0.12)",
        "clinical-lg": "0 20px 50px -15px rgba(15, 23, 42, 0.18)",
      },
    },
  },
  plugins: [],
};

export default config;

