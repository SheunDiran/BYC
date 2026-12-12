import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Check,
  Compass,
  Globe,
  Loader2,
  MapPin,
  Navigation,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import { useAuthSession } from '../hooks/useAuthContext.tsx';
import { saveStudentOnboardingOrProfile } from '../lib/api.ts';
import { syncStudentProfileToFirestore } from '../lib/firebase.ts';
import {
  INSTITUTIONS_CATALOG,
  resolveLocationFromCoords,
} from '../lib/personalisation.ts';

interface LocationPreset {
  id: string;
  label: string;
  sublabel: string;
  institution: string;
  institutionId: string;
  city: string;
  state: string;
  country: string;
  queryHint: string;
}

const LOCATION_PRESETS: LocationPreset[] = [
  {
    id: 'unilag',
    label: 'UNILAG · University of Lagos',
    sublabel: 'Akoka, Yaba · Lagos, Nigeria',
    institution: 'University of Lagos',
    institutionId: 'ng-unilag',
    city: 'Lagos',
    state: 'Lagos',
    country: 'Nigeria',
    queryHint: 'UNILAG',
  },
  {
    id: 'lagos',
    label: 'Lagos Mainland & Island',
    sublabel: 'Lagos State · Events, Tech & Internships',
    institution: '',
    institutionId: '',
    city: 'Lagos',
    state: 'Lagos',
    country: 'Nigeria',
    queryHint: 'Lagos',
  },
  {
    id: 'ui',
    label: 'UI · University of Ibadan',
    sublabel: 'Ibadan · Oyo, Nigeria',
    institution: 'University of Ibadan',
    institutionId: 'ng-ui',
    city: 'Ibadan',
    state: 'Oyo',
    country: 'Nigeria',
    queryHint: 'Ibadan',
  },
  {
    id: 'oau',
    label: 'OAU · Obafemi Awolowo University',
    sublabel: 'Ile-Ife · Osun, Nigeria',
    institution: 'Obafemi Awolowo University',
    institutionId: 'ng-oau',
    city: 'Ile-Ife',
    state: 'Osun',
    country: 'Nigeria',
    queryHint: 'Ife',
  },
  {
    id: 'abuja',
    label: 'Abuja FCT & UniAbuja',
    sublabel: 'Federal Capital Territory, Nigeria',
    institution: 'University of Abuja',
    institutionId: 'ng-uniabuja',
    city: 'Abuja',
    state: 'FCT Abuja',
    country: 'Nigeria',
    queryHint: 'Abuja',
  },
  {
    id: 'unn',
    label: 'UNN · University of Nigeria Nsukka',
    sublabel: 'Nsukka · Enugu, Nigeria',
    institution: 'University of Nigeria, Nsukka',
    institutionId: 'ng-unn',
    city: 'Nsukka',
    state: 'Enugu',
    country: 'Nigeria',
    queryHint: 'Nsukka',
  },
  {
    id: 'ph',
    label: 'Port Harcourt · UniPort',
    sublabel: 'Choba · Rivers, Nigeria',
    institution: 'University of Port Harcourt',
    institutionId: 'ng-uniport',
    city: 'Port Harcourt',
    state: 'Rivers',
    country: 'Nigeria',
    queryHint: 'Port Harcourt',
  },
  {
    id: 'remote',
    label: 'Remote & Global Campuses',
    sublabel: 'UK, US, Europe, Canada & Online',
    institution: '',
    institutionId: '',
    city: '',
    state: '',
    country: 'Global',
    queryHint: '',
  },
];

interface LocationTriggerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplied?: (summary: { city: string; institution: string }) => void;
}

export const LocationTriggerModal: React.FC<LocationTriggerModalProps> = ({
  isOpen,
  onClose,
  onApplied,
}) => {
  const navigate = useNavigate();
  const { profile, saveProfile, preferences, savedIds } = useAppStorage();
  const { studentToken, setStudentSession } = useAuthSession();

  const [customInput, setCustomInput] = useState(
    profile.institution || profile.city || ''
  );
  const [detectingGps, setDetectingGps] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const persistAndGo = async (opts: {
    institution: string;
    institutionId?: string;
    city: string;
    state: string;
    country: string;
    exploreQuery?: string;
    exploreLocation?: string;
    exploreMode?: string;
  }) => {
    const locationString = [opts.city, opts.state, opts.country]
      .filter(Boolean)
      .join(', ');

    saveProfile({
      institution: opts.institution,
      institutionId: opts.institutionId || '',
      institutionCity: opts.city,
      institutionState: opts.state,
      institutionCountry: opts.country,
      city: opts.city,
      state: opts.state,
      country: opts.country,
      location: locationString || opts.institution || 'Global',
    });

    if (studentToken) {
      void saveStudentOnboardingOrProfile(studentToken, {
        institution: opts.institution,
        institution_id: opts.institutionId || '',
        institution_city: opts.city,
        institution_state: opts.state,
        institution_country: opts.country,
        location_city: opts.city,
        location_state: opts.state,
        location_country: opts.country,
      })
        .then((u) => setStudentSession(studentToken, u))
        .catch(() => {});
    }

    void syncStudentProfileToFirestore({
      full_name: profile.name || '',
      interests: preferences.interests || [],
      custom_interests: preferences.customInterests || [],
      institution: opts.institution,
      institution_id: opts.institutionId || '',
      institution_city: opts.city,
      institution_state: opts.state,
      institution_country: opts.country,
      location_city: opts.city,
      location_state: opts.state,
      location_country: opts.country,
      saved_ids: savedIds,
      onboarding_completed: true,
      onboarding_step: 4,
    }).catch(() => {});

    window.dispatchEvent(new CustomEvent('btc:location-updated'));
    onApplied?.({ city: opts.city, institution: opts.institution });
    onClose();

    const params = new URLSearchParams();
    if (opts.exploreQuery) params.set('q', opts.exploreQuery);
    if (opts.exploreLocation) params.set('location', opts.exploreLocation);
    if (opts.exploreMode) params.set('mode', opts.exploreMode);
    if (!opts.exploreQuery && !opts.exploreLocation && !opts.exploreMode && opts.country) {
      params.set('location', opts.country);
    }
    navigate(`/opportunities${params.toString() ? `?${params.toString()}` : ''}`);
  };

  const handleUseGps = () => {
    setErrorMessage(null);
    setStatusMessage(null);
    if (!('geolocation' in navigator)) {
      setErrorMessage('Location services are unavailable on this browser. Pick your campus or city below.');
      return;
    }
    setDetectingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setDetectingGps(false);
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const resolved = resolveLocationFromCoords(lat, lng);
        const city = resolved?.city || 'Lagos';
        const state = resolved?.state || 'Lagos';
        const country = resolved?.country || 'Nigeria';
        const isYabaAkoka =
          city.toLowerCase().includes('akoka') || city.toLowerCase().includes('yaba');
        const inst = isYabaAkoka ? 'University of Lagos' : profile.institution || '';
        setStatusMessage(`Detected ${inst ? `${inst} · ` : ''}${city}, ${country}`);
        void persistAndGo({
          institution: inst,
          institutionId: isYabaAkoka ? 'ng-unilag' : profile.institutionId,
          city: city.replace('Akoka / Yaba', 'Lagos'),
          state,
          country,
          exploreLocation: city.includes('Akoka') ? 'Lagos' : city,
        });
      },
      () => {
        setDetectingGps(false);
        setErrorMessage(
          'Location permission was blocked or timed out. Select UNILAG or your city directly below.'
        );
      },
      { enableHighAccuracy: false, timeout: 9000, maximumAge: 300_000 }
    );
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = customInput.trim();
    if (!q) return;
    setErrorMessage(null);

    const lower = q.toLowerCase();
    const matchedInst = INSTITUTIONS_CATALOG.find(
      (inst) =>
        inst.name.toLowerCase().includes(lower) ||
        (inst.short_name || '').toLowerCase() === lower ||
        inst.city.toLowerCase() === lower
    );

    if (matchedInst) {
      void persistAndGo({
        institution: matchedInst.name,
        institutionId: matchedInst.id,
        city: matchedInst.city,
        state: matchedInst.state,
        country: matchedInst.country,
        exploreQuery: matchedInst.short_name || matchedInst.city,
        exploreLocation: matchedInst.city,
      });
      return;
    }

    void persistAndGo({
      institution: '',
      city: q,
      state: '',
      country: '',
      exploreLocation: q,
      exploreQuery: q,
    });
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#061812]/70 backdrop-blur-xs p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="location-trigger-heading"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-xl my-auto rounded-3xl border border-[#D8E2DC] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#171A30] text-[#18181B] dark:text-[#FFFFFF] shadow-2xl overflow-hidden"
          >
            <div className="h-1.5 w-full bg-gradient-to-r from-[#0F766E] via-[#34D399] to-[#C9A24D]" />

            <div className="p-6 sm:p-7 max-h-[86vh] overflow-y-auto space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]">
                    <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Geo-Targeted Opportunity Radar</span>
                  </div>
                  <h2
                    id="location-trigger-heading"
                    className="font-display text-2xl font-bold tracking-tight"
                  >
                    Opportunities Around You
                  </h2>
                  <p className="text-xs sm:text-sm text-[#52525B] dark:text-[#B9BFE3]">
                    Share your GPS location or pick your campus so BTC surfaces nearby events, hackathons, SIWES placements, and campus openings first.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close location selector"
                  className="min-h-[40px] min-w-[40px] -mr-2 -mt-2 rounded-xl flex items-center justify-center text-[#52525B] dark:text-[#B9BFE3] hover:bg-[#F1F5F9] dark:hover:bg-[#222645]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* One-tap GPS detection */}
              <button
                type="button"
                onClick={handleUseGps}
                disabled={detectingGps}
                className="w-full min-h-[52px] px-5 rounded-2xl bg-[#0F766E] hover:bg-[#0D5F59] text-[#FFFFFF] text-sm font-bold inline-flex items-center justify-center gap-2.5 transition-all shadow-sm disabled:opacity-70"
              >
                {detectingGps ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Detecting your location...</span>
                  </>
                ) : (
                  <>
                    <Navigation className="w-4 h-4" aria-hidden="true" />
                    <span>Detect My Current Location &amp; Load Local Feed</span>
                  </>
                )}
              </button>

              {statusMessage && (
                <p className="text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4] flex items-center gap-1.5">
                  <Check className="w-4 h-4 shrink-0" />
                  <span>{statusMessage}</span>
                </p>
              )}

              {errorMessage && (
                <p
                  role="alert"
                  className="text-xs text-[#B91C1C] dark:text-[#FCA5A5] bg-[#FEF2F2] dark:bg-[#3A1619] border border-[#FECACA] dark:border-[#7F1D1D] rounded-xl px-3.5 py-2.5"
                >
                  {errorMessage}
                </p>
              )}

              {/* Search any campus or city */}
              <form onSubmit={handleCustomSubmit} className="flex gap-2">
                <div className="relative flex-1">
                  <Search
                    className="w-4 h-4 text-[#71717A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={customInput}
                    onChange={(e) => setCustomInput(e.target.value)}
                    list="btc-location-inst-datalist"
                    placeholder="Type campus or city (e.g. UNILAG, Yaba, Abuja, UK)..."
                    className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#101324] text-sm focus:outline-none focus:border-[#0F766E]"
                  />
                  <datalist id="btc-location-inst-datalist">
                    {INSTITUTIONS_CATALOG.map((inst) => (
                      <option key={inst.id} value={inst.name} />
                    ))}
                  </datalist>
                </div>
                <button
                  type="submit"
                  className="min-h-[44px] px-4 rounded-xl bg-[#18181B] dark:bg-[#0F766E] text-[#FFFFFF] text-xs font-semibold whitespace-nowrap"
                >
                  Search Area
                </button>
              </form>

              {/* Campus & City Presets */}
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#52525B] dark:text-[#94A3B8]">
                  Instant Campus &amp; City Radars
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {LOCATION_PRESETS.map((preset) => {
                    const isSelected =
                      (preset.institution &&
                        (profile.institution || '')
                          .toLowerCase()
                          .includes(preset.institution.toLowerCase())) ||
                      (!preset.institution &&
                        preset.city &&
                        (profile.city || '').toLowerCase() === preset.city.toLowerCase());
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          void persistAndGo({
                            institution: preset.institution,
                            institutionId: preset.institutionId,
                            city: preset.city,
                            state: preset.state,
                            country: preset.country,
                            exploreQuery: preset.id === 'unilag' ? 'UNILAG' : undefined,
                            exploreLocation: preset.city || undefined,
                            exploreMode: preset.id === 'remote' ? 'Online' : undefined,
                          })
                        }
                        className={`p-3 rounded-2xl border text-left flex items-start gap-2.5 transition-colors ${
                          isSelected
                            ? 'border-[#0F766E] bg-[#F0FDFA] dark:bg-[#0D382B]/60'
                            : 'border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] hover:border-[#0F766E]'
                        }`}
                      >
                        {preset.id === 'remote' ? (
                          <Globe className="w-4 h-4 text-[#0F766E] dark:text-[#5EEAD4] mt-0.5 shrink-0" />
                        ) : (
                          <MapPin className="w-4 h-4 text-[#0F766E] dark:text-[#5EEAD4] mt-0.5 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#18181B] dark:text-[#FFFFFF] truncate">
                            {preset.label}
                          </p>
                          <p className="text-[11px] text-[#52525B] dark:text-[#94A3B8] truncate">
                            {preset.sublabel}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {(profile.city || profile.institution) && (
                <div className="pt-2 border-t border-[#E2E8F0] dark:border-[#2E325C] flex items-center justify-between text-xs text-[#52525B] dark:text-[#B9BFE3]">
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <Sparkles className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#5EEAD4]" />
                    <span>
                      Current: {profile.institution || profile.city || profile.country}
                    </span>
                  </span>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
