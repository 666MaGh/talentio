import { CHALLENGE_COOKIE, verifyPasskeyLogin } from "@/lib/passkeys";
import { passkeyLoginDeps } from "@/lib/passkeys.server";
import { prisma } from "@/lib/prisma";
import { relyingParty } from "@/lib/relying-party";
import { loginSchema } from "@/lib/schemas";
import { isTokenUsable } from "@/lib/session-check";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";

export const { handlers, signIn, signOut, auth } = NextAuth({
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
  },
  providers: [
    Credentials({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const user = await prisma.user.findUnique({
          where: { email: parsed.data.email },
        });
        if (!user) return null;

        const valid = await bcrypt.compare(parsed.data.password, user.password);
        if (!valid) return null;

        return { id: user.id, email: user.email, role: user.role };
      },
    }),
    // Only an existing account can have a passkey: they are added from the
    // account page, so this provider never creates a User.
    Credentials({
      id: "passkey",
      name: "Passkey",
      credentials: { response: {} },
      async authorize(credentials) {
        const rp = relyingParty();
        if (!rp || typeof credentials?.response !== "string") return null;
        return verifyPasskeyLogin(
          passkeyLoginDeps,
          {
            response: credentials.response,
            challengeId: (await cookies()).get(CHALLENGE_COOKIE)?.value,
          },
          rp,
        );
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = (user as { role?: string }).role;
        return token;
      }

      // A cookie outlives the account it names: without this check the header
      // says "signed in" while every page redirects to /login. Returning null
      // makes Auth.js delete the cookie instead.
      const usable = await isTokenUsable({
        id: token.id as string | undefined,
        sub: token.sub,
        email: token.email,
      });
      return usable ? token : null;
    },
    session({ session, token }) {
      if (token && session.user) {
        session.user.id = token.id as string;
        (session.user as { role?: string }).role = token.role as string;
      }
      return session;
    },
  },
});
