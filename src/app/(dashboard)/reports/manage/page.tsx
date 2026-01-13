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
  skillsOffered: string[];
  skillsRequired: string[];
  rating: number;
  reviews: number;
}

interface Report {
  id: string;
  user_id: string;
  reporter_id: string;
  topic: string;
  message: string;
  status: string;
}

export default function ManageReportPage() {
  const params = useSearchParams();
  const router = useRouter();
  const reportId = params.get("id");

  const [report, setReport] = useState<Report | null>(null);
  const [reportedUser, setReportedUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(false);
  const [warningMessage, setWarningMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [checking, setChecking] = useState(true);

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

  const currentUserId = "CURRENT_USER_ID"; // Replace with actual logged-in user ID

  const fetchReport = async () => {
    if (!reportId) return;
    setLoading(true);

    const { data: reportData, error: reportError } = await supabase
      .from("reports")
      .select("*")
      .eq("id", reportId)
      .single();

    if (reportError) {
      console.error(reportError);
      setLoading(false);
      return;
    }

    setReport(reportData as Report);

    const { data: userData, error: userError } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", reportData?.user_id)
      .single();

    if (userError) console.error(userError);
    else setReportedUser(userData as User);

    setLoading(false);
  };

  const warnUser = async () => {
    if (!reportedUser || !warningMessage) return;
    if (reportedUser.is_admin) {
      alert("You cannot warn this user because they are an admin.");
      return;
    }

    const { error } = await supabase.from("notifications").insert([
      {
        user_id: reportedUser.id,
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
    if (!reportedUser) return;
    if (reportedUser.is_admin) {
      alert("You cannot ban this user because they are an admin.");
      return;
    }

    const { error } = await supabase
      .from("profiles")
      .update({ banned: true })
      .eq("id", reportedUser.id);

    if (error) console.error(error);
    else {
      alert("User banned!");
      fetchReport();
    }
  };

  const updateReportStatus = async (status: "resolved" | "dismissed") => {
    if (!report) return;
    if (reportedUser?.id === currentUserId) {
      alert("You cannot resolve or dismiss your own report.");
      return;
    }

    setSaving(true);

    const { error } = await supabase
      .from("reports")
      .update({ status })
      .eq("id", report.id);

    if (error) console.error(error);
    else {
      alert(`Report ${status}`);
      fetchReport();
    }

    setSaving(false);
  };

  useEffect(() => {
    fetchReport();
  }, [reportId]);

  if (loading || !report || !reportedUser)
    return (
      <p className="text-neutral-900 dark:text-neutral-50 text-center mt-10">
        Loading...
      </p>
    );

  const canResolveOrDismiss =
    report.status === "pending" && reportedUser.id !== currentUserId;
  const canWarnOrBan =
    reportedUser.id !== currentUserId && !reportedUser.is_admin;

  return (
    <div className="w-full px-4 sm:px-6 lg:px-12 py-8 bg-neutral-100 dark:bg-neutral-900 min-h-screen">
      <div className="max-w-5xl mx-auto flex flex-col gap-6">
        <h1 className="text-3xl font-bold text-neutral-900 dark:text-neutral-50">
          Manage Report
        </h1>

        {/* Report Card */}
        <div className="bg-white dark:bg-neutral-800 rounded-xl shadow-md p-6 w-full flex flex-col gap-4">
          <h2 className="text-xl font-semibold text-neutral-900 dark:text-neutral-50">
            {report.topic}
          </h2>
          <p className="text-neutral-700 dark:text-neutral-300">{report.message}</p>
          <span
            className={`px-3 py-1 text-sm rounded inline-block max-w-min font-medium ${
              report.status === "pending"
                ? "bg-yellow-500 text-white"
                : report.status === "resolved"
                ? "bg-green-600 text-white"
                : "bg-gray-500 text-white"
            }`}
          >
            {report.status}
          </span>

          {canResolveOrDismiss && (
            <div className="flex flex-col sm:flex-row gap-4 mt-4">
              <Button
                onClick={() => updateReportStatus("resolved")}
                disabled={saving}
                className="bg-green-600 hover:bg-green-700 w-full sm:w-auto"
              >
                Mark as Resolved
              </Button>
              <Button
                onClick={() => updateReportStatus("dismissed")}
                disabled={saving}
                className="bg-red-600 hover:bg-red-700 w-full sm:w-auto"
              >
                Mark as Dismissed
              </Button>
            </div>
          )}
        </div>

        {/* Reported User Card */}
        <div className="bg-white dark:bg-neutral-800 rounded-xl shadow-md w-full flex flex-col gap-4 overflow-hidden">
          <div className="relative h-40 w-full">
            <img
              src={reportedUser.header_url?.trim() || "/Header.png"}
              alt="Header"
              className="w-full h-full object-cover"
            />
            <img
              src={reportedUser.avatar_url?.trim() || "/Avatar.png"}
              alt="Avatar"
              className="w-24 h-24 rounded-full border-4 border-white dark:border-neutral-800 absolute -bottom-12 left-6 object-cover shadow-lg"
            />
          </div>

          <div className="pt-16 px-6 flex flex-col gap-1">
            <p className="text-neutral-900 dark:text-neutral-50 font-semibold text-lg">
              {reportedUser.name}
            </p>
            <p className="text-neutral-700 dark:text-neutral-300">@{reportedUser.username}</p>
            <p className="text-neutral-700 dark:text-neutral-300">{reportedUser.email}</p>
            <p className="text-neutral-700 dark:text-neutral-300">
              Admin: {reportedUser.is_admin ? "Yes" : "No"}
            </p>
            <p className="text-neutral-700 dark:text-neutral-300">
              Banned: {reportedUser.banned ? "Yes" : "No"}
            </p>
            <p className="text-neutral-700 dark:text-neutral-300">
              Rating: {reportedUser.rating} | Reviews: {reportedUser.reviews}
            </p>
          </div>

          {canWarnOrBan && (
            <div className="px-6 py-4 flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                placeholder="Warning message"
                value={warningMessage}
                onChange={(e) => setWarningMessage(e.target.value)}
                className="flex-1 p-3 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-neutral-900 dark:text-neutral-50"
              />
              <Button onClick={warnUser} disabled={saving}>
                Send Warning
              </Button>
              {!reportedUser.banned && (
                <Button variant="destructive" onClick={banUser} disabled={saving}>
                  Ban User
                </Button>
              )}
            </div>
          )}

          {!canWarnOrBan && reportedUser.is_admin && (
            <p className="px-6 pb-4 text-neutral-600 dark:text-neutral-400 text-sm">
              This user is an admin. You cannot warn or ban them.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
