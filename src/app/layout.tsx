import type { Metadata } from 'next';
import localFont from 'next/font/local';
import { Newsreader } from 'next/font/google';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/next';

import { OrganizationJsonLd, WebSiteJsonLd } from '@/components/seo/JsonLd';
import { getAppUrl } from '@/lib/utils/app-url';
import './globals.css';

const geistSans = localFont({
  src: './fonts/GeistVF.woff',
  variable: '--font-sans',
  weight: '100 900',
  display: 'swap',
});

const geistMono = localFont({
  src: './fonts/GeistMonoVF.woff',
  variable: '--font-mono',
  weight: '100 900',
  display: 'swap',
});

const newsreader = Newsreader({
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
  style: ['normal', 'italic'],
});

const baseUrl = getAppUrl();

export const metadata: Metadata = {
  metadataBase: new URL(baseUrl),
  title: {
    default: 'Resourceful | Property Assessment Case Operating System',
    template: '%s | Resourceful',
  },
  description:
    'Open a property-assessment case: check the notice, build the evidence, complete the correct filing, prepare for the hearing, and record the decision.',
  keywords: [
    'property tax appeal',
    'property assessment case',
    'property assessment review',
    'property tax protest',
    'comparable sales analysis',
    'condition evidence',
    'property tax filing support',
    'assessment appeal evidence',
    'property valuation analysis',
    'pre-purchase property review',
    'pre-listing property review',
  ],
  openGraph: {
    title: 'Resourceful | Property Assessment Case Operating System',
    description:
      'Keep the assessment notice, evidence, filing, hearing, and decision in one reviewable case file.',
    type: 'website',
    siteName: 'Resourceful',
    url: baseUrl,
    locale: 'en_US',
    images: [
      {
        url: `${baseUrl}/og-image.png`,
        width: 1200,
        height: 630,
        alt: 'Resourceful property assessment case file',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Resourceful | Property Assessment Case Operating System',
    description:
      'Check the assessment, build the evidence, file correctly, and record the decision.',
    images: [`${baseUrl}/og-image.png`],
  },
  icons: {
    icon: '/favicon.svg',
    apple: '/favicon.svg',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <OrganizationJsonLd />
        <WebSiteJsonLd />
      </head>
      <body className={`${geistSans.variable} ${geistMono.variable} ${newsreader.variable} font-sans antialiased bg-navy-deep text-cream min-h-screen`}>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-gold focus:text-navy-deep focus:rounded-lg focus:font-medium focus:text-sm"
        >
          Skip to main content
        </a>
        <main id="main-content">
          {children}
        </main>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
