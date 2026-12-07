import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'SinalizAi — Tranquilidade nos Bairros de Salvador',
  description:
    'Consulte o status de tranquilidade dos bairros de Salvador e registre ocorrências comunitárias em tempo real.',
  openGraph: {
    title: 'SinalizAi — Tranquilidade nos Bairros de Salvador',
    description:
      'Consulte o status de tranquilidade dos bairros de Salvador e registre ocorrências comunitárias em tempo real.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'SinalizAi — Tranquilidade nos Bairros de Salvador',
    description:
      'Consulte o status de tranquilidade dos bairros de Salvador e registre ocorrências comunitárias em tempo real.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,400..800;1,9..40,400..800&family=JetBrains+Mono:wght@400;500;600;700&family=Plus+Jakarta+Sans:ital,wght@0,300..800;1,300..800&display=swap"
          rel="stylesheet"
        />
        <style dangerouslySetInnerHTML={{ __html: `
          :root {
            --font-display: 'Plus Jakarta Sans', sans-serif;
            --font-body: 'DM Sans', sans-serif;
            --font-mono: 'JetBrains Mono', monospace;
          }
        ` }} />
      </head>
      <body
        className="min-h-screen bg-[#EFF3FA] text-[#1E40AF] antialiased selection:bg-[#22C55E]/30 selection:text-[#1E40AF] dark:bg-[#1E40AF] dark:text-slate-100 dark:selection:bg-[#34F59D]/30 dark:selection:text-white"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
