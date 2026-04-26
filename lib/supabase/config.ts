const PLACEHOLDER_PATTERNS = [
  /^tu[-_]/i,
  /^your[-_]/i,
  /^example/i,
  /^replace[-_]/i,
  /changeme/i,
  /^https:\/\/tu-/i,
  /^https:\/\/your-/i,
  /<.+>/,
];

export interface SupabaseConfigStatus {
  isConfigured: boolean;
  url: string | null;
  anonKey: string | null;
  message: string;
  steps: string[];
}

function isPlaceholder(value: string | undefined) {
  if (!value) {
    return true;
  }

  return PLACEHOLDER_PATTERNS.some((pattern) => pattern.test(value.trim()));
}

function isValidUrl(value: string) {
  try {
    new URL(value);
    return true;
  } catch {
    return false;
  }
}

export function getSupabaseConfigStatus(): SupabaseConfigStatus {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  const steps = [
    "Configura NEXT_PUBLIC_SUPABASE_URL con la URL real de tu proyecto Supabase.",
    "Configura NEXT_PUBLIC_SUPABASE_ANON_KEY con la anon key real del mismo proyecto.",
    "Habilita Anonymous Sign-Ins en Supabase Authentication > Providers > Anonymous.",
    "Ejecuta scripts/001-create-mediaflix-schema.sql y scripts/002-seed-mediaflix-data.sql en el SQL Editor.",
  ];

  if (!url || !anonKey) {
    return {
      isConfigured: false,
      url: url ?? null,
      anonKey: anonKey ?? null,
      message:
        "Faltan NEXT_PUBLIC_SUPABASE_URL y/o NEXT_PUBLIC_SUPABASE_ANON_KEY en .env.local.",
      steps,
    };
  }

  if (isPlaceholder(url) || isPlaceholder(anonKey)) {
    return {
      isConfigured: false,
      url,
      anonKey,
      message:
        "Las variables de Supabase siguen con valores de ejemplo y no apuntan a un proyecto real.",
      steps,
    };
  }

  if (!isValidUrl(url)) {
    return {
      isConfigured: false,
      url,
      anonKey,
      message: "NEXT_PUBLIC_SUPABASE_URL no tiene un formato de URL valido.",
      steps,
    };
  }

  return {
    isConfigured: true,
    url,
    anonKey,
    message: "",
    steps: [],
  };
}
