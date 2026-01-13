"use client";

import { useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { Button } from "@/components/ui/button";
import {
  FileText,
  FileImage,
  FileVideo,
  FileAudio,
  File,
  PlayCircle,
  Presentation,
  FileSpreadsheet,
} from "lucide-react";

interface Profile {
  id: string;
  name: string;
  avatar_url?: string | null;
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

export default function ManageCoursePage() {
  const params = useSearchParams();
  const courseId = params.get("id");

  const [course, setCourse] = useState<Course | null>(null);
  const [owner, setOwner] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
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

  const fetchCourse = async () => {
    if (!courseId) return;

    setLoading(true);

    const { data: courseData, error } = await supabase
      .from("courses")
      .select("*")
      .eq("id", courseId)
      .single();

    if (error) {
      console.error("Course fetch error:", error);
      setLoading(false);
      return;
    }

    setCourse(courseData);

    const { data: profileData } = await supabase
      .from("profiles")
      .select("id, name, avatar_url")
      .eq("id", courseData.owner_id)
      .single();

    setOwner(profileData ?? null);
    setLoading(false);
  };

  useEffect(() => {
    fetchCourse();
  }, [courseId]);

  const updateStatus = async (newStatus: "approved" | "rejected") => {
    if (!course) return;
    setSaving(true);

    await supabase.from("courses").update({ status: newStatus }).eq("id", course.id);
    setCourse({ ...course, status: newStatus });
    setSaving(false);
  };

  const renderFileThumbnail = (url: string, name: string) => {
  const ext = name.split(".").pop()?.toLowerCase();

  const baseClass =
    "w-32 h-24 rounded-lg border border-neutral-300 dark:border-neutral-700 flex items-center justify-center bg-neutral-100 dark:bg-neutral-900 relative overflow-hidden";

  /* ---------- IMAGES ---------- */
  if (["jpg", "jpeg", "png", "webp", "gif"].includes(ext || "")) {
    return (
      <img
        src={url}
        alt={name}
        className="w-32 h-24 object-cover rounded-lg"
      />
    );
  }

  /* ---------- VIDEOS (real thumbnail + play overlay) ---------- */
  if (["mp4", "mov", "webm", "mkv"].includes(ext || "")) {
    return (
      <div className={baseClass}>
        <video
          src={url}
          className="absolute inset-0 w-full h-full object-cover"
          preload="metadata"
          muted
        />
        <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
          <PlayCircle className="w-12 h-12 text-white opacity-90" />
        </div>
      </div>
    );
  }

  /* ---------- AUDIO ---------- */
  if (["mp3", "wav", "aac", "ogg"].includes(ext || "")) {
    return (
      <div className={baseClass}>
        <FileAudio className="w-10 h-10 text-purple-600" />
      </div>
    );
  }

  /* ---------- PDF ---------- */
  if (ext === "pdf") {
    return (
      <div className={baseClass}>
        <FileText className="w-10 h-10 text-red-600" />
      </div>
    );
  }

  /* ---------- WORD ---------- */
  if (["doc", "docx"].includes(ext || "")) {
    return (
      <div className={baseClass}>
        <FileText className="w-10 h-10 text-blue-600" />
      </div>
    );
  }

  /* ---------- POWERPOINT ---------- */
  if (["ppt", "pptx"].includes(ext || "")) {
    return (
      <div className={baseClass}>
        <Presentation className="w-10 h-10 text-orange-600" />
      </div>
    );
  }

  /* ---------- EXCEL ---------- */
  if (["xls", "xlsx", "csv"].includes(ext || "")) {
    return (
      <div className={baseClass}>
        <FileSpreadsheet className="w-10 h-10 text-green-600" />
      </div>
    );
  }

  /* ---------- FALLBACK ---------- */
  return (
    <div className={baseClass}>
      <File className="w-10 h-10 text-neutral-600" />
    </div>
  );
};


  if (loading) {
    return <p className="text-center mt-10">Loading…</p>;
  }

  if (!course) {
    return <p className="text-center mt-10">Course not found.</p>;
  }

  return (
    <div className="w-full px-4 sm:px-6 lg:px-12 py-8 bg-neutral-100 dark:bg-neutral-900 min-h-screen">
      <div className="max-w-5xl mx-auto flex flex-col gap-6">
        <h1 className="text-3xl font-bold text-neutral-900 dark:text-neutral-50">
          Manage Course
        </h1>

        {/* Thumbnail */}
        <img
          src={course.thumbnail_url || "/icon.png"}
          className="w-full h-64 md:h-80 object-cover rounded-xl"
        />

        {/* Info */}
        <div className="bg-white dark:bg-neutral-800 rounded-xl shadow-md p-6">
          <h2 className="text-2xl font-semibold">{course.title}</h2>
          <p className="mt-2 text-neutral-600 dark:text-neutral-300">
            {course.description}
          </p>
        </div>

        {/* Files */}
        <div className="bg-white dark:bg-neutral-800 rounded-xl shadow-md p-6">
          <h3 className="text-xl font-semibold mb-4">Files</h3>

          {course.file_url.length === 0 ? (
            <p className="text-neutral-500">No files uploaded.</p>
          ) : (
            <div className="flex gap-4 overflow-x-auto pb-2">
              {course.file_url.map((url, i) => (
                <a
                  key={i}
                  href={url}
                  target="_blank"
                  className="flex-shrink-0 text-center"
                >
                  {renderFileThumbnail(url, course.file_name[i])}
                  <p className="mt-2 text-xs truncate w-32">
                    {course.file_name[i]}
                  </p>
                </a>
              ))}
            </div>
          )}
        </div>

        {/* Status Buttons */}
        {course.status === "pending" && (
          <div className="flex gap-4">
            <Button
              onClick={() => updateStatus("approved")}
              className="bg-green-600"
            >
              Approve
            </Button>
            <Button
              onClick={() => updateStatus("rejected")}
              className="bg-red-600"
            >
              Reject
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
