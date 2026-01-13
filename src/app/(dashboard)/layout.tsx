"use client";

import React, { useState, ReactNode } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";
import { useRouter } from "next/navigation";
import { Menu, X } from "lucide-react";

interface DashboardLayoutProps {
  children: ReactNode;
}

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const router = useRouter();

  const links = [
    { label: "Users", href: "/users" },
    { label: "Courses", href: "/courses" },
    { label: "Revenue", href: "/revenue" },
    { label: "Reports", href: "/reports" },
  ];

  const handleLogout = async () => {
    await supabase.auth.signOut();
    localStorage.clear();
    router.push("/");
  };

  return (
    <div className="flex h-screen overflow-hidden relative">
      {/* ================= Desktop Sidebar (UNCHANGED) ================= */}
      <aside className="hidden md:flex w-75 bg-neutral-200 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 flex-col p-4">
        <Link href="/users" className="flex flex-col items-center text-center mb-8">
          <img src="/logo.png" alt="Skill Swap Logo" className="w-64 h-64 mb-3 object-contain" />
          <span className="text-lg font-bold uppercase tracking-wide text-neutral-600 dark:text-neutral-400">
            Admin Panel
          </span>
        </Link>

        <nav className="flex-1 flex flex-col gap-2">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="px-3 py-2 rounded-md hover:bg-neutral-300 dark:hover:bg-neutral-700 transition text-center"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <button
          onClick={handleLogout}
          className="mt-auto w-full bg-red-600 hover:bg-red-700 text-white px-3 py-2 rounded-md transition"
        >
          Logout
        </button>
      </aside>

      {/* ================= Mobile Header Button ================= */}
      <div className="md:hidden fixed top-2 left-2 z-50">
        <button
          onClick={() => setMobileOpen(true)}
          className="p-2 px-3 rounded-md bg-neutral-200 dark:bg-neutral-700"
        >
          ☰
        </button>
      </div>

      {/* ================= Mobile Sidebar Overlay ================= */}
      {mobileOpen && (
        <>
          {/* Backdrop (tap to close) */}
          <div
            className="fixed inset-0 bg-black/40 z-40"
            onClick={() => setMobileOpen(false)}
          />

          {/* Sidebar */}
          <aside className="fixed inset-y-0 left-0 w-72 bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 z-50 p-4 flex flex-col">
            
            {/* Branding */}
            <Link
              href="/users"
              onClick={() => setMobileOpen(false)}
              className="flex flex-col items-center text-center mb-8"
            >
              <img
                src="/logo.png"
                alt="Skill Swap Logo"
                className="w-50 h-50 mb-3 object-contain"
              />
              {/* <span className="text-2xl font-bold leading-tight">
                Skill Swap
              </span> */}
              <span className="text-lg font-bold uppercase tracking-wide text-neutral-600 dark:text-neutral-400">
                Admin Panel
              </span>
            </Link>

            {/* Navigation */}
            <nav className="flex-1 flex flex-col gap-2">
              {links.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className="hover:bg-neutral-200 dark:hover:bg-neutral-700 px-3 py-2 rounded-md text-center"
                >
                  {link.label}
                </Link>
              ))}
            </nav>

            {/* Logout */}
            <button
              onClick={handleLogout}
              className="mt-auto w-full bg-red-600 hover:bg-red-700 text-white px-3 py-2 rounded-md transition"
            >
              Logout
            </button>
          </aside>
        </>
      )}

      {/* ================= Main Content ================= */}
      <main className="flex-1 bg-neutral-50 dark:bg-neutral-900 p-4 overflow-auto pt-16 md:pt-4">
        {children}
      </main>
    </div>
  );
}
