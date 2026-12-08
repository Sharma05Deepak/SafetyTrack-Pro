import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { NtpcLogoBadge, SafetyTrackWordmark } from './NtpcBrandMark';
import { SafeImage } from './SafeImage';

const PLANT_HERO_IMAGE = `${import.meta.env.BASE_URL}src/assets/images/ntpc_barauni_plant_hero_1796642137506.jpg`;

interface LoginScreenProps {
  onGoogleLogin: () => Promise<{ ok: boolean; error?: string }>;
  googleLoading?: boolean;
  externalError?: string | null;
  initializing?: boolean;
}

export function LoginScreen({
  onGoogleLogin,
  googleLoading = false,
  externalError = null,
  initializing = false,
}: LoginScreenProps) {
  const [error, setError] = useState<string | null>(null);

  const handleGoogleClick = async () => {
    setError(null);
    const result = await onGoogleLogin();
    if (!result.ok && result.error) {
      setError(result.error);
    }
  };

  const activeError = error || externalError;

  return (
    <div className="min-h-screen bg-white text-[#182230] flex flex-col lg:grid lg:grid-cols-12">
      {/* Screen 1 Visual Showcase: Sky Blue Gradient + NTPC Barauni Emblem + SafetyTrack + Power Plant + Blue/Gold Wave */}
      <section className="lg:col-span-7 xl:col-span-7 relative flex flex-col justify-between overflow-hidden bg-gradient-to-b from-[#1E88E5] via-[#7CC4FA] via-45% to-[#D8EEFF] min-h-[54vh] lg:min-h-screen">
        {/* Top Brand Cluster matching Mockup Screen 1 */}
        <div className="relative z-10 flex flex-col items-center text-center px-6 pt-9 sm:pt-12 pb-3 space-y-2">
          <NtpcLogoBadge />

          <p className="font-display text-base sm:text-lg font-extrabold text-[#102A43] tracking-tight pt-0.5">
            NTPC, Barauni
          </p>

          <div className="pt-0.5 drop-shadow-[0_1px_1px_rgba(255,255,255,0.85)]">
            <SafetyTrackWordmark size="lg" />
          </div>

          <p className="mt-1 px-4 py-1 rounded-full bg-white/80 backdrop-blur-xs text-xs sm:text-sm font-bold text-[#0B4DA2] tracking-tight shadow-xs">
            Track • Prevent • Stay Safe
          </p>
        </div>

        {/* Full-bleed Thermal Power Plant Photo + Iconic Curved Blue & Gold Bottom Wave */}
        <div className="relative w-full flex-1 min-h-[215px] sm:min-h-[280px] flex items-end">
          <SafeImage
            src={PLANT_HERO_IMAGE}
            alt="NTPC Barauni thermal power station with cooling towers and striped chimneys"
            className="w-full h-full object-cover object-center absolute inset-0"
            fallbackLabel="NTPC Barauni Power Plant"
          />
          <div
            className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-[#C7E7FF] via-[#D8EEFF]/65 to-transparent pointer-events-none"
            aria-hidden="true"
          />

          {/* Curved Blue + Yellow Wave matching Mockup Screen 1 */}
          <svg
            viewBox="0 0 400 78"
            preserveAspectRatio="none"
            className="relative z-10 w-full h-16 sm:h-20 block"
            aria-hidden="true"
          >
            <path
              d="M0,18 C115,54 275,62 400,20 L400,78 L0,78 Z"
              fill="#FFC107"
            />
            <path
              d="M0,4 C112,48 258,66 400,46 L400,78 L0,78 Z"
              fill="#0B4DA2"
            />
            <path
              d="M0,58 C135,34 265,36 400,58 L400,78 L0,78 Z"
              fill="#FFFFFF"
            />
          </svg>
        </div>
      </section>

      {/* Bottom White Card on Mobile / Right Sign-In Column on Desktop */}
      <main className="flex-1 lg:col-span-5 xl:col-span-5 bg-white flex flex-col items-center justify-center px-6 pt-3 pb-8 sm:p-10 lg:p-12">
        <div className="w-full max-w-sm space-y-5 text-center">
          <div className="space-y-1">
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B3C7D] tracking-tight">
              NTPC Barauni
            </h1>
            <p className="font-display text-sm sm:text-base font-bold text-[#102A43]">
              Safety First... Always
            </p>
          </div>

          {initializing ? (
            <div
              role="status"
              aria-label="Initializing NTPC Barauni SafetyTrack"
              className="py-6 flex flex-col items-center justify-center gap-3"
            >
              <div className="w-12 h-12 rounded-full border-4 border-[#DCE9F9] border-t-[#0B4DA2] animate-spin" />
              <p className="text-xs font-medium text-[#526071]">
                Loading SafetyTrack...
              </p>
            </div>
          ) : (
            <div className="space-y-3.5 pt-1">
              <button
                type="button"
                onClick={handleGoogleClick}
                disabled={googleLoading}
                className="w-full min-h-[52px] px-6 py-3.5 rounded-full bg-[#0B4DA2] hover:bg-[#083A7E] active:scale-[0.99] text-white font-display font-bold text-base shadow-md shadow-[#0B4DA2]/20 transition-all flex items-center justify-center gap-2.5 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B4DA2]"
              >
                <ShieldCheck className="w-5 h-5 shrink-0 text-[#FFC107]" aria-hidden="true" />
                <span>
                  {googleLoading ? 'Signing in...' : 'Sign in with Google'}
                </span>
              </button>

              {activeError && (
                <div
                  role="alert"
                  className="rounded-2xl bg-[#FDEEEE] border border-[#F8D0D0] px-4 py-3 text-xs text-left text-[#B42318]"
                >
                  {activeError}
                </div>
              )}

              <p className="text-xs text-[#526071] pt-2 leading-relaxed">
                Authorized NTPC Barauni personnel &amp; HSE stewards · Shift attendance
                check-in/out, near miss reporting, analytics &amp; safety library.
              </p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
