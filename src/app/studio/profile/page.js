"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import PhotoUploader from "@/components/studio/PhotoUploader";
import ProfileForm from "@/components/studio/ProfileForm";
import { errorMessage } from "@/lib/errors";
import { getMyProfile } from "@/lib/studio-api";

export default function StudioProfilePage() {
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let live = true;
    getMyProfile()
      .then((p) => live && setProfile(p))
      .catch((err) => live && setError(errorMessage(err)));
    return () => {
      live = false;
    };
  }, []);

  if (error) {
    return (
      <p role="alert" className="text-destructive">
        {error}
      </p>
    );
  }
  if (!profile) return <p role="status" className="text-muted-foreground">Loading your profile…</p>;

  return (
    <div className="space-y-8 rounded-2xl bg-card p-5 sm:p-8">
      <div>
        <h1 className="text-2xl font-medium tracking-tight">Profile</h1>
        {profile.slug && (
          <p className="mt-1 text-sm text-muted-foreground">
            Public page:{" "}
            <Link href={`/artists/${profile.slug}`} className="underline">
              /artists/{profile.slug}
            </Link>
          </p>
        )}
      </div>
      <PhotoUploader
        name={profile.display_name}
        avatarUrl={profile.avatar_url}
        onChange={(url) => url !== null && setProfile((p) => ({ ...p, avatar_url: url }))}
      />
      <hr className="border-border" />
      <ProfileForm profile={profile} onSaved={(p) => setProfile((prev) => ({ ...prev, ...p }))} />
    </div>
  );
}
