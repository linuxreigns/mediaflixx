"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { ProfileCard } from "@/components/profile-card";
import { ProfileDialog } from "@/components/profile-dialog";
import { SupabaseSetupNotice } from "@/components/supabase-setup-notice";
import { Button } from "@/components/ui/button";
import { useProfile } from "@/lib/profile-context";
import { getSupabaseConfigStatus } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/client";
import type { Profile } from "@/lib/types";

async function withTimeout<T>(
  promise: PromiseLike<T>,
  timeoutMs: number,
  message: string,
): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  try {
    return await Promise.race<T>([
      promise,
      new Promise<never>((_, reject) => {
        timeoutId = setTimeout(() => reject(new Error(message)), timeoutMs);
      }),
    ]);
  } finally {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
  }
}

export default function ProfilesPage() {
  const router = useRouter();
  const { currentProfile, setCurrentProfile, profiles, setProfiles } = useProfile();
  const [isEditing, setIsEditing] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const supabaseStatus = useMemo(() => getSupabaseConfigStatus(), []);
  const supabase = useMemo(
    () => (supabaseStatus.isConfigured ? createClient() : null),
    [supabaseStatus],
  );

  useEffect(() => {
    if (!supabase) {
      return;
    }

    const client = supabase;

    async function loadProfiles() {
      setLoading(true);

      try {
        setError(null);

        const {
          data: { session },
        } = await withTimeout(
          client.auth.getSession(),
          8000,
          "Supabase tardo demasiado en responder al cargar la sesion.",
        );

        let currentUser = session?.user ?? null;

        if (!currentUser) {
          const { data, error: anonError } = await withTimeout(
            client.auth.signInAnonymously(),
            8000,
            "Supabase tardo demasiado en crear la sesion anonima.",
          );

          if (anonError || !data?.user) {
            setProfiles([]);
            setUserId(null);
            setError(
              anonError?.message ||
                "No se pudo iniciar sesión anónima con Supabase."
            );
            return;
          }

          currentUser = data.user;
        }

        if (!currentUser) {
          setProfiles([]);
          setUserId(null);
          return;
        }

        setUserId(currentUser.id);
        setLoading(false);

        try {
          const profilesQuery = client
            .from("profiles")
            .select("*")
            .eq("user_id", currentUser.id)
            .order("created_at", { ascending: true });
          const { data, error: profilesError } = await withTimeout<
            Awaited<typeof profilesQuery>
          >(
            profilesQuery,
            8000,
            "Supabase tardo demasiado en cargar los perfiles.",
          );

          if (profilesError) {
            throw profilesError;
          }

          setProfiles(data || []);
          if (
            currentProfile &&
            !(data || []).some(
              (profile: Profile) => profile.id === currentProfile.id,
            )
          ) {
            setCurrentProfile(null);
          }
        } catch (profilesErr) {
          console.error("No se pudieron cargar perfiles", profilesErr);
          setProfiles([]);
        }
      } catch (err) {
        const fetchFailed =
          err instanceof TypeError &&
          /failed to fetch/i.test(err.message);

        setError(
          fetchFailed
            ? "No se pudo conectar con Supabase (Failed to fetch). Revisa tu conexión, URL/KEY de Supabase en .env.local y que Anonymous Sign-Ins esté habilitado."
            : err instanceof Error
            ? err.message
            : "No se pudo iniciar sesión anónima con Supabase."
        );
      } finally {
        setLoading(false);
      }
    }

    loadProfiles();
  }, [currentProfile, reloadKey, setCurrentProfile, setProfiles, supabase]);

  // If a profile is already selected, skip this screen.
  useEffect(() => {
    if (!loading && currentProfile && !isEditing) {
      router.replace("/browse");
    }
  }, [currentProfile, isEditing, loading, router]);

  // If profiles are loaded but none is selected (common if Supabase creates a new anon user),
  // auto-select the first profile to avoid getting stuck on this screen.
  useEffect(() => {
    if (
      !loading &&
      !isEditing &&
      profiles.length > 0 &&
      !currentProfile
    ) {
      const firstProfile = profiles[0];
      setCurrentProfile(firstProfile);
      router.replace("/browse");
    }
  }, [currentProfile, isEditing, loading, profiles, router, setCurrentProfile]);

  if (!supabase) {
    return (
      <SupabaseSetupNotice
        status={supabaseStatus}
        onRetry={() => setReloadKey((n) => n + 1)}
      />
    );
  }

  const handleProfileSelect = (profile: Profile) => {
    if (isEditing) {
      setEditingProfile(profile);
      setDialogOpen(true);
    } else {
      setCurrentProfile(profile);
      router.push("/browse");
    }
  };

  const handleAddProfile = () => {
    setEditingProfile(null);
    setDialogOpen(true);
  };

  const handleSaveProfile = async (name: string, isKids: boolean) => {
    if (!userId) return;

    if (editingProfile) {
      const { data } = await supabase
        .from("profiles")
        .update({ name, is_kids: isKids })
        .eq("id", editingProfile.id)
        .select()
        .single();
      
      if (data) {
        setProfiles(profiles.map((p) => (p.id === data.id ? data : p)));
        // Keep current profile in sync if the edited one is selected
        if (currentProfile?.id === data.id) {
          setCurrentProfile(data);
        }
      }
    } else {
      const { data } = await supabase
        .from("profiles")
        .insert({ user_id: userId, name, is_kids: isKids })
        .select()
        .single();
      
      if (data) {
        setProfiles([...profiles, data]);
        // Auto-select the newly created profile and proceed to browse
        setCurrentProfile(data);
        router.push("/browse");
      }
    }
    setDialogOpen(false);
  };

  const handleDeleteProfile = async () => {
    if (!editingProfile) return;

    await supabase.from("profiles").delete().eq("id", editingProfile.id);
    setProfiles(profiles.filter((p) => p.id !== editingProfile.id));
    if (currentProfile?.id === editingProfile.id) {
      setCurrentProfile(null);
    }
    setDialogOpen(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-pulse text-2xl text-muted-foreground">Loading...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-6">
        <div className="max-w-lg text-center space-y-3">
          <h2 className="text-2xl font-semibold text-foreground">No se pudo cargar perfiles</h2>
          <p className="text-sm text-muted-foreground">{error}</p>
          <p className="text-sm text-muted-foreground">
            Verifica en Supabase que <strong>Anonymous Sign-Ins</strong> esté habilitado en
            Authentication &gt; Providers &gt; Anonymous.
          </p>
          <Button variant="outline" onClick={() => setReloadKey((n) => n + 1)}>
            Reintentar
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background px-4">
      <div className="w-full max-w-4xl text-center">
        <h1 className="text-3xl md:text-5xl font-medium text-foreground mb-2">
          {isEditing ? "Manage Profiles" : "Who's watching?"}
        </h1>
        
        <div className="flex flex-wrap justify-center gap-4 md:gap-6 mt-10 md:mt-16">
          {profiles.map((profile) => (
            <ProfileCard
              key={profile.id}
              profile={profile}
              isEditing={isEditing}
              onClick={() => handleProfileSelect(profile)}
              onEdit={() => {
                setEditingProfile(profile);
                setDialogOpen(true);
              }}
            />
          ))}
          
          {profiles.length < 5 && (
            <ProfileCard isAddNew onClick={handleAddProfile} />
          )}
        </div>

        <div className="mt-12 md:mt-16">
          {isEditing ? (
            <Button
              variant="outline"
              size="lg"
              onClick={() => setIsEditing(false)}
              className="px-8"
            >
              Done
            </Button>
          ) : (
            <Button
              variant="ghost"
              size="lg"
              onClick={() => setIsEditing(true)}
              className="text-muted-foreground hover:text-foreground"
            >
              Manage Profiles
            </Button>
          )}
        </div>
      </div>

      <ProfileDialog
        key={`${editingProfile?.id ?? "new"}-${dialogOpen ? "open" : "closed"}`}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        profile={editingProfile}
        onSave={handleSaveProfile}
        onDelete={editingProfile ? handleDeleteProfile : undefined}
      />
    </div>
  );
}
