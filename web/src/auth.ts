import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { customSession } from "better-auth/plugins";
import { randomUUID } from "node:crypto";

import prisma from "./app/(backend)/services/db";
import { getAccess, linkOrCreateMember } from "@/backend/services/auth";
import { getAllowedEmailDomain, isAllowedEmail } from "@/lib/auth/allowed-domain";

// Login apenas com Google, restrito ao domínio em ALLOWED_EMAIL_DOMAIN (padrão polijunior.com.br).
export const auth = betterAuth({
    baseURL: process.env.BETTER_AUTH_URL || "http://localhost:3000",
    database: prismaAdapter(prisma, {
        provider: "postgresql",
    }),
    advanced: {
        database: {
            // ids uuid: na migração os usuários antigos mantêm o mesmo id do Supabase Auth
            generateId: () => randomUUID(),
        },
    },
    // erros do callback do Google (ex.: e-mail fora do domínio) voltam para /login?error=...&error_description=...
    onAPIError: {
        errorURL: "/login",
    },
    emailAndPassword: {
        enabled: false,
    },
    socialProviders: {
        google: {
            clientId: process.env.GOOGLE_ID as string,
            clientSecret: process.env.GOOGLE_SECRET as string,
            hd: getAllowedEmailDomain(), // sugere a conta do domínio na tela do Google (não é validação)
            overrideUserInfoOnSignIn: true, // B1c: name and photo (user.image) refreshed at every login
            // A6: free/busy of the person's own calendar, read by the server with a refresh token;
            // events.readonly for all-day events (trips), which freeBusy skips when marked "free"
            scope: ["https://www.googleapis.com/auth/calendar.freebusy", "https://www.googleapis.com/auth/calendar.events.readonly"],
            accessType: "offline",
        },
    },
    databaseHooks: {
        user: {
            create: {
                // validação de verdade: bloqueia criação de usuário fora do domínio
                before: async (user) => {
                    if (!isAllowedEmail(user.email)) {
                        throw new APIError("FORBIDDEN", {
                            message: `Use um e-mail @${getAllowedEmailDomain()}`,
                        });
                    }
                    return { data: user };
                },
                // liga ao member pelo e-mail (ou cria um sem papéis); ADMIN_EMAILS vira isAdmin
                after: async (user) => {
                    await linkOrCreateMember(user);
                },
            },
        },
    },
    account: {
        encryptOAuthTokens: true, // A6: the refresh token reads calendars; keep it encrypted at rest
    },
    user: {
        deleteUser: {
            enabled: true,
        },
    },
    plugins: [
        customSession(async ({ user, session }) => {
            const access = await getAccess(session.userId);
            return {
                access,
                user,
                session,
            };
        }),
        nextCookies(),
    ],
});
