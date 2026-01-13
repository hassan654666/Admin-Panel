"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";

interface User {
  id: string;
  name: string;
  username: string;
  email: string;
  avatar_url: string;
  banned: boolean;
  rating: number;
  reviews: number;
  is_admin: boolean;
}

type SortKey = "name-asc" | "name-desc" | "rating" | "reviews" | "status";
type RoleFilter = "all" | "users" | "admins";

const PAGE_SIZE = 10;

export default function UsersPage() {
  const [users, setUsers] = useState<User[]>(localStorage.getItem("users") ? JSON.parse(localStorage.getItem("users")!) : []);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("rating");
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("all");

  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(Number(localStorage.getItem("totalUsersCount") || "0"));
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

  const fetchUsers = async () => {
    setLoading(false);

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data: profile } = await supabase
      .from("profiles")
      .select("id")
      .eq("authid", user.id)
      .single();

    let query = supabase
      .from("profiles")
      .select(
        "id, name, username, email, avatar_url, banned, rating, reviews, is_admin",
        { count: "exact" }
      )
      .neq("id", profile?.id);

    // 🔹 Role filter
    if (roleFilter === "admins") query = query.eq("is_admin", true);
    if (roleFilter === "users") query = query.eq("is_admin", false);

    // 🔹 Pagination
    const from = (page - 1) * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;
    query = query.range(from, to);

    const { data, error, count } = await query;

    if (error) console.error(error);
    else {
      localStorage.setItem("users", JSON.stringify(data as User[]));
      setUsers(data as User[]);
      localStorage.setItem("totalUsersCount", String(count || 0));
      setTotalCount(count || 0);
    }

    setLoading(false);
  };

  useEffect(() => {
    fetchUsers();
  }, [page, roleFilter]);

  /* 🔍 Search + Sort (client-side) */
  const filteredUsers = useMemo(() => {
    return users
      .filter((u) =>
        `${u.name} ${u.username} ${u.email}`
          .toLowerCase()
          .includes(search.toLowerCase())
      )
      .sort((a, b) => {
        if (sortKey === "name-asc") return a.name.localeCompare(b.name);
        if (sortKey === "name-desc") return b.name.localeCompare(a.name);
        if (sortKey === "rating") return b.rating - a.rating;
        if (sortKey === "reviews") return b.reviews - a.reviews;
        if (sortKey === "status") return b.banned === a.banned ? 0 : b.banned ? 1 : -1;
        return b[sortKey] - a[sortKey];
      });
  }, [users, search, sortKey]);

  const totalPages = Math.ceil(totalCount / PAGE_SIZE);

  return (
    <div className="w-full px-4 lg:px-6 2xl:px-10 py-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
        <h1 className="text-3xl font-bold">Users</h1>

        <div className="flex flex-wrap gap-2">
          <input
            placeholder="Search users..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="px-3 py-2 rounded-md border bg-background text-sm"
          />

          <select
            value={sortKey}
            onChange={(e) => setSortKey(e.target.value as SortKey)}
            className="px-3 py-2 rounded-md border bg-background text-sm"
          >
            <option value="name-asc">Sort: Name A→Z</option>
            <option value="name-desc">Sort: Name Z→A</option>
            <option value="rating">Sort: Rating</option>
            <option value="reviews">Sort: Reviews</option>
            <option value="status">Sort: Status</option>
          </select>

          <select
            value={roleFilter}
            onChange={(e) => {
              setPage(1);
              setRoleFilter(e.target.value as RoleFilter);
            }}
            className="px-3 py-2 rounded-md border bg-background text-sm"
          >
            <option value="all">Role: All</option>
            <option value="users">Role: Users</option>
            <option value="admins">Role: Admins</option>
          </select>
        </div>
      </div>

      {loading ? (
        <p>Loading...</p>
      ) : filteredUsers.length === 0 ? (
        <p>Loading...</p>
      ) : (
        <>
          {/* 🖥 Desktop Table */}
          <div className="hidden md:block w-full overflow-x-auto rounded-lg border dark:border-neutral-700">
          <table className="w-full border-collapse">
            <thead className="bg-muted">
              <tr>
                <th className="p-4 text-left">User</th>
                <th className="p-4 text-left">Email</th>
                <th className="p-4 text-center">Status</th>
                <th className="p-4 text-center">Rating</th>
                <th className="p-4 text-center">Reviews</th>
                <th className="p-4 text-center">Actions</th>
              </tr>
            </thead>

            <tbody>
              {filteredUsers.map((user) => (
                <tr key={user.id} className="border-t hover:bg-muted/50">
                  <td className="p-4 flex items-center gap-4">
                    <img
                      src={user.avatar_url || "/Avatar.png"}
                      className="w-12 h-12 rounded-full"
                    />
                    <div>
                      <p className="font-medium">{user.name}</p>
                      <p className="text-sm text-muted-foreground">
                        @{user.username}
                      </p>
                    </div>
                  </td>

                  <td className="p-4">{user.email}</td>

                  <td className="p-4 text-center">
                    {user.banned ? (<span className="px-3 py-1 text-xs rounded bg-red-600 text-white">
                      Banned
                    </span>) : (
                    <span className="px-3 py-1 text-xs rounded bg-green-600 text-white">
                      Active
                    </span>)}
                  </td>

                  <td className="p-4 text-center">{user.rating}</td>
                  <td className="p-4 text-center">{user.reviews}</td>

                  <td className="p-4 text-center">
                    <Link href={`/users/manage?id=${user.id}`}>
                      <Button>Manage</Button>
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>

          {/* 📱 Mobile Cards */}
          <div className="md:hidden flex flex-col gap-4">
            {filteredUsers.map((user) => (
              <div
                key={user.id}
                className="p-4 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900"
              >
                <div className="flex items-center gap-3 mb-3">
                  <img
                    src={user.avatar_url?.trim() || "/Avatar.png"}
                    className="w-14 h-14 rounded-full"
                  />
                  <div>
                    <p className="font-semibold">{user.name}</p>
                    <p className="text-sm text-neutral-500">
                      @{user.username}
                    </p>
                  </div>
                </div>

                <p className="text-sm text-neutral-600 mb-3">{user.email}</p>

                <div className="flex justify-between items-center">
                  <span
                    className={`px-2 py-1 text-xs rounded ${
                      user.banned
                        ? "bg-red-600 text-white"
                        : "bg-green-600 text-white"
                    }`}
                  >
                    {user.banned ? "Banned" : "Active"}
                  </span>

                  <Link href={`/users/manage?id=${user.id}`}>
                    <Button size="sm">Manage</Button>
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
