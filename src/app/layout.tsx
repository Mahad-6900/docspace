import type { Metadata, Viewport } from 'next';
import { Inter, Source_Serif_4 } from 'next/font/google';
import { Toaster } from 'sonner';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const sourceSerif = Source_Serif_4({
  subsets: ['latin'],
  variable: '--font-source-serif',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'DocSpace — Collaborative documents',
    template: '%s · DocSpace',
  },
  description:
    'DocSpace is a calm, collaborative document workspace for small teams. Write, organize, import and share documents.',
};

export const viewport: Viewport = {
  themeColor: '#F7F5F1',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${sourceSerif.variable}`}>
      <body className="min-h-screen bg-background font-sans antialiased">
        {children}
        <Toaster
          position="bottom-right"
          theme="light"
          closeButton
          toastOptions={{
            style: {
              background: '#ffffff',
              border: '1px solid #E7E2D9',
              color: '#1F1D1A',
              borderRadius: '0.75rem',
              boxShadow: '0 4px 12px rgba(29, 26, 22, 0.08)',
              fontSize: '0.875rem',
            },
          }}
        />
      </body>
    </html>
  );
}
