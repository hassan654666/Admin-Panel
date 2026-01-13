"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { Button } from "@/components/ui/button";

interface Course {
  id: string;
  owner_id: string;
}

interface Purchase {
  course_id: string;
  commission: number;
  creator_amount: number;
}

interface CreatorRevenue {
  id: string;
  name: string;
  username: string;
  avatar_url: string | null;
  totalCreatorAmount: number;
  courseCount: number;
}

type SortOption = "amount-desc" | "amount-asc" | "name-asc" | "name-desc";

export default function RevenuePage() {
  const [creators, setCreators] = useState<CreatorRevenue[]>(localStorage.getItem("creatorsRevenue") ? JSON.parse(localStorage.getItem("creatorsRevenue")!) : []);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortOption>("amount-desc");
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 10;

  const [totalCommission, setTotalCommission] = useState(Number(localStorage.getItem("totalCommission") || "0"));
  const [totalCreatorAmount, setTotalCreatorAmount] = useState(Number(localStorage.getItem("totalCreatorAmount") || "0"));
  const [checking, setChecking] = useState(true);
  const router = useRouter();

  /**
   * 🔐 Prevent logged-out users from seeing this page
   */
  useEffect(() => {
    const checkSession = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.user) {
        setChecking(false);
        // ✅ Admin not logged in
        router.replace("/login");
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
        router.replace("/login");
        return;
      }
      setChecking(false);
      return;
    };

    checkSession();
  }, [router]);

  const fetchRevenue = async () => {
    setLoading(false);
    const [{ data: courses }, { data: purchases }, { data: profiles }] =
      await Promise.all([
        supabase.from("courses").select("id, owner_id"),
        supabase.from("purchases").select("course_id, commission, creator_amount"),
        supabase.from("profiles").select("id, name, username, avatar_url"),
      ]);

    if (!courses || !purchases || !profiles) {
      setLoading(false);
      return;
    }

    const coursesByOwner = new Map<string, string[]>();
    courses.forEach((c) => {
      if (!coursesByOwner.has(c.owner_id)) coursesByOwner.set(c.owner_id, []);
      coursesByOwner.get(c.owner_id)!.push(c.id);
    });

    const revenueMap = new Map<string, number>();
    let commissionSum = 0;
    let creatorSum = 0;

    purchases.forEach((p: Purchase) => {
      commissionSum += p.commission || 0;
      creatorSum += p.creator_amount || 0;
      const course = courses.find((c) => c.id === p.course_id);
      if (!course) return;
      revenueMap.set(
        course.owner_id,
        (revenueMap.get(course.owner_id) || 0) + (p.creator_amount || 0)
      );
    });

    const creatorsWithCourses: CreatorRevenue[] = profiles
      .filter((p) => coursesByOwner.has(p.id))
      .map((p) => ({
        id: p.id,
        name: p.name,
        username: p.username,
        avatar_url: p.avatar_url,
        totalCreatorAmount: revenueMap.get(p.id) || 0,
        courseCount: coursesByOwner.get(p.id)?.length || 0,
      }));

    setCreators(creatorsWithCourses);
    localStorage.setItem("creatorsRevenue", JSON.stringify(creatorsWithCourses));
    setTotalCommission(commissionSum);
    localStorage.setItem("totalCommission", String(commissionSum));
    setTotalCreatorAmount(creatorSum);
    localStorage.setItem("totalCreatorAmount", String(creatorSum));
    setLoading(false);
  };

  useEffect(() => {
    fetchRevenue();
  }, []);

  const filtered = useMemo(() => {
    let data = creators.filter((c) =>
      `${c.name} ${c.username}`.toLowerCase().includes(search.toLowerCase())
    );

    data.sort((a, b) => {
      switch (sort) {
        case "amount-desc": return b.totalCreatorAmount - a.totalCreatorAmount;
        case "amount-asc": return a.totalCreatorAmount - b.totalCreatorAmount;
        case "name-asc": return a.name.localeCompare(b.name);
        case "name-desc": return b.name.localeCompare(a.name);
      }
    });

    return data;
  }, [creators, search, sort]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  if (loading)
    return <p className="text-neutral-600 dark:text-neutral-400 text-center mt-10">Loading…</p>;

  return (
    <div className="w-full px-4 lg:px-6 2xl:px-10 py-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
        <h1 className="text-3xl font-bold">Revenue</h1>

        <div className="flex gap-2 flex-wrap">
          <input
            placeholder="Search name or username..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="px-3 py-2 rounded-md border bg-background text-sm w-full sm:w-auto"
          />

          <select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value as SortOption);
              setPage(1);
            }}
            className="px-3 py-2 rounded-md border bg-background text-sm w-full sm:w-auto"
          >
            <option value="amount-desc">Amount High → Low</option>
            <option value="amount-asc">Amount Low → High</option>
            <option value="name-asc">Name A → Z</option>
            <option value="name-desc">Name Z → A</option>
          </select>

          <Link href="/revenue/withdrawal-requests" className="w-full sm:w-auto">
            <Button className="w-full sm:w-auto">Withdrawal Requests</Button>
          </Link>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <SummaryCard title="Total App Revenue" value={totalCommission + totalCreatorAmount} />
        <SummaryCard title="Admin Revenue" value={totalCommission} />
        <SummaryCard title="Total Payable" value={totalCreatorAmount} />
      </div>

      {/* Desktop Table (Courses page style) */}
      <div className="hidden md:block overflow-x-auto rounded-lg shadow-sm border border-neutral-200 dark:border-neutral-700">
        <table className="w-full border-collapse">
          <thead className="bg-neutral-100 dark:bg-neutral-800">
            <tr>
              <th className="p-4 text-left">Creator</th>
              <th className="p-4 text-center">Courses</th>
              <th className="p-4 text-center">Payable</th>
              <th className="p-4 text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {paged.map((c) => (
              <tr
                key={c.id}
                className="border-t dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-900"
              >
                <td className="p-4 flex items-center gap-3">
                  <img
                    src={c.avatar_url || "/icon.png"}
                    className="w-10 h-10 rounded-full object-cover"
                  />
                  <div>
                    <p className="font-medium text-neutral-900 dark:text-neutral-50">{c.name}</p>
                    <p className="text-sm text-neutral-500">@{c.username}</p>
                  </div>
                </td>
                <td className="p-4 text-center">{c.courseCount}</td>
                <td className="p-4 text-center">PKR {c.totalCreatorAmount}</td>
                <td className="p-4 text-center">
                  <Link href={`/revenue/user-revenue?id=${c.id}`}>
                    <Button size="sm">View</Button>
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile Cards */}
      <div className="md:hidden flex flex-col gap-4">
        {paged.map((c) => (
          <div
            key={c.id}
            className="p-4 rounded-xl shadow-md bg-white dark:bg-neutral-800 flex flex-col gap-3"
          >
            <div className="flex items-center gap-3">
              <img
                src={c.avatar_url || "/icon.png"}
                className="w-12 h-12 rounded-full object-cover"
              />
              <div>
                <h2 className="font-semibold text-neutral-900 dark:text-neutral-50">{c.name}</h2>
                <p className="text-sm text-neutral-500">@{c.username}</p>
              </div>
            </div>
            <div className="flex flex-col gap-1 mt-2">
              <p className="text-sm text-neutral-700 dark:text-neutral-200">Courses: {c.courseCount}</p>
              <p className="font-medium text-neutral-900 dark:text-neutral-50">PKR {c.totalCreatorAmount}</p>
            </div>
            <Link href={`/revenue/user-revenue?id=${c.id}`}>
              <Button className="w-full mt-2">View Revenue</Button>
            </Link>
          </div>
        ))}
      </div>

      {/* Pagination */}
      <div className="flex justify-center gap-4 mt-6 flex-wrap">
        <Button variant="outline" disabled={page === 1} onClick={() => setPage(p => p - 1)}>Previous</Button>
        <span className="text-sm self-center">Page {page} of {totalPages}</span>
        <Button variant="outline" disabled={page === totalPages} onClick={() => setPage(p => p + 1)}>Next</Button>
      </div>
    </div>
  );
}

function SummaryCard({ title, value }: { title: string; value: number }) {
  return (
    <div className="p-5 rounded-xl shadow-sm bg-white dark:bg-neutral-800 flex flex-col">
      <p className="text-sm text-neutral-500">{title}</p>
      <p className="text-2xl font-bold text-neutral-900 dark:text-neutral-50">PKR {value}</p>
    </div>
  );
}
