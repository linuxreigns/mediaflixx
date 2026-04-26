"use client";

import { Button } from "@/components/ui/button";
import type { SupabaseConfigStatus } from "@/lib/supabase/config";

interface SupabaseSetupNoticeProps {
  status: SupabaseConfigStatus;
  onRetry?: () => void;
}

export function SupabaseSetupNotice({
  status,
  onRetry,
}: SupabaseSetupNoticeProps) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-6">
      <div className="max-w-xl space-y-4 rounded-2xl border border-border/60 bg-card/80 p-6 text-left shadow-sm">
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold text-foreground">
            Supabase no esta configurado
          </h1>
          <p className="text-sm text-muted-foreground">{status.message}</p>
        </div>

        <ol className="list-decimal space-y-2 pl-5 text-sm text-muted-foreground">
          {status.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>

        <div className="rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">
          Archivo esperado: <code>.env.local</code>
        </div>

        {onRetry ? (
          <Button variant="outline" onClick={onRetry}>
            Reintentar
          </Button>
        ) : null}
      </div>
    </div>
  );
}
