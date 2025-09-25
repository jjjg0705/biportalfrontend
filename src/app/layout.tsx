import type { Metadata, Viewport } from "next";
import { AppProvider } from "@/contexts/AppContext";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import AuthStatusDebug from "@/components/AuthStatusDebug";
import "./globals.css";

export const metadata: Metadata = {
  title: "Yingfu BI Dashboard",
  keywords: "dashboard, business intelligence, reporting, analytics",
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#3B82F6',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">
        <ErrorBoundary>
          <AppProvider>
            {children}
            <AuthStatusDebug />
          </AppProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}
