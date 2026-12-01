import { createSignInHandler } from "@/lib/auth/sign-in-handler";

export const POST = createSignInHandler("/auth/login", ["email", "password"]);
