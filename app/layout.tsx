import type { Metadata, Viewport } from 'next';
import { Zen_Kaku_Gothic_New, Zen_Old_Mincho } from 'next/font/google';
import AppShell from './app-shell';
import './globals.css';

// 和文フォントは unicode-range で分割配信されるため preload しない
const mincho = Zen_Old_Mincho({
  weight: ['400', '600'],
  subsets: ['latin'],
  preload: false,
  display: 'swap',
  variable: '--font-mincho',
});
const gothic = Zen_Kaku_Gothic_New({
  weight: ['400', '500', '700'],
  subsets: ['latin'],
  preload: false,
  display: 'swap',
  variable: '--font-gothic',
});

export const metadata: Metadata = {
  title: 'peerpost',
  description: '同僚へのフィードバックを、開封日に届ける記名式の手紙。',
};
export const viewport: Viewport = { themeColor: '#F6F7F9' };

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ja" className={`${mincho.variable} ${gothic.variable}`}>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
