import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: "How's My Day — what to wear and how to commute",
  description:
    "One screen that turns today's weather into two decisions: what to wear and how to get to work. Built for people who bike, bus or take the metro.",
  applicationName: "How's My Day",
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: "How's My Day",
  },
};

export const viewport: Viewport = {
  themeColor: '#e0f2fe',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
