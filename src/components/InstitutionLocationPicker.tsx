import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  Check,
  ChevronDown,
  LocateFixed,
  Loader2,
  MapPin,
  Search,
  X,
} from 'lucide-react';
import { fetchInstitutionsCatalog } from '../lib/api.ts';
import {
  INSTITUTIONS_CATALOG,
  NIGERIAN_STATES,
  NIGERIAN_STATE_CITIES,
  SUPPORTED_COUNTRIES,
  findInstitutionByNameOrId,
  resolveLocationFromCoords,
  searchInstitutions,
} from '../lib/personalisation.ts';
import type { InstitutionEntry } from '../shared/types.ts';

export interface InstitutionLocationValue {
  institution: string;
  institutionId: string;
  institutionCountry: string;
  institutionState: string;
  institutionCity: string;
  country: string;
  state: string;
  city: string;
}

interface InstitutionLocationPickerProps {
  mode?: 'both' | 'institution' | 'location';
  value: InstitutionLocationValue;
  onChange: (next: InstitutionLocationValue) => void;
  showGeolocation?: boolean;
  onGeolocationResolved?: (coords: { lat: number; lng: number } | null) => void;
  activeGeoCoords?: { lat: number; lng: number } | null;
}

export const InstitutionLocationPicker: React.FC<InstitutionLocationPickerProps> = ({
  mode = 'both',
  value,
  onChange,
  showGeolocation = true,
  onGeolocationResolved,
  activeGeoCoords = null,
}) => {
  const [searchTerm, setSearchTerm] = useState(value.institution || '');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [manualMode, setManualMode] = useState(() => {
    if (!value.institution) return false;
    return !findInstitutionByNameOrId(value.institution);
  });
  const [catalogResults, setCatalogResults] = useState<InstitutionEntry[]>(INSTITUTIONS_CATALOG);
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [customCountryMode, setCustomCountryMode] = useState(() => {
    return Boolean(value.country && !SUPPORTED_COUNTRIES.includes(value.country));
  });
  const [geoBusy, setGeoBusy] = useState(false);
  const [geoNotice, setGeoNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!manualMode) {
      setSearchTerm(value.institution || '');
    }
  }, [value.institution, manualMode]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    if (!dropdownOpen) return;
    let active = true;
    setLoadingCatalog(true);
    fetchInstitutionsCatalog(searchTerm)
      .then((rows) => {
        if (active) setCatalogResults(rows);
      })
      .finally(() => {
        if (active) setLoadingCatalog(false);
      });
    return () => {
      active = false;
    };
  }, [searchTerm, dropdownOpen]);

  const filteredInstitutions = useMemo(() => {
    const local = searchInstitutions(searchTerm);
    if (catalogResults.length === 0) return local.slice(0, 12);
    return catalogResults.slice(0, 12);
  }, [searchTerm, catalogResults]);

  const citySuggestions = useMemo(() => {
    if (value.country === 'Nigeria' && value.state && NIGERIAN_STATE_CITIES[value.state]) {
      return NIGERIAN_STATE_CITIES[value.state];
    }
    return [];
  }, [value.country, value.state]);

  const selectInstitution = (inst: InstitutionEntry) => {
    setManualMode(false);
    setSearchTerm(inst.name);
    setDropdownOpen(false);
    onChange({
      ...value,
      institution: inst.name,
      institutionId: inst.id,
      institutionCountry: inst.country,
      institutionState: inst.state,
      institutionCity: inst.city,
      country: value.country || inst.country,
      state: value.state || inst.state,
      city: value.city || inst.city,
    });
  };

  const clearInstitution = () => {
    setSearchTerm('');
    setManualMode(false);
    onChange({
      ...value,
      institution: '',
      institutionId: '',
      institutionCountry: '',
      institutionState: '',
      institutionCity: '',
    });
  };

  const handleUseDeviceLocation = () => {
    if (!('geolocation' in navigator)) {
      setGeoNotice({
        type: 'err',
        text: 'Device location is not supported in this browser. Choose your country and state manually below.',
      });
      return;
    }

    setGeoBusy(true);
    setGeoNotice(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = Number(position.coords.latitude.toFixed(4));
        const lng = Number(position.coords.longitude.toFixed(4));
        const resolved = resolveLocationFromCoords(lat, lng);
        onGeolocationResolved?.({ lat, lng });

        if (resolved) {
          onChange({
            ...value,
            country: resolved.country,
            state: resolved.state,
            city: resolved.city,
          });
          setCustomCountryMode(false);
          setGeoNotice({
            type: 'ok',
            text: `Detected area near ${resolved.city}, ${resolved.state} (${resolved.country}) for nearby discovery. Coordinates are not permanently stored.`,
          });
        } else {
          setGeoNotice({
            type: 'ok',
            text: 'Current location enabled for nearby discovery this session. Select your city/country below if you also want it saved on your profile.',
          });
        }
        setGeoBusy(false);
      },
      (err) => {
        setGeoBusy(false);
        const denied = err.code === err.PERMISSION_DENIED;
        setGeoNotice({
          type: 'err',
          text: denied
            ? 'Location permission was declined. No problem — select your country, state, and city manually below.'
            : 'Could not read your device location right now. You can select your location manually below.',
        });
      },
      { enableHighAccuracy: false, timeout: 9000, maximumAge: 180000 }
    );
  };

  const handleClearGeo = () => {
    onGeolocationResolved?.(null);
    setGeoNotice(null);
  };

  const showInst = mode === 'both' || mode === 'institution';
  const showLoc = mode === 'both' || mode === 'location';

  const countrySelectValue = customCountryMode
    ? 'Other'
    : SUPPORTED_COUNTRIES.includes(value.country)
      ? value.country
      : value.country
        ? 'Other'
        : '';

  return (
    <div className="space-y-5">
      {showInst && (
        <div ref={dropdownRef} className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="btc-institution-search"
              className="text-xs font-semibold text-[#18181B] dark:text-[#F4F6FF] flex items-center gap-1.5"
            >
              <Building2 className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#5EEAD4]" />
              <span>School / University / Institution</span>
            </label>

            <button
              type="button"
              onClick={() => {
                const nextManual = !manualMode;
                setManualMode(nextManual);
                setDropdownOpen(false);
                if (nextManual) {
                  onChange({
                    ...value,
                    institutionId: '',
                    institutionCountry: '',
                    institutionState: '',
                    institutionCity: '',
                  });
                }
              }}
              className="text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4] hover:underline"
            >
              {manualMode ? 'Search institution catalog instead' : 'School not listed? Enter manually'}
            </button>
          </div>

          {manualMode ? (
            <div className="space-y-2">
              <div className="flex gap-2">
                <input
                  id="btc-institution-search"
                  type="text"
                  value={value.institution}
                  onChange={(e) =>
                    onChange({
                      ...value,
                      institution: e.target.value,
                      institutionId: '',
                    })
                  }
                  placeholder="Enter your university, polytechnic, college, or school name"
                  className="flex-1 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3.5 text-sm text-[#18181B] dark:text-[#FFFFFF]"
                />
                {value.institution && (
                  <button
                    type="button"
                    onClick={clearInstitution}
                    aria-label="Clear institution"
                    className="min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] text-xs font-medium text-[#52525B] dark:text-[#B9BFE3]"
                  >
                    Clear
                  </button>
                )}
              </div>
              <p className="text-[11px] text-[#52525B] dark:text-[#B9BFE3]">
                Manual entry works anywhere in the world—Nigeria, across Africa, or abroad.
              </p>
            </div>
          ) : (
            <div className="relative">
              <div className="relative flex items-center">
                <Search
                  className="w-4 h-4 text-[#52525B] dark:text-[#B9BFE3] absolute left-3.5 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="btc-institution-search"
                  type="text"
                  role="combobox"
                  aria-expanded={dropdownOpen}
                  aria-autocomplete="list"
                  value={searchTerm}
                  onFocus={() => setDropdownOpen(true)}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setDropdownOpen(true);
                    if (!e.target.value.trim()) {
                      clearInstitution();
                    }
                  }}
                  placeholder="Search UNILAG, UI, OAU, ABU, UNN, FUTA, Covenant, KNUST, Oxford..."
                  className="w-full min-h-[46px] pl-10 pr-16 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] text-sm text-[#18181B] dark:text-[#FFFFFF] focus:border-[#0F766E]"
                />
                <div className="absolute right-2 flex items-center gap-1">
                  {searchTerm && (
                    <button
                      type="button"
                      onClick={clearInstitution}
                      aria-label="Clear selected school"
                      className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[#52525B] hover:text-[#18181B] dark:text-[#B9BFE3]"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setDropdownOpen((open) => !open)}
                    aria-label="Toggle institution list"
                    className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[#52525B] dark:text-[#B9BFE3]"
                  >
                    <ChevronDown className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {dropdownOpen && (
                <div className="absolute z-30 mt-1.5 w-full max-h-64 overflow-y-auto rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] shadow-xl divide-y divide-[#E2E8F0]/60 dark:divide-[#2E325C]/60">
                  {loadingCatalog && filteredInstitutions.length === 0 ? (
                    <div className="p-4 text-xs text-[#52525B] dark:text-[#B9BFE3] flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Searching institutions...</span>
                    </div>
                  ) : filteredInstitutions.length === 0 ? (
                    <div className="p-4 space-y-2 text-xs text-[#52525B] dark:text-[#B9BFE3]">
                      <p>No catalog match for &ldquo;{searchTerm}&rdquo;.</p>
                      <button
                        type="button"
                        onClick={() => {
                          setManualMode(true);
                          setDropdownOpen(false);
                          onChange({
                            ...value,
                            institution: searchTerm.trim(),
                            institutionId: '',
                          });
                        }}
                        className="font-semibold text-[#0F766E] dark:text-[#5EEAD4] underline"
                      >
                        Use &ldquo;{searchTerm.trim()}&rdquo; as my school
                      </button>
                    </div>
                  ) : (
                    <>
                      {filteredInstitutions.map((inst) => {
                        const selected =
                          value.institutionId === inst.id ||
                          value.institution.toLowerCase() === inst.name.toLowerCase();
                        return (
                          <button
                            key={inst.id}
                            type="button"
                            onClick={() => selectInstitution(inst)}
                            className={`w-full px-4 py-3 text-left flex items-center justify-between gap-3 hover:bg-[#F8FAFC] dark:hover:bg-[#23284A] transition-colors ${
                              selected ? 'bg-[#F0FDFA] dark:bg-[#132625]' : ''
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-[#18181B] dark:text-[#FFFFFF] truncate">
                                {inst.name}
                                {inst.short_name ? ` (${inst.short_name})` : ''}
                              </p>
                              <p className="text-[11px] text-[#52525B] dark:text-[#B9BFE3]">
                                {inst.city}, {inst.state} · {inst.country} · {inst.kind}
                              </p>
                            </div>
                            {selected && (
                              <Check className="w-4 h-4 text-[#0F766E] dark:text-[#5EEAD4] shrink-0" />
                            )}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => {
                          setManualMode(true);
                          setDropdownOpen(false);
                          if (searchTerm.trim()) {
                            onChange({
                              ...value,
                              institution: searchTerm.trim(),
                              institutionId: '',
                            });
                          }
                        }}
                        className="w-full px-4 py-2.5 text-left text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4] bg-[#F8FAFC] dark:bg-[#111424] hover:underline"
                      >
                        + My institution isn&apos;t listed — enter manually
                      </button>
                    </>
                  )}
                </div>
              )}

              {value.institution && (
                <p className="mt-1.5 text-[11px] text-[#0F766E] dark:text-[#5EEAD4] font-medium">
                  Selected: {value.institution}
                  {value.institutionCity || value.institutionCountry
                    ? ` (${[value.institutionCity, value.institutionState, value.institutionCountry]
                        .filter(Boolean)
                        .join(', ')})`
                    : ''}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {showLoc && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#18181B] dark:text-[#F4F6FF]">
              <MapPin className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#5EEAD4]" />
              <span>Your Location (for local &amp; regional opportunities)</span>
            </div>

            {showGeolocation && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={geoBusy}
                  onClick={handleUseDeviceLocation}
                  className="min-h-[36px] px-3 rounded-xl border border-[#0F766E]/40 bg-[#F0FDFA] dark:bg-[#132625] text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4] inline-flex items-center gap-1.5 hover:border-[#0F766E] transition-colors disabled:opacity-60"
                >
                  {geoBusy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <LocateFixed className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {activeGeoCoords ? 'Refresh nearby location' : 'Use my current location'}
                  </span>
                </button>
                {activeGeoCoords && (
                  <button
                    type="button"
                    onClick={handleClearGeo}
                    className="min-h-[36px] px-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] text-[11px] font-medium text-[#52525B] dark:text-[#B9BFE3]"
                  >
                    Clear GPS
                  </button>
                )}
              </div>
            )}
          </div>

          {geoNotice && (
            <div
              className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                geoNotice.type === 'ok'
                  ? 'border-[#0F766E]/30 bg-[#F0FDFA] dark:bg-[#132625] text-[#0F766E] dark:text-[#5EEAD4]'
                  : 'border-[#DC2626]/30 bg-[#FEF2F2] dark:bg-[#311519] text-[#B91C1C] dark:text-[#FCA5A5]'
              }`}
            >
              {geoNotice.text}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="btc-loc-country" className="block text-xs font-medium mb-1">
                Country
              </label>
              <select
                id="btc-loc-country"
                value={countrySelectValue}
                onChange={(e) => {
                  const chosen = e.target.value;
                  if (chosen === 'Other') {
                    setCustomCountryMode(true);
                    onChange({ ...value, country: '', state: '', city: '' });
                  } else {
                    setCustomCountryMode(false);
                    onChange({
                      ...value,
                      country: chosen,
                      state: chosen === value.country ? value.state : '',
                      city: chosen === value.country ? value.city : '',
                    });
                  }
                }}
                className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3 text-sm text-[#18181B] dark:text-[#FFFFFF]"
              >
                <option value="">Select country</option>
                {SUPPORTED_COUNTRIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              {customCountryMode && (
                <input
                  type="text"
                  value={value.country}
                  onChange={(e) => onChange({ ...value, country: e.target.value })}
                  placeholder="Enter country name"
                  className="mt-2 w-full min-h-[40px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3 text-xs"
                />
              )}
            </div>

            <div>
              <label htmlFor="btc-loc-state" className="block text-xs font-medium mb-1">
                State / Region
              </label>
              {value.country === 'Nigeria' ? (
                <select
                  id="btc-loc-state"
                  value={value.state}
                  onChange={(e) =>
                    onChange({
                      ...value,
                      state: e.target.value,
                      city: '',
                    })
                  }
                  className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3 text-sm text-[#18181B] dark:text-[#FFFFFF]"
                >
                  <option value="">Select Nigerian state</option>
                  {NIGERIAN_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id="btc-loc-state"
                  type="text"
                  value={value.state}
                  onChange={(e) => onChange({ ...value, state: e.target.value })}
                  placeholder="e.g. Greater Accra, London, Ontario"
                  className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3 text-sm text-[#18181B] dark:text-[#FFFFFF]"
                />
              )}
            </div>

            <div>
              <label htmlFor="btc-loc-city" className="block text-xs font-medium mb-1">
                City / Town
              </label>
              <input
                id="btc-loc-city"
                type="text"
                list="btc-city-suggestions"
                value={value.city}
                onChange={(e) => onChange({ ...value, city: e.target.value })}
                placeholder={
                  citySuggestions.length > 0
                    ? `e.g. ${citySuggestions[0]}`
                    : 'e.g. Yaba, Wuse, Nsukka'
                }
                className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3 text-sm text-[#18181B] dark:text-[#FFFFFF]"
              />
              {citySuggestions.length > 0 && (
                <datalist id="btc-city-suggestions">
                  {citySuggestions.map((city) => (
                    <option key={city} value={city} />
                  ))}
                </datalist>
              )}
            </div>
          </div>

          {citySuggestions.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-[#52525B] dark:text-[#B9BFE3]">
                Quick areas in {value.state}:
              </span>
              {citySuggestions.map((area) => {
                const active = value.city.toLowerCase() === area.toLowerCase();
                return (
                  <button
                    key={area}
                    type="button"
                    onClick={() => onChange({ ...value, city: area })}
                    className={`min-h-[30px] px-2.5 rounded-lg border text-[11px] font-medium transition-colors ${
                      active
                        ? 'border-[#0F766E] bg-[#0F766E] text-[#FFFFFF]'
                        : 'border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] text-[#52525B] dark:text-[#B9BFE3]'
                    }`}
                  >
                    {area}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
