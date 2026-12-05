import type { Metadata } from "next";
import { Atkinson_Hyperlegible_Next, Pixelify_Sans } from "next/font/google";
import "./globals.css";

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
    className={`${fontBody.variable} ${fontDisplay.variable} h-full antialiased`}
  >
    <body className="flex min-h-full flex-col">{children}</body>
  </html>
);

export default RootLayout;
