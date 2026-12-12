import type { Metadata } from "next";
import { DM_Sans } from "next/font/google";
import "./globals.css";
import { LoaderProvider } from "@/context/LoaderContext";
import { PusherProvider } from "@/context/PusherContext";
import { GlobalSettingsProvider } from "@/components/GlobalSettingsProvider";
import { AppToaster } from "@/components/AppToaster";

const dmSans = DM_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-dm-sans",
});

export const metadata: Metadata = {
  title: "Lean Coffee",
  description: "A collaborative lean coffee board for productive discussions",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${dmSans.variable} ${dmSans.className} h-screen`} suppressHydrationWarning={true}>
      <head>
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&icon_names=shield,thumb_up,thumb_down,equal" />
        <style>{`
          .material-symbols-rounded {
            font-variation-settings:
            'FILL' 0,
            'wght' 400,
            'GRAD' 0,
            'opsz' 24
          }
        `}</style>
      </head>
      <body className="antialiased flex flex-col h-screen overflow-hidden" suppressHydrationWarning={true}>
        <PusherProvider>
          <GlobalSettingsProvider>
            <LoaderProvider>
              {children}
            </LoaderProvider>
          </GlobalSettingsProvider>
          <AppToaster />
        </PusherProvider>
      </body>
    </html>
  );
}
