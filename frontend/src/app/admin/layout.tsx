import type { Metadata } from 'next';

// Admin pages are explicitly excluded from search engine indexing
export const metadata: Metadata = {
  title: {
    absolute: 'PlayDock Admin Console',
  },
  description: 'Internal game publishing console',
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
      'max-snippet': 0,
    },
  },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
