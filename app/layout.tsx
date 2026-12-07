import type { Metadata } from "next";
import { Atkinson_Hyperlegible_Next, Pixelify_Sans } from "next/font/google";

import CustomFooter from "@/components/custom/custom-footer";

import "./globals.css";
import { cn } from "@/lib/utils";

const fontBody = Atkinson_Hyperlegible_Next({
  variable: "--font-body-face",
  subsets: ["latin"],
  display: "swap",
});

const fontDisplay = Pixelify_Sans({
  variable: "--font-display-face",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "AI Office",
  description: "A virtual office staffed by AI agents",
};

const RootLayout = ({ children }: LayoutProps<"/">) => (
  <html
    lang="en"
    className={cn("h-full antialiased", fontBody.variable, fontDisplay.variable)}
  >
    <body className="flex min-h-full flex-col">
      <div className="flex-1">{children}</div>
      <CustomFooter />
    </body>
  </html>
);

export default RootLayout;
