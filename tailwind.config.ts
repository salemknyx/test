import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#eef6ff",
          100: "#d9eaff",
          200: "#bcdaff",
          300: "#8ec2ff",
          400: "#599eff",
          500: "#337bff",
          600: "#1b5af5",
          700: "#1444e1",
          800: "#1739b6",
          900: "#19348f",
          950: "#14215a",
        },
      },
    },
  },
  plugins: [],
};

export default config;
