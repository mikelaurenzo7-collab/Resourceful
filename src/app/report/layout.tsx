import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Case file | Resourceful',
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default function ReportLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
