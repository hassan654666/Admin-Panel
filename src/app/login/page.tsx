"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [checking, setChecking] = useState(true);

  /**
   * 🔐 Prevent logged-in users from seeing this page
   */
  useEffect(() => {
    const checkSession = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.user) {
        setChecking(false);
        return;
      }

      const { data: profile, error } = await supabase
        .from("profiles")
        .select("is_admin")
        .eq("authid", session.user.id)
        .single();

      if (error || !profile?.is_admin) {
        await supabase.auth.signOut();
        alert("Either you are not an admin or an error occurred!");
        setChecking(false);
        return;
      }

      // ✅ Admin already logged in
      router.replace("/users");
    };

    checkSession();
  }, [router]);

  /**
   * 🔑 Login handler
   */
  const handleLogin = async () => {
    if (!email || !password) {
      alert("Please enter email and password");
      return;
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      alert(error.message);
      return;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("is_admin")
      .eq("authid", data.user.id)
      .single();

    if (profileError || !profile?.is_admin) {
      alert("Either you are not an admin or an error occurred! Signing out...");
      await supabase.auth.signOut();
      return;
    }

    router.replace("/users");
  };

  if (checking) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-neutral-100 dark:bg-neutral-900">
        <p className="text-neutral-700 dark:text-neutral-200">Checking session…</p>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center min-h-screen bg-neutral-50 dark:bg-neutral-900 p-4">
      <div className="w-full max-w-sm bg-neutral-100 dark:bg-neutral-800 p-8 rounded-xl shadow-lg">
        <h2 className="text-2xl font-bold mb-6 text-neutral-900 dark:text-neutral-50 text-center">
          Admin Login
        </h2>

        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full mb-4 p-3 rounded border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-neutral-900 dark:text-neutral-50"
        />

        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full mb-6 p-3 rounded border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-neutral-900 dark:text-neutral-50"
        />

        <button
          onClick={handleLogin}
          className="w-full bg-neutral-800 dark:bg-neutral-600 text-white p-3 rounded-lg hover:bg-neutral-900 dark:hover:bg-neutral-500 transition font-semibold"
        >
          Login
        </button>
      </div>
    </div>
  );
}
