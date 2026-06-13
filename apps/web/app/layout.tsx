import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { ClerkProvider } from '@clerk/nextjs';
import { ThemeProvider } from '@/components/shared/ThemeProvider';
import '@/app/globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });

export const metadata: Metadata = {
  title: {
    default: 'JobFlow — land 3× more interviews this recruiting season',
    template: '%s · JobFlow',
  },
  description:
    'AI-powered application command center for students. Find fresh openings, match your resume, tailor in minutes, and track every application in one place.',
  openGraph: {
    title: 'JobFlow',
    description: 'Land 3× more interviews this recruiting season.',
    type: 'website',
  },
  metadataBase: new URL('https://jobflow.ai'),
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider>
      <html lang="en" suppressHydrationWarning className={inter.variable}>
        <body className="font-sans antialiased">
          <ThemeProvider attribute="class" defaultTheme="dark" enableSystem>
            {children}
          </ThemeProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
