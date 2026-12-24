import type { Metadata } from 'next';
import localFont from 'next/font/local';
import './globals.css';

const display = localFont({
  src: './fonts/cormorant-garamond-latin.woff2',
  weight: '400 600',
  variable: '--font-cormorant',
  display: 'swap',
  preload: false,
});

const tight = localFont({
  src: './fonts/inter-tight-latin.woff2',
  weight: '100 900',
  variable: '--font-inter-tight',
  display: 'swap',
});

const body = localFont({
  src: './fonts/inter-latin.woff2',
  weight: '100 900',
  variable: '--font-inter',
  display: 'swap',
});

const mono = localFont({
  src: './fonts/jetbrains-mono-latin.woff2',
  weight: '100 800',
  variable: '--font-jetbrains',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'ReelStory — Movie Storytelling Studio',
  description: 'Transform Letterboxd movie activity into cinematic social media stories. Free, open-source, watermark-free.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-theme="light"
      className={`${display.variable} ${tight.variable} ${body.variable} ${mono.variable}`}
    >
      <head>
        <link rel="preconnect" href="https://image.tmdb.org" crossOrigin="anonymous" />
      </head>
      <body className="antialiased">
        {children}
      </body>
    </html>
  );
}
