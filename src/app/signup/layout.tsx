import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Create Account',
  description: 'Create your Resourceful account to open a property-assessment case, track evidence and filing status, and access your workfile anytime.',
};

export default function SignupLayout({ children }: { children: React.ReactNode }) {
  return children;
}
