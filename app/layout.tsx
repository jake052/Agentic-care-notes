import type { Metadata } from 'next';
import { Alegreya, DM_Sans } from 'next/font/google';
import { SessionProvider } from '@/lib/session-context';
import './globals.css';

const alegreya = Alegreya({
  subsets: ['latin'],
  weight: ['600'],
  variable: '--font-serif',
  display: 'swap',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400'],
  variable: '--font-sans',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'PHP Care Notes',
  description: 'Daily care notes through guided AI conversations',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${alegreya.variable} ${dmSans.variable}`}>
      <body className="font-sans bg-cream text-walnut min-h-screen">
        <SessionProvider>{children}</SessionProvider>
      </body>
    </html>
  );
}
