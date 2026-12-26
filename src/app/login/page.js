"use client"

import { useRouter } from "next/navigation";
import { useId, useState, useSyncExternalStore } from "react";
import glassImage from "@/assets/auth-glass.jpg";
import GoogleSignInButton from "@/components/GoogleSignInButton";
import ConsentNote from "@/components/legal/ConsentNote";
import { checkEmail, login } from "@/lib/auth-api";
import { finishLogin } from "@/lib/finish-login";
import { forwardNextParam } from "@/lib/redirect";
import Image from "next/image";
import Link from "next/link";
import Logo from "@/components/Logo";

const subscribeNever = () => () => {};

function EyeIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M17.94 17.94A10.4 10.4 0 0 1 12 19c-6.5 0-10-7-10-7a17.6 17.6 0 0 1 4.06-4.94M9.9 4.24A9.9 9.9 0 0 1 12 5c6.5 0 10 7 10 7a17.7 17.7 0 0 1-2.16 3.19" />
      <path d="M9.9 9.9a3 3 0 0 0 4.24 4.24" />
      <path d="M1 1l22 22" />
    </svg>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const emailId = useId();
  const passwordId = useId();
  const [step, setStep] = useState("email");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  // "&next=..." of this page, read after hydration so the server and browser render the same link.
  const nextParam = useSyncExternalStore(subscribeNever, forwardNextParam, () => "");
  const signupQuery = [email.trim() && `email=${encodeURIComponent(email.trim())}`, nextParam.slice(1)].filter(Boolean).join("&");
  const signupHref = signupQuery ? `/signup?${signupQuery}` : "/signup";

  const onEmailSubmit = async (event) => {
    event.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) return;
    setError(null);
    setLoading(true);
    try {
      const { exists } = await checkEmail(trimmed);
      if (exists) {
        setStep("password");
      } else {
        router.push(`/signup?email=${encodeURIComponent(trimmed)}${forwardNextParam()}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  const onPasswordSubmit = async (event) => {
    event.preventDefault();
    if (!password) return;
    setError(null);
    setLoading(true);
    try {
      const result = await login(email.trim(), password);
      router.push(await finishLogin(result));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };


  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-6 py-12">
      <Link href="/" className="mb-6">
        <Logo className="h-16" sizes="150px" />
      </Link>
      <div className="w-full max-w-5xl rounded-2xl bg-card p-10 shadow-[0_1px_2px_rgba(0,0,0,0.06)] sm:p-14">
        <div className="grid items-center gap-12 md:grid-cols-2">
          <Image
            src={glassImage}
            alt="Textured frosted glass in warm gold and teal tones"
            width={880}
            height={880}
            loading="eager"
            className="hidden aspect-square w-full object-cover md:block"
          />

          {step === "email" ? (
            <div>
              <h1 className="text-[2rem] font-medium leading-tight tracking-tight text-foreground">
                Log in
              </h1>

              <form onSubmit={(e) => onEmailSubmit(e)} className="mt-8">
                <div className="relative">
                  <label
                    htmlFor={emailId}
                    className="absolute -top-2 left-3 bg-card px-1 text-xs text-muted-foreground"
                  >
                    Email
                  </label>
                  <input
                    id={emailId}
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="h-14 w-full rounded-md border border-ring/40 bg-accent px-4 text-base text-foreground outline-none transition-colors focus:border-foreground"
                  />
                </div>

                {error && (
                  <p role="alert" className="mt-4 text-sm text-destructive">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="mt-8 h-14 w-full rounded-full bg-primary text-base font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
                >
                  {loading ? "Checking…" : "Continue"}
                </button>
              </form>

              {/* Google's button is the only other way in, and only when it is configured. */}
              {process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID && (
                <>
                  <p className="mt-6 text-center text-sm text-muted-foreground">Or continue with</p>
                  <GoogleSignInButton className="mt-4" />
                  <p className="mt-2 text-center text-xs text-muted-foreground">
                    First time here? Google works too: it creates your account.
                  </p>
                </>
              )}

              <p className="mt-6 text-center text-sm text-muted-foreground">
                New here?{" "}
                <Link href={signupHref} className="font-medium text-foreground underline underline-offset-2">
                  Sign up with email
                </Link>
              </p>

              <ConsentNote className="mt-6" />
            </div>
          ) : (
            <div>
              <h1 className="text-[2rem] font-medium leading-tight tracking-tight text-foreground">
                Welcome back
              </h1>

              <form onSubmit={onPasswordSubmit} className="mt-8">
                <div className="relative">
                  <label
                    htmlFor={passwordId}
                    className="absolute -top-2 left-3 bg-card px-1 text-xs text-muted-foreground"
                  >
                    Password
                  </label>
                  <input
                    id={passwordId}
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-14 w-full rounded-md border border-ring bg-accent px-4 pr-12 text-base text-foreground outline-none transition-colors focus:border-foreground"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    aria-pressed={showPassword}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-foreground/70 transition-colors hover:text-foreground"
                  >
                    {showPassword ? <EyeIcon /> : <EyeOffIcon />}
                  </button>
                </div>

                <div className="mt-2 text-right">
                  <a
                    href="#"
                    className="text-sm text-muted-foreground underline underline-offset-2 hover:text-foreground"
                  >
                    Forgot Password?
                  </a>
                </div>

                {error && (
                  <p role="alert" className="mt-4 text-sm text-destructive">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="mt-8 h-14 w-full rounded-full bg-primary text-base font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
                >
                  {loading ? "Logging in…" : "Log in"}
                </button>
              </form>

              <p className="mt-6 text-center text-sm text-muted-foreground">
                Don&apos;t have an account?{" "}
                <Link href={signupHref} className="font-medium text-foreground underline underline-offset-2">
                  Sign up.
                </Link>
              </p>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}