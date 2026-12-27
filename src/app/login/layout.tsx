import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Sign In',
  description: 'Sign in to your Resourceful account to open your assessment cases, review evidence, and track filing and hearing status.',
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
