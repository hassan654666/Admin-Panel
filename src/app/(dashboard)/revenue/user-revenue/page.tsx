"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";

interface Course {
  id: string;
  title: string;
  type: string;
  price: number;
  thumbnail_url: string | null;
}

interface CourseRevenue extends Course {
  revenue: number;
}

interface Profile {
  name: string;
  username: string;
  avatar_url: string | null;
}

export default function UserRevenuePage() {
  const params = useSearchParams();
  const userId = params.get("id");

  const [profile, setProfile] = useState<Profile | null>(null);
  const [courses, setCourses] = useState<CourseRevenue[]>([]);
  const [loading, setLoading] = useState(true);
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

  const totalRevenue = useMemo(
    () => courses.reduce((sum, c) => sum + c.revenue, 0),
    [courses]
  );

  useEffect(() => {
    if (!userId) return;

    const fetchData = async () => {
      setLoading(true);

      /* 1️⃣ User profile */
      const { data: profileData } = await supabase
        .from("profiles")
        .select("name, username, avatar_url")
        .eq("id", userId)
        .single();

      setProfile(profileData ?? null);

      /* 2️⃣ User courses */
      const { data: coursesData, error: courseErr } = await supabase
        .from("courses")
        .select("*")
        .eq("owner_id", userId);

      if (courseErr || !coursesData?.length) {
        setCourses([]);
        setLoading(false);
        return;
      }

      const courseIds = coursesData.map((c) => c.id);

      /* 3️⃣ Purchases → revenue */
      const { data: purchases } = await supabase
        .from("purchases")
        .select("course_id, creator_amount")
        .in("course_id", courseIds);

      const revenueMap: Record<string, number> = {};

      purchases?.forEach((p) => {
        revenueMap[p.course_id] =
          (revenueMap[p.course_id] || 0) + Number(p.creator_amount || 0);
      });

      /* 4️⃣ Combine */
      const combined: CourseRevenue[] = coursesData.map((course) => ({
        ...course,
        revenue: revenueMap[course.id] || 0,
      }));

      setCourses(combined);
      setLoading(false);
    };

    fetchData();
  }, [userId]);

  if (loading) {
    return <p className="text-center mt-10">Loading user revenue…</p>;
  }

  return (
    <div className="bg-neutral-100 dark:bg-neutral-900 min-h-screen py-8 px-4">
      <div className="max-w-5xl mx-auto flex flex-col gap-6">

        {/* User Header */}
        <div className="bg-white dark:bg-neutral-800 rounded-xl shadow-md p-6 flex items-center gap-4">
          {profile?.avatar_url ? (
            <img
              src={profile.avatar_url}
              alt="Avatar"
              className="w-16 h-16 rounded-full object-cover"
            />
          ) : (
            <div className="w-16 h-16 rounded-full bg-neutral-300 dark:bg-neutral-700" />
          )}

          <div>
            <h1 className="text-xl font-semibold text-neutral-900 dark:text-neutral-50">
              {profile?.name}
            </h1>
            <p className="text-sm text-neutral-500">@{profile?.username}</p>
          </div>
        </div>

        {/* Total Revenue */}
        <div className="bg-white dark:bg-neutral-800 rounded-xl shadow-md p-6">
          <p className="text-sm text-neutral-500 mb-1">Total Revenue</p>
          <p className="text-3xl font-bold text-neutral-900 dark:text-neutral-50">
            PKR {totalRevenue.toLocaleString()}
          </p>
        </div>

        {/* Courses */}
        <div className="bg-white dark:bg-neutral-800 rounded-xl shadow-md p-6">
          <h2 className="text-lg font-semibold mb-4 text-neutral-900 dark:text-neutral-50">
            Revenue by Course
          </h2>

          {courses.length === 0 ? (
            <p className="text-neutral-500">No courses found.</p>
          ) : (
            <div className="flex flex-col gap-4">
              {courses.map((course) => (
                <div
                  key={course.id}
                  className="flex gap-4 items-center border border-neutral-200 dark:border-neutral-700 rounded-lg p-4"
                >
                  <img
                    src={course.thumbnail_url || "/icon.png"}
                    alt={course.title}
                    className="w-24 h-16 rounded-md object-cover"
                  />

                  <div className="flex-1">
                    <h3 className="font-semibold text-neutral-900 dark:text-neutral-50">
                      {course.title}
                    </h3>
                    <p className="text-sm text-neutral-500 capitalize">
                      {course.type}
                    </p>
                    <p className="text-sm text-neutral-600 dark:text-neutral-300">
                      Price: PKR {course.price}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-sm text-neutral-500">Revenue</p>
                    <p className="font-semibold text-neutral-900 dark:text-neutral-50">
                      PKR {course.revenue.toLocaleString()}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
