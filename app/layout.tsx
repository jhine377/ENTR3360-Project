import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";

export const metadata: Metadata = {
  metadataBase: new URL("https://epcmst-intelligence.vercel.app"),
  title: "EPCMst Opportunity Intelligence",
  description: "Discover early-stage capital projects, verify public intelligence and prioritize EPCM business development pursuits.",
  openGraph: {
    title: "EPCMst Opportunity Intelligence",
    description: "Find the signal before the RFP.",
    url: "/",
    siteName: "EPCMst Opportunity Intelligence",
    type: "website",
    images: [{url:"/opengraph-image",width:1200,height:630,alt:"EPCMst Opportunity Intelligence — Find the signal before the RFP."}],
  },
  twitter: {card:"summary_large_image",title:"EPCMst Opportunity Intelligence",description:"Find the signal before the RFP.",images:["/opengraph-image"]},
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
