import NextAuth from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import { PrismaAdapter } from '@auth/prisma-adapter';
import { prisma } from '@/lib/prisma';

const handler = NextAuth({
  adapter: PrismaAdapter(prisma),
  providers: [
    CredentialsProvider({
      name: 'Demo / Email',
      credentials: {
        email: { label: 'Email', type: 'email' },
        name: { label: 'Name (optional)', type: 'text' },
      },
      async authorize(credentials) {
        if (!credentials?.email) return null;
        const email = credentials.email.toLowerCase();

        // Auto-provision user for frictionless demo (production would use real email verification or OAuth)
        let user = await prisma.user.findUnique({ where: { email } });
        if (!user) {
          user = await prisma.user.create({
            data: {
              email,
              name: credentials.name || email.split('@')[0],
              credits: 5, // generous demo starting balance
            },
          });
        }
        return { id: user.id, email: user.email, name: user.name };
      },
    }),
    // Add GoogleProvider etc here in production using env vars
  ],
  session: { strategy: 'jwt' },
  callbacks: {
    async session({ session, token }) {
      if (session.user && token.sub) {
        (session.user as any).id = token.sub;
        // Attach credits for UI
        const dbUser = await prisma.user.findUnique({ where: { id: token.sub }, select: { credits: true, isAdmin: true } });
        (session.user as any).credits = dbUser?.credits ?? 0;
        (session.user as any).isAdmin = dbUser?.isAdmin ?? false;
      }
      return session;
    },
  },
  pages: {
    signIn: '/builder', // reuse builder for sign-in flow (simple)
  },
});

export { handler as GET, handler as POST };
