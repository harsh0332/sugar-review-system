import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'The Sugar Story — Share your experience',
  description: 'Tell us how your visit went.',
  robots: { index: false, follow: false }, // funnel pages should not be indexed
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
