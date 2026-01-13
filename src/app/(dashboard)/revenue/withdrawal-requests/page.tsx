"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";

interface WithdrawalRequest {
  id: string;
  user_id: string;
  amount: number;
  status: string;
  requested_at: string;
}

interface Profile {
  name: string;
  username: string;
  avatar_url: string | null;
}

export default function WithdrawalRequestsPage() {
  const [requests, setRequests] = useState<WithdrawalRequest[]>([]);
  const [profiles, setProfiles] = useState<Record<string, Profile>>({});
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

  const fetchRequests = async () => {
    setLoading(true);

    const { data: withdrawals, error } = await supabase
      .from("withdraws")
      .select("*")
      .order("requested_at", { ascending: false });

    if (error) {
      console.error(error);
      setLoading(false);
      return;
    }

    setRequests(withdrawals || []);

    const userIds = withdrawals?.map((w) => w.user_id) || [];
    if (userIds.length > 0) {
      const { data: profilesData } = await supabase
        .from("profiles")
        .select("id, name, username, avatar_url")
        .in("id", userIds);

      const profileMap: Record<string, Profile> = {};
      profilesData?.forEach((p) => {
        profileMap[p.id] = p;
      });
      setProfiles(profileMap);
    }

    setLoading(false);
  };

  const approveRequest = async (request: WithdrawalRequest) => {
    setLoading(true);

    await supabase.from("withdraws").update({ status: "approved" }).eq("id", request.id);

    const { data: courses } = await supabase
      .from("courses")
      .select("id")
      .eq("owner_id", request.user_id);

    const courseIds = courses?.map((c) => c.id) || [];

    if (courseIds.length > 0) {
      await supabase
        .from("purchases")
        .update({ creator_amount: 0 })
        .in("course_id", courseIds);
    }

    // 4️⃣ Notify user
    await supabase.from("notifications").insert({
      user_id: request.user_id,
      title: "Withdrawal Approved",
      message: `Your withdrawal of PKR ${request.amount} has been approved.`,
    });

    fetchRequests();
  };

  const rejectRequest = async (request: WithdrawalRequest) => {
    await supabase.from("withdraws").update({ status: "rejected" }).eq("id", request.id);
    await supabase.from("notifications").insert({
            user_id: request.user_id,
            title: "Withdrawal Rejected",
            message: "Your withdrawal request was rejected by admin.",
          });
    fetchRequests();
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  if (loading)
    return <p className="text-center mt-10">Loading withdrawal requests…</p>;

  return (
    <div className="bg-neutral-100 dark:bg-neutral-900 min-h-screen py-8 px-4">
      <div className="max-w-5xl mx-auto flex flex-col gap-6">

        <h1 className="text-3xl font-bold text-neutral-900 dark:text-neutral-50">
          Withdrawal Requests
        </h1>

        {requests.length === 0 && (
          <p className="text-neutral-500">No withdrawal requests found.</p>
        )}

        <div className="flex flex-col gap-4">
          {requests.map((r) => {
            const profile = profiles[r.user_id];

            return (
              <div
                key={r.id}
                className="bg-white dark:bg-neutral-800 rounded-xl shadow-md p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                {/* User Info */}
                <div className="flex gap-4 items-center">
                  {profile?.avatar_url ? (
                    <img
                      src={profile.avatar_url}
                      alt="Avatar"
                      className="w-14 h-14 sm:w-16 sm:h-16 rounded-full object-cover"
                    />
                  ) : (
                    <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-neutral-300 dark:bg-neutral-700" />
                  )}

                  <div className="flex flex-col gap-1">
                    <p className="font-semibold text-neutral-900 dark:text-neutral-50">
                      {profile?.name || r.user_id}
                    </p>
                    <p className="text-sm text-neutral-500">
                      @{profile?.username || "unknown"}
                    </p>
                    <p className="text-sm text-neutral-600 dark:text-neutral-300">
                      Amount: PKR {r.amount.toLocaleString()}
                    </p>
                    <p className="text-xs text-neutral-400">
                      Requested: {new Date(r.requested_at).toLocaleString()}
                    </p>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                  {r.status === "pending" ? (
                    <>
                      <Button
                        onClick={() => approveRequest(r)}
                        className="bg-green-600 w-full sm:w-auto"
                      >
                        Approve
                      </Button>
                      <Button
                        onClick={() => rejectRequest(r)}
                        className="bg-red-600 w-full sm:w-auto"
                      >
                        Reject
                      </Button>
                    </>
                  ) : (
                    <span className="capitalize text-center sm:text-left w-full sm:w-auto">
                      {r.status}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
