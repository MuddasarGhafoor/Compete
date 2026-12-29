import type { Metadata } from "next";
import { showGoogle } from "@/lib/google";
import { AuthForm } from "../auth-form";

export const metadata: Metadata = {
  title: "Create account",
};

export default function SignUpPage() {
  return <AuthForm mode="sign-up" google={showGoogle} />;
}
