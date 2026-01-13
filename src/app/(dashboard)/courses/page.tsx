"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { Button } from "@/components/ui/button";

interface Profile {
  id: string;
  name: string;
}

interface Course {
  id: string;
  owner_id: string;
  title: string;
  description: string;
  type: string;
  price: number;
  file_name: string[];
  file_url: string[];
  thumbnail_url: string | null;
  status: string;
}

type SortOption = "status" | "name-asc" | "name-desc" | "price-asc" | "price-desc" ;

export default function CoursesPage() {
  const [courses, setCourses] = useState<(Course & { owner?: Profile })[]>(localStorage.getItem("courses") ? JSON.parse(localStorage.getItem("courses")!) : []);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [sortOption, setSortOption] = useState<SortOption>("status");
  const [filterType, setFilterType] = useState<string>("All");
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

  const fetchCourses = async () => {
    setLoading(false);

    const { data: courseData, error } = await supabase.from("courses").select("*");

    if (error) {
      console.error("Course fetch error:", error);
      setLoading(false);
      return;
    }

    if (!courseData || courseData.length === 0) {
      setCourses([]);
      setLoading(false);
      return;
    }

    const ownerIds = [
      ...new Set(courseData.map((c) => c.owner_id).filter(Boolean)),
    ];

    const { data: owners } = await supabase
      .from("profiles")
      .select("id, name")
      .in("id", ownerIds);

    const ownerMap = new Map<string, Profile>();
    owners?.forEach((o) => ownerMap.set(o.id, o));

    const merged = courseData.map((course) => ({
      ...course,
      owner: ownerMap.get(course.owner_id),
    }));

    setCourses(merged);
    localStorage.setItem("courses", JSON.stringify(merged));
    setLoading(false);
  };

  useEffect(() => {
    fetchCourses();
  }, []);

  const filteredAndSorted = useMemo(() => {
    let filtered = courses.filter((c) =>
      `${c.title} ${c.description} ${c.owner?.name}`
        .toLowerCase()
        .includes(search.toLowerCase())
    );

    if (filterType !== "All") {
      filtered = filtered.filter((c) => c.type === filterType);
    }

    filtered.sort((a, b) => {
      switch (sortOption) {
        case "status":
          return a.status === b.status ? 0 : a.status === "pending" ? -1 : 1;
        case "name-asc":
          return a.title.localeCompare(b.title);
        case "name-desc":
          return b.title.localeCompare(a.title);
        case "price-asc":
          return a.price - b.price;
        case "price-desc":
          return b.price - a.price;
      }
    });

    return filtered;
  }, [courses, search, sortOption, filterType]);

  const totalPages = Math.ceil(filteredAndSorted.length / PAGE_SIZE);
  const pagedCourses = filteredAndSorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const uniqueTypes = ["All", ...Array.from(new Set(courses.map((c) => c.type)))];

  if (loading) return <p className="text-neutral-600 dark:text-neutral-400">Loading…</p>;

  return (
    <div className="w-full px-4 lg:px-6 2xl:px-10 py-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
        <h1 className="text-3xl font-bold">Courses</h1>

        <div className="flex flex-wrap gap-2">
          <input
            placeholder="Search courses..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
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
            <option value="name-asc">Sort: Name A→Z</option>
            <option value="name-desc">Sort: Name Z→A</option>
            <option value="price-asc">Sort: Price Low→High</option>
            <option value="price-desc">Sort: Price High→Low</option>  
          </select>

          <select
            value={filterType}
            onChange={(e) => {
              setFilterType(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-md border bg-background text-sm"
          >
            {uniqueTypes.map((t) => (
              <option key={t} value={t}>Type: {t}</option>
            ))}
          </select>
        </div>
      </div>

      {pagedCourses.length === 0 ? (
        <p className="text-neutral-600 dark:text-neutral-400">Loading...</p>
      ) : (
        <>
          {/* 🖥️ Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full border-collapse">
              <thead className="bg-neutral-200 dark:bg-neutral-800">
                <tr>
                  <th className="p-4 text-left text-sm lg:text-base 2xl:text-lg">Course</th>
                  <th className="p-4 text-left text-sm lg:text-base 2xl:text-lg">Owner</th>
                  <th className="p-4 text-center text-sm lg:text-base 2xl:text-lg">Type</th>
                  <th className="p-4 text-center text-sm lg:text-base 2xl:text-lg">Price</th>
                  <th className="p-4 text-center text-sm lg:text-base 2xl:text-lg">Status</th>
                  <th className="p-4 text-center text-sm lg:text-base 2xl:text-lg">Actions</th>
                </tr>
              </thead>

              <tbody>
                {pagedCourses.map((course) => (
                  <tr
                    key={course.id}
                    className="border-t dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  >
                    <td className="p-4 lg:p-5 2xl:p-6 flex items-center gap-4">
                      <img
                        src={course.thumbnail_url?.trim() || "/icon.png"}
                        className="w-12 h-12 lg:w-14 lg:h-14 2xl:w-16 2xl:h-16 rounded object-cover"
                      />
                      <div>
                        <p className="font-medium text-sm lg:text-base 2xl:text-lg">{course.title}</p>
                        <p className="text-xs lg:text-sm 2xl:text-base text-neutral-500">{course.description.slice(0, 60)}…</p>
                      </div>
                    </td>

                    <td className="p-4 text-sm lg:text-base 2xl:text-lg">{course.owner?.name || "Unknown"}</td>
                    <td className="p-4 text-center text-sm lg:text-base 2xl:text-lg">{course.type}</td>
                    <td className="p-4 text-center text-sm lg:text-base 2xl:text-lg">PKR {course.price}</td>
                    <td className="p-4 text-center">
                      <span
                        className={`px-3 py-1 text-xs lg:text-sm 2xl:text-base rounded ${
                          course.status === "approved"
                            ? "bg-green-600 text-white"
                            : course.status === "rejected"
                            ? "bg-red-600 text-white"
                            : "bg-yellow-500 text-white"
                        }`}
                      >
                        {course.status}
                      </span>
                    </td>
                    <td className="p-4 text-center">
                      <Link href={`/courses/manage?id=${course.id}`}>
                        <Button className="text-sm lg:text-base px-4 py-2">
                          {course.status === "pending" ? "Manage" : "View"}
                        </Button>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* 📱 Mobile Cards */}
          <div className="md:hidden flex flex-col gap-4">
            {pagedCourses.map((course) => (
              <div
                key={course.id}
                className="p-4 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 shadow-sm"
              >
                <img
                  src={course.thumbnail_url?.trim() || "/icon.png"}
                  className="w-full h-40 rounded object-cover mb-3"
                />

                <h2 className="font-semibold text-lg">{course.title}</h2>
                <p className="text-sm text-neutral-500">By {course.owner?.name || "Unknown"}</p>
                <p className="text-sm mt-2 text-neutral-600">{course.description}</p>

                <div className="flex justify-between items-center mt-3">
                  <span
                    className={`px-2 py-1 text-xs rounded ${
                      course.status === "approved"
                        ? "bg-green-600 text-white"
                        : course.status === "rejected"
                        ? "bg-red-600 text-white"
                        : "bg-yellow-500 text-white"
                    }`}
                  >
                    {course.status}
                  </span>

                  <Link href={`/courses/manage?id=${course.id}`}>
                    <Button size="sm">{course.status === "pending" ? "Manage" : "View"}</Button>
                  </Link>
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
