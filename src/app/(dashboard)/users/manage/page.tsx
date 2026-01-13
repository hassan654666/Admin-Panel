"use client";

import { useState, useEffect } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { Button } from "@/components/ui/button";

interface User {
  id: string;
  name: string;
  username: string;
  email: string;
  avatar_url: string;
  header_url: string;
  is_admin: boolean;
  banned: boolean;
  rating: number;
  reviews: number;
}

export default function ManageUserPage() {
  const params = useSearchParams();
  const id = params.get("id");

  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(false);
  const [warningMessage, setWarningMessage] = useState("");
  const [offeredSkills, setOfferedSkills] = useState<any[]>([]);
  const [requiredSkills, setRequiredSkills] = useState<any[]>([]);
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

  const fetchUser = async () => {
    if (!id) return;
    setLoading(true);

    // Fetch user profile
    const { data: userData, error: userError } = await supabase
      .from("profiles")
      .select(
        `id, name, username, email, avatar_url, header_url, is_admin, banned, rating, reviews`
      )
      .eq("id", id)
      .single();
    if (userError) console.error(userError);
    else setUser(userData as User);

    // Fetch profile skills with join
    const { data, error }: any = await supabase
      .from("profile_skills")
      .select("category, skill_id, skills(id, name, type)")
      .eq("profile_id", id);

    if (error) console.error("fetchUserSkills error", error);
    else if (data) {
      const offered = data
        .filter((r: any) => r.category === "offered" && r.skills)
        .map((r: any) => r.skills);

      const required = data
        .filter((r: any) => r.category === "required" && r.skills)
        .map((r: any) => r.skills);

      setOfferedSkills(offered);
      setRequiredSkills(required);
    }

    setLoading(false);
  };

  const warnUser = async () => {
    if (!user || !warningMessage) return;
    const { error } = await supabase.from("notifications").insert([
      {
        user_id: user.id,
        title: "⚠️ Warning",
        message: warningMessage,
        type: "warning",
      },
    ]);
    if (error) console.error(error);
    else {
      alert("Warning sent!");
      setWarningMessage("");
    }
  };

  const banUser = async () => {
    if (!user) return;
    const { error } = await supabase
      .from("profiles")
      .update({ banned: true })
      .eq("id", user.id);
    if (error) console.error(error);
    else {
      alert("User banned!");
      fetchUser();
    }
  };

  const unBanUser = async () => {
    if (!user) return;
    const { error } = await supabase
      .from("profiles")
      .update({ banned: false })
      .eq("id", user.id);
    if (error) console.error(error);
    else {
      alert("User unbanned!");
      fetchUser();
    }
  };

  useEffect(() => {
    fetchUser();
  }, [id]);

  if (loading || !user)
    return (
      <p className="text-center text-neutral-900 dark:text-neutral-50 mt-10">
        Loading...
      </p>
    );

  const canModify = !user.is_admin;

  // Helper to group skills by type
  const groupSkillsByType = (skills: any[]) => {
    return skills.reduce((acc: any, skill) => {
      const key = skill.type || "Other";
      if (!acc[key]) acc[key] = [];
      acc[key].push(skill.name);
      return acc;
    }, {});
  };

  const offeredGrouped = groupSkillsByType(offeredSkills);
  const requiredGrouped = groupSkillsByType(requiredSkills);

  return (
    <div className="w-full px-4 sm:px-6 lg:px-12 py-8 bg-neutral-100 dark:bg-neutral-900 min-h-screen">
      <div className="max-w-5xl mx-auto flex flex-col gap-6">
        <h1 className="text-3xl font-bold text-neutral-900 dark:text-neutral-50">
          Manage User
        </h1>

        {/* Header Image */}
        <div className="bg-white dark:bg-neutral-800 rounded-xl shadow-md overflow-hidden">
          <img
            src={user.header_url?.trim() ? user.header_url : "/Header.png"}
            alt="Header"
            className="w-full h-40 md:h-56 object-cover"
          />
        </div>

        {/* Avatar and Basic Info */}
        <div className="bg-white dark:bg-neutral-800 rounded-xl shadow-md p-6 flex flex-col sm:flex-row items-center gap-6">
          <img
            src={user.avatar_url?.trim() ? user.avatar_url : "/Avatar.png"}
            alt="Avatar"
            className="w-24 h-24 sm:w-28 sm:h-28 rounded-full border-2 border-neutral-200 dark:border-neutral-700"
          />
          <div className="flex-1">
            <p className="text-neutral-900 dark:text-neutral-50 font-semibold text-lg lg:text-xl">
              Name: {user.name}
            </p>
            <p className="text-neutral-900 dark:text-neutral-50 font-medium">
              Username: {user.username}
            </p>
            <p className="text-neutral-900 dark:text-neutral-50 font-medium">
              Email: {user.email}
            </p>
            <p className="text-neutral-900 dark:text-neutral-50 font-medium">
              Admin: {user.is_admin ? "Yes" : "No"}
            </p>
            <p className="text-neutral-900 dark:text-neutral-50 font-medium">
              Banned: {user.banned ? "Yes" : "No"}
            </p>
            <p className="text-neutral-900 dark:text-neutral-50 font-medium">
              Rating: {user.rating}
            </p>
            <p className="text-neutral-900 dark:text-neutral-50 font-medium">
              Reviews: {user.reviews}
            </p>
          </div>
        </div>

        {/* Skills */}
        <div className="bg-white dark:bg-neutral-800 rounded-xl shadow-md p-6">
          <h3 className="text-lg lg:text-xl 2xl:text-2xl font-semibold text-neutral-900 dark:text-neutral-50">
            Skills
          </h3>

          {/* Offered Skills */}
          <div className="mt-4">
            <p className="text-neutral-700 dark:text-neutral-300 font-medium mb-2">
              Offered:
            </p>
            {Object.keys(offeredGrouped).length === 0 ? (
              <p className="text-neutral-500 dark:text-neutral-400">None</p>
            ) : (
              Object.entries(offeredGrouped).map(([type, names] : any[]) => (
                <div key={type} className="mb-3">
                  <p className="font-semibold text-neutral-800 dark:text-neutral-200">
                    {type}
                  </p>
                  <div className="flex flex-wrap gap-2 mt-1">
                    {names.map((name: string, idx: number) => (
                      <span
                        key={idx}
                        className="bg-blue-100 dark:bg-blue-700 text-blue-800 dark:text-blue-100 px-2 py-1 rounded-full text-sm"
                      >
                        {name}
                      </span>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Required Skills */}
          <div className="mt-6">
            <p className="text-neutral-700 dark:text-neutral-300 font-medium mb-2">
              Required:
            </p>
            {Object.keys(requiredGrouped).length === 0 ? (
              <p className="text-neutral-500 dark:text-neutral-400">None</p>
            ) : (
              Object.entries(requiredGrouped).map(([type, names] : any[]) => (
                <div key={type} className="mb-3">
                  <p className="font-semibold text-neutral-800 dark:text-neutral-200">
                    {type}
                  </p>
                  <div className="flex flex-wrap gap-2 mt-1">
                    {names.map((name: string, idx: number) => (
                      <span
                        key={idx}
                        className="bg-green-100 dark:bg-green-700 text-green-800 dark:text-green-100 px-2 py-1 rounded-full text-sm"
                      >
                        {name}
                      </span>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Warning & Ban Actions */}
        {canModify && (
          <div className="bg-white dark:bg-neutral-800 rounded-xl shadow-md p-6 flex flex-col gap-4">
            <h3 className="text-lg lg:text-xl 2xl:text-2xl font-semibold text-neutral-900 dark:text-neutral-50">
              Admin Actions
            </h3>
            <input
              type="text"
              placeholder="Warning message"
              value={warningMessage}
              onChange={(e) => setWarningMessage(e.target.value)}
              className="p-2 rounded border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-neutral-900 dark:text-neutral-50"
            />
            <Button onClick={warnUser}>Send Warning</Button>

            {user.banned ? (
              <Button variant="default" onClick={unBanUser}>
                Unban User
              </Button>
            ) : (
              <Button variant="destructive" onClick={banUser}>
                Ban User
              </Button>
            )}
          </div>
        )}

        {!canModify && (
          <div className="bg-yellow-50 dark:bg-yellow-900 p-4 rounded-xl shadow-md text-yellow-800 dark:text-yellow-200">
            This user is an admin. You cannot warn or ban them.
          </div>
        )}
      </div>
    </div>
  );
}
