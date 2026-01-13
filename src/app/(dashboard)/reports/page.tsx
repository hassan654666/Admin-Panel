"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

interface Profile {
  id: string;
  name: string;
}

interface Report {
  id: string;
  user_id: string;
  reporter_id: string;
  topic: string;
  message: string;
  status: string;
}

type SortOption = "status" | "topic-asc" | "topic-desc";

export default function ReportsPage() {
  const [reports, setReports] = useState<(Report & { reporter?: Profile; reportedUser?: Profile })[]>(localStorage.getItem("reports") ? JSON.parse(localStorage.getItem("reports")!) : []);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [sortOption, setSortOption] = useState<SortOption>("status");
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 10;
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

  const fetchReports = async () => {
    setLoading(false);

    const { data: reportData, error: reportError } = await supabase.from("reports").select("*");

    if (reportError) {
      console.error(reportError);
      setLoading(false);
      return;
    }

    if (!reportData || reportData.length === 0) {
      setReports([]);
      setLoading(false);
      return;
    }

    const reporterIds = [...new Set(reportData.map(r => r.reporter_id).filter(Boolean))];
    const reportedUserIds = [...new Set(reportData.map(r => r.user_id).filter(Boolean))];
    const allIds = [...new Set([...reporterIds, ...reportedUserIds])];

    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, name")
      .in("id", allIds);

    const profileMap = new Map<string, Profile>();
    profiles?.forEach(p => profileMap.set(p.id, p));

    const mergedReports = reportData.map(r => ({
      ...r,
      reporter: profileMap.get(r.reporter_id),
      reportedUser: profileMap.get(r.user_id),
    }));

    setReports(mergedReports);
    localStorage.setItem("reports", JSON.stringify(mergedReports));
    setLoading(false);
  };

  useEffect(() => {
    fetchReports();
  }, []);

  const filteredAndSorted = useMemo(() => {
    let filtered = reports.filter((r) =>
      `${r.topic} ${r.reporter?.name} ${r.reportedUser?.name}`
        .toLowerCase()
        .includes(search.toLowerCase())
    );

    filtered.sort((a, b) => {
      switch (sortOption) {
        case "status":
          return a.status === b.status ? 0 : a.status === "pending" ? -1 : 1;
        case "topic-asc":
          return a.topic.localeCompare(b.topic);
        case "topic-desc":
          return b.topic.localeCompare(a.topic);
      }
    });

    return filtered;
  }, [reports, search, sortOption]);

  const totalPages = Math.ceil(filteredAndSorted.length / PAGE_SIZE);
  const pagedReports = filteredAndSorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  if (loading) return <p className="text-neutral-600 dark:text-neutral-400">Loading…</p>;

  return (
    <div className="w-full px-4 lg:px-6 2xl:px-10 py-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
        <h1 className="text-3xl font-bold">Reports</h1>

        <div className="flex flex-wrap gap-2">
          <input
            placeholder="Search by topic or user..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-md border bg-background text-sm"
          />

          <select
            value={sortOption}
            onChange={(e) => {
              setSortOption(e.target.value as SortOption);
              setPage(1);
            }}
            className="px-3 py-2 rounded-md border bg-background text-sm"
          >
            <option value="status">Sort: Pending First</option>
            <option value="topic-asc">Sort: Topic A→Z</option>
            <option value="topic-desc">Sort: Topic Z→A</option>
          </select>
        </div>
      </div>

      {pagedReports.length === 0 ? (
        <p className="text-neutral-600 dark:text-neutral-400">Loading...</p>
      ) : (
        <>
          {/* 🖥️ Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full border-collapse">
              <thead className="bg-neutral-200 dark:bg-neutral-800">
                <tr>
                  <th className="p-4 text-left text-sm lg:text-base 2xl:text-lg">Topic</th>
                  <th className="p-4 text-left text-sm lg:text-base 2xl:text-lg">Reporter</th>
                  <th className="p-4 text-left text-sm lg:text-base 2xl:text-lg">Reported User</th>
                  <th className="p-4 text-left text-sm lg:text-base 2xl:text-lg">Message</th>
                  <th className="p-4 text-center text-sm lg:text-base 2xl:text-lg">Status</th>
                  <th className="p-4 text-center text-sm lg:text-base 2xl:text-lg">Actions</th>
                </tr>
              </thead>

              <tbody>
                {pagedReports.map((report) => (
                  <tr
                    key={report.id}
                    className="border-t dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  >
                    <td className="p-4 lg:p-5 2xl:p-6 text-sm lg:text-base 2xl:text-lg">{report.topic}</td>
                    <td className="p-4 text-sm lg:text-base 2xl:text-lg">{report.reporter?.name || "Unknown"}</td>
                    <td className="p-4 text-sm lg:text-base 2xl:text-lg">{report.reportedUser?.name || "Unknown"}</td>
                    <td className="p-4 text-sm lg:text-base 2xl:text-lg">{report.message}</td>
                    <td className="p-4 text-center">
                      <span
                        className={`px-3 py-1 text-xs lg:text-sm 2xl:text-base rounded ${
                          report.status === "pending"
                            ? "bg-yellow-500 text-white"
                            : report.status === "resolved"
                            ? "bg-green-600 text-white"
                            : "bg-gray-500 text-white"
                        }`}
                      >
                        {report.status}
                      </span>
                    </td>
                    <td className="p-4 text-center">
                      {report.status === "pending" && (
                        <Link href={`/reports/manage?id=${report.id}`}>
                          <Button className="text-sm lg:text-base px-4 py-2">Manage</Button>
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* 📱 Mobile Cards */}
          <div className="md:hidden flex flex-col gap-4">
            {pagedReports.map((report) => (
              <div
                key={report.id}
                className="p-4 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 shadow-sm"
              >
                <h2 className="font-semibold text-lg">{report.topic}</h2>
                <p className="text-sm text-neutral-500 mt-1">Reporter: {report.reporter?.name || "Unknown"}</p>
                <p className="text-sm text-neutral-500 mt-1">Reported User: {report.reportedUser?.name || "Unknown"}</p>
                <p className="text-sm text-neutral-600 mt-2">{report.message}</p>
                <div className="flex justify-between items-center mt-3">
                  <span
                    className={`px-2 py-1 text-xs rounded ${
                      report.status === "pending"
                        ? "bg-yellow-500 text-white"
                        : report.status === "resolved"
                        ? "bg-green-600 text-white"
                        : "bg-gray-500 text-white"
                    }`}
                  >
                    {report.status}
                  </span>

                  {report.status === "pending" && (
                    <Link href={`/reports/manage?id=${report.id}`}>
                      <Button size="sm">Manage</Button>
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* 🔢 Pagination */}
          <div className="flex justify-center items-center gap-4 mt-6">
            <Button
              variant="outline"
              disabled={page === 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous
            </Button>

            <span className="text-sm">
              Page {page} of {totalPages}
            </span>

            <Button
              variant="outline"
              disabled={page === totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
