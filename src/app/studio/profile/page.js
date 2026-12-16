"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import PhotoUploader from "@/components/studio/PhotoUploader";
import ProfileForm from "@/components/studio/ProfileForm";
import { hasPublicWork } from "@/lib/artist-self";
import { errorMessage } from "@/lib/errors";
import { getMyProfile, getStudioOverview } from "@/lib/studio-api";
import { tierLabel } from "@/lib/tier";

export default function StudioProfilePage() {
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState(null);
  const [isPublic, setIsPublic] = useState(false);

  useEffect(() => {
    let live = true;
    getMyProfile()
      .then((p) => live && setProfile(p))
      .catch((err) => live && setError(errorMessage(err)));
    // Without an approved work there is no public page yet; if this fails, leave the link out.
    getStudioOverview()
      .then((o) => live && setIsPublic(hasPublicWork(o.by_status)))
      .catch(() => {});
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
        {tierLabel(profile.tier) && (
          <p className="mt-1 text-sm text-muted-foreground">
            Your tier: {profile.tier === "master" ? "Master Artist" : "Emerging Artist"}. Canvico sets it; it can’t be changed here.
          </p>
        )}
        {isPublic && profile.slug && (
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
