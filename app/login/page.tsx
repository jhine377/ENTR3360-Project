"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";

export default function LoginPage() {
  const router = useRouter();
  const { user, loading, signUp, signIn, signOut } = useAuth();

  const [mode,setMode]=useState<"signin"|"signup">("signin");
  const [confirmPassword,setConfirmPassword]=useState("");
  useEffect(()=>{if(new URLSearchParams(window.location.search).get("mode")==="signup")setMode("signup");},[]);
  function switchMode(next:"signin"|"signup"){if(next===mode)return;setMode(next);setPassword("");setConfirmPassword("");setMessage(null);}
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function validateCredentials() {
    if (!email.trim()) {
      setMessage("Enter your email address.");
      return false;
    }

    if (!password) {
      setMessage("Enter your password.");
      return false;
    }

    if (password.length < 6) {
      setMessage("Password must be at least 6 characters.");
      return false;
    }

    return true;
  }

  async function handleSignUp() {
    setMessage(null);

    if (!validateCredentials()) return;
    if(password!==confirmPassword){setMessage("Passwords do not match.");return;}

    setSubmitting(true);
    const { error, requiresEmailConfirmation } = await signUp(
      email.trim(),
      password
    );

    if (error) {
      setMessage(error);
    } else if (requiresEmailConfirmation) {
      setMode("signin");setPassword("");setConfirmPassword("");
      setMessage("Account created. Check your email and confirm your account before signing in.");
    } else {
      router.push("/dashboard");
      router.refresh();
    }

    setSubmitting(false);
  }

  async function handleSignIn() {
    setMessage(null);

    if (!validateCredentials()) return;

    setSubmitting(true);
    const { error } = await signIn(email.trim(), password);

    if (error) {
      if (error.toLowerCase().includes("email not confirmed")) {
        setMessage(
          "Your account exists, but your email still needs to be confirmed before you can sign in."
        );
      } else if (error.toLowerCase().includes("invalid login credentials")) {
        setMessage("Incorrect email or password. Please try again.");
      } else {
        setMessage(error);
      }
    } else {
      router.push("/dashboard");
      router.refresh();
    }

    setSubmitting(false);
  }

  async function handleReset() {
    if (!email.trim()) { setMessage("Enter your email address first."); return; }
    setSubmitting(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin + "/reset-password" });
      setMessage(error ? "Unable to request a reset right now. Please try again later." : "If that email has an account, a password reset link has been sent.");
    } catch { setMessage("Unable to request a reset right now. Please try again later."); }
    finally { setSubmitting(false); }
  }

  async function handleSignOut() {
    setSubmitting(true);
    setMessage(null);
    const { error } = await signOut();
    setMessage(error ?? "Signed out successfully.");
    setSubmitting(false);
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 px-6">
        <p className="text-sm text-slate-400">Checking session…</p>
      </main>
    );
  }

  if (user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 px-6 py-12">
        <div className="w-full max-w-md rounded-2xl border border-white/10 bg-white p-8 shadow-2xl">
          <div className="flex items-center">
            <img
              src="/epcmst-logo.png"
              alt="EPCMst"
              className="h-11 w-auto object-contain"
            />
          </div>

          <div className="mt-8 rounded-xl bg-emerald-50 p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-emerald-700">Active session</p>
            <h1 className="mt-2 text-2xl font-black text-slate-950">You’re signed in</h1>
            <p className="mt-2 text-sm text-slate-600">{user.email}</p>
          </div>

          <Link href="/dashboard" className="mt-6 flex w-full justify-center rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700">
            Open dashboard
          </Link>

          <button onClick={handleSignOut} disabled={submitting} className="mt-3 w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
            {submitting ? "Signing out…" : "Sign out"}
          </button>

          {message && <p className="mt-4 text-sm text-slate-500">{message}</p>}
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-950 px-6 py-12">
      <div className="mx-auto grid min-h-[calc(100vh-6rem)] max-w-6xl items-center gap-10 lg:grid-cols-[1.15fr_0.85fr]">
        <section className="hidden text-white lg:block">
          <div className="inline-flex items-center">
            <img
              src="/epcmst-logo.png"
              alt="EPCMst"
              className="h-14 w-auto object-contain"
            />
          </div>

          <h1 className="mt-10 max-w-xl text-5xl font-black leading-[1.05] tracking-[-0.04em]">
            Find project momentum before procurement starts.
          </h1>
          <p className="mt-5 max-w-lg text-base leading-7 text-slate-400">
            A business development workspace for early-stage capital project discovery, signal review, and pursuit prioritization.
          </p>

          <div className="mt-10 grid max-w-lg grid-cols-3 gap-3">
            {["Discover", "Evaluate", "Prioritize"].map((item, index) => (
              <div key={item} className="rounded-xl border border-white/10 bg-white/5 p-4">
                <p className="text-xs font-black text-blue-300">0{index + 1}</p>
                <p className="mt-2 text-sm font-semibold">{item}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-white/10 bg-white p-7 shadow-2xl sm:p-9">
          <div className="lg:hidden">
            <img
              src="/epcmst-logo.png"
              alt="EPCMst"
              className="h-10 w-auto object-contain"
            />
          </div>

          <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-700">Secure access</p>
          <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1" aria-label="Account access">
            <button type="button" aria-pressed={mode==="signin"} disabled={submitting} onClick={()=>switchMode("signin")} className={"rounded-lg px-3 py-3 text-sm font-bold "+(mode==="signin"?"bg-white text-blue-700 shadow-sm":"text-slate-600 hover:text-slate-950")}>Sign in</button>
            <button type="button" aria-pressed={mode==="signup"} disabled={submitting} onClick={()=>switchMode("signup")} className={"rounded-lg px-3 py-3 text-sm font-bold "+(mode==="signup"?"bg-white text-blue-700 shadow-sm":"text-slate-600 hover:text-slate-950")}>Create account</button>
          </div>
          <h2 className="mt-6 text-3xl font-black tracking-tight text-slate-950">{mode==="signin"?"Sign in to your workspace":"Create your account"}</h2>
          <p className="mt-2 text-sm leading-6 text-slate-500">{mode==="signin"?"Discover new projects, access opportunity intelligence, and manage your commercial pursuits.":"Register with your email address to create your personal opportunity workspace."}</p>
          <form className="mt-7 space-y-5" onSubmit={e=>{e.preventDefault();if(!submitting)void(mode==="signin"?handleSignIn():handleSignUp())}}>
            <label className="block"><span className="mb-2 block text-xs font-bold uppercase tracking-wide text-slate-500">Email address</span><input type="email" required value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email" className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-100" placeholder="you@example.com"/></label>
            <label className="block"><span className="mb-2 block text-xs font-bold uppercase tracking-wide text-slate-500">Password</span><input key={mode} type="password" required value={password} onChange={e=>setPassword(e.target.value)} autoComplete={mode==="signup"?"new-password":"current-password"} minLength={mode==="signup"?6:undefined} className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-100" placeholder={mode==="signup"?"Create a password":"Enter your password"}/>{mode==="signup"&&<span className="mt-2 block text-xs text-slate-500">At least 6 characters.</span>}</label>
            {mode==="signup"&&<label className="block"><span className="mb-2 block text-xs font-bold uppercase tracking-wide text-slate-500">Confirm password</span><input type="password" required value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} autoComplete="new-password" className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-100" placeholder="Re-enter your password"/></label>}
            {mode==="signup"&&<p className="text-xs leading-5 text-slate-500">By creating an account you agree to the processing described in our <Link href="/privacy" className="text-blue-700 underline">privacy and data use notice</Link>. You may need to verify your email before signing in.</p>}
            <button type="submit" disabled={submitting} className="w-full rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-sm shadow-blue-600/20 hover:bg-blue-700 disabled:opacity-50">{submitting?"Please wait…":mode==="signin"?"Sign in":"Create account"}</button>
            {mode==="signin"&&<button type="button" onClick={handleReset} disabled={submitting} className="text-sm font-semibold text-blue-700 hover:underline disabled:opacity-50">Forgot password?</button>}
            {message&&<p role="status" className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700">{message}</p>}
            <Link href="/" className="block text-sm text-slate-500 hover:underline">Back to homepage</Link>
          </form>
        </section>
      </div>
    </main>
  );
}
