import { expo } from "@better-auth/expo";
import { createClient, type GenericCtx } from "@convex-dev/better-auth";
import { convex } from "@convex-dev/better-auth/plugins";
import { betterAuth } from "better-auth";

import type { DataModel } from "./_generated/dataModel";

import { components } from "./_generated/api";
import { query } from "./_generated/server";
import authConfig from "./auth.config";

const siteUrl = process.env.SITE_URL || "http://localhost:8081";
const nativeAppUrl = process.env.NATIVE_APP_URL || "alfred://";

// Expo dev URLs that need to be trusted
const expoDev = [
  "exp://localhost:8081",
  "exp://127.0.0.1:8081",
  "exp://192.168.1.38:8081",
  "http://localhost:8081",
  "http://127.0.0.1:8081",
];

export const authComponent = createClient<DataModel>(components.betterAuth);

function createAuth(ctx: GenericCtx<DataModel>) {
  return betterAuth({
    baseURL: siteUrl,
    trustedOrigins: [siteUrl, nativeAppUrl, "https://appleid.apple.com", ...expoDev],
    database: authComponent.adapter(ctx),
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: false,
    },
    account: {
      accountLinking: {
        enabled: true,
        // Trust Apple and Google to auto-link accounts even if email isn't marked verified
        // (Apple's private relay emails are always verified by Apple)
        trustedProviders: ["apple", "google"],
      },
    },
    // Prevent setting name to email for social sign-ins (especially Apple)
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            // If the name is an email address or empty, set a placeholder
            // Better-Auth requires name to be a non-empty string
            // We'll use empty string as a marker that onboarding needs to ask for name
            if (!user.name || user.name.includes("@")) {
              return {
                data: {
                  ...user,
                  name: "", // Empty string = needs name from onboarding
                },
              };
            }
            return { data: user };
          },
        },
      },
    },
    socialProviders: {
      apple: {
        // Service ID for web-based OAuth (not used for native)
        clientId: process.env.APPLE_CLIENT_ID || "app.getalfred.mobile",
        // Client secret not required for native iOS Sign In with Apple
        clientSecret: process.env.APPLE_CLIENT_SECRET || "unused-for-native",
        // App bundle identifiers for native iOS ID token validation
        // Supports both production bundle ID and Expo Go bundle ID for development
        appBundleIdentifier: process.env.EXPO_PUBLIC_APPLE_BUNDLE_ID || "host.exp.Exponent",
      },
      google: {
        clientId: process.env.GOOGLE_CLIENT_ID || "876242159519-vl8m21ar3qrs24q1d3kjslqu4hs9vs0m.apps.googleusercontent.com",
        // Client secret not required for native mobile Sign In
        // ID tokens are validated using Google's public JWKS
        clientSecret: process.env.GOOGLE_CLIENT_SECRET || "unused-for-native",
      },
    },
    plugins: [
      expo(),
      convex({
        authConfig,
        jwksRotateOnTokenGenerationError: true,
      }),
    ],
  });
}

export { createAuth };

export const getCurrentUser = query({
  args: {},
  handler: async (ctx) => {
    return await authComponent.safeGetAuthUser(ctx);
  },
});
