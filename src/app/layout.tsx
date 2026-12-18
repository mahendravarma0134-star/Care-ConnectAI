import type { ReactNode } from 'react';

export const metadata = {
  title: 'Care Connect AI Backend API',
  description: 'Next.js API route server for Care Connect AI / SWASTHYA',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
