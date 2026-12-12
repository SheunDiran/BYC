import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Cloud,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Flag,
  FolderPlus,
  Globe,
  GraduationCap,
  Heart,
  Inbox,
  Loader2,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Megaphone,
  MessageCircle,
  MessageSquareWarning,
  Pause,
  Play,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Send,
  Server,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingUp,
  Users,
  XCircle,
} from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import { AppShell } from '../components/AppShell.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import { useAuthSession } from '../hooks/useAuthContext.tsx';
import {
  BackendUnavailableError,
  adminCheckSource,
  adminCreateAnnouncement,
  adminCreateCategory,
  adminCreateCuratedContent,
  adminCreateOpportunity,
  adminCreateSource,
  adminDecideDiscovery,
  adminDeleteCuratedContent,
  adminDeleteSource,
  adminPatchOpportunity,
  adminPatchSource,
  adminPreviewIngestion,
  adminQueueIngestionDraft,
  adminReviewSubmission,
  adminRunDiscoveryCycle,
  adminSaveChannelConfig,
  adminScoutOpportunities,
  adminSendDigest,
  adminSendTestEmail,
  adminSendWaitlistBroadcast,
  adminUpdateAnnouncement,
  adminUpdateCategory,
  adminUpdateContributor,
  adminUpdateReport,
  adminUpdateSeasonalConfig,
  adminUpdateWaitlistStatus,
  claimAdminPasscode,
  downloadAdminSubscribersCsv,
  fetchAdminAnalytics,
  fetchAdminChannelConfig,
  fetchAdminDigestPreview,
  fetchAdminDiscoveryOverview,
  fetchAdminOverview,
  fetchAdminSubscribers,
  fetchAdminSystemStatus,
  fetchCuratedContentFeed,
  fetchPublicConfig,
  fetchSeasonalShowcase,
  getAdminAuthStatus,
  loginAdmin,
  type AdminAnalyticsData,
  type AdminDigestDispatchSummary,
  type AdminDiscoveryOverview,
  type AdminOverviewData,
  type AdminSubscribersResponse,
  type AdminSystemStatus,
  type IngestionPreviewResult,
  type ScoutOpportunitiesResponse,
} from '../lib/api.ts';
import { computeCloudAdminAnalytics } from '../lib/adminAnalytics.ts';
import {
  AUTHORIZED_ADMIN_EMAIL,
  deleteCuratedContentFromFirestore,
  fetchAdminFirestoreAnalyticsData,
  fetchChannelConfigFromFirestore,
  fetchCloudOpportunitiesFromFirestore,
  fetchCuratedContentFromFirestore,
  fetchSeasonalConfigFromFirestore,
  isAuthorizedAdminFirebaseUser,
  saveChannelConfigToFirestore,
  saveCuratedContentToFirestore,
  saveSeasonalConfigToFirestore,
  signInWithGooglePopup,
  signOutFirebase,
  subscribeFirebaseAuth,
  syncDiscoverySourceToFirestore,
  syncOpportunityToFirestore,
  testFirestoreConnection,
  updateWaitlistSubscriberStatusInFirestore,
  type CloudNewsletterDoc,
  type CloudStudentProfileDoc,
  type CloudWaitlistDoc,
} from '../lib/firebase.ts';
import {
  buildWhatsappDirectUrl,
  buildWhatsappShareUrl,
  buildXIntentUrl,
  formatWhatsappBroadcastDigest,
  formatXBroadcastPost,
  resolveXProfileUrl,
} from '../lib/socialChannels.ts';
import { INITIAL_SAMPLE_OPPORTUNITIES, INITIAL_SEASONAL_CONFIG } from '../server/seedData.ts';
import { formatWatDate, formatWatDateTime } from '../lib/dates.ts';
import {
  DEFAULT_OPPORTUNITY_CATEGORIES,
  PARTICIPATION_MODES,
  type ChannelConfig,
  type CuratedContentRecord,
  type Opportunity,
  type ParticipationMode,
  type SeasonalConfig,
  type SourceAccessMethod,
  type SourceGroupCategory,
  type SourceReliabilityLevel,
  type SubmissionProposedFields,
  type SubmissionRecord,
  type WaitlistStatus,
} from '../shared/types.ts';

type AdminTab =
  | 'analytics'
  | 'channels'
  | 'queue'
  | 'discovery'
  | 'seasonal'
  | 'ingestion'
  | 'listings'
  | 'subscribers'
  | 'categories'
  | 'contributors'
  | 'announcements'
  | 'reports'
  | 'audit';

const SAMPLE_WHATSAPP_FORWARD = `📢 *COWRYTECH UNDERGRADUATE PRODUCT & ENGINEERING FELLOWSHIP 2026*
Open to 200L–400L students across Nigerian universities (Engineering, CS, Design & Business).
✅ 12-week hybrid mentorship + ₦120,000 monthly stipend
📍 Lagos & Remote
🗓️ Application closes 30 July 2026
Apply via official portal: https://cowrytech.example.org/fellowship`;

function escapeCsvCell(raw: string): string {
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function buildCloudWaitlistCsv(rows: CloudWaitlistDoc[]): string {
  const headers = [
    'ID',
    'Full Name',
    'Email',
    'Institution',
    'City',
    'State',
    'Country',
    'Marketing Consent',
    'Status',
    'Source',
    'Signed Up At',
  ];
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) =>
      [
        r.id,
        r.full_name,
        r.email,
        r.institution,
        r.city,
        r.state,
        r.country,
        r.marketing_consent ? 'Yes' : 'No',
        r.status,
        r.source,
        r.createdAtIso,
      ]
        .map((v) => escapeCsvCell(String(v ?? '')))
        .join(',')
    ),
  ];
  return lines.join('\n');
}

export const AdminPage: React.FC = () => {
  const { savedIds } = useAppStorage();
  const { adminToken, setAdminToken } = useAuthSession();

  const [authStatus, setAuthStatus] = useState<{
    envConfigured: boolean;
    needsClaim: boolean;
    backendAvailable: boolean;
  } | null>(null);
  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [analytics, setAnalytics] = useState<AdminAnalyticsData | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [tab, setTab] = useState<AdminTab>('analytics');
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [rejectNotes, setRejectNotes] = useState<Record<string, string>>({});

  // Cloud Firestore Admin Auth & Live Snapshot State
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [cloudData, setCloudData] = useState<{
    waitlist: CloudWaitlistDoc[];
    profiles: CloudStudentProfileDoc[];
    newsletter: CloudNewsletterDoc[];
  } | null>(null);

  // Queue & Listing Filters + Inline Moderation Edits
  const [queueFilter, setQueueFilter] = useState<string>('all');
  const [queueQuery, setQueueQuery] = useState<string>('');
  const [editingSubId, setEditingSubId] = useState<string | null>(null);
  const [editedFields, setEditedFields] = useState<Partial<SubmissionProposedFields>>({});
  const [listingFilter, setListingFilter] = useState<string>('all');
  const [listingQuery, setListingQuery] = useState<string>('');

  // Admin Subscribers & Waitlist state
  const [subscribersData, setSubscribersData] = useState<AdminSubscribersResponse | null>(null);
  const [subscribersLoading, setSubscribersLoading] = useState(false);
  const [subQuery, setSubQuery] = useState('');
  const [subStatus, setSubStatus] = useState<'all' | WaitlistStatus>('all');
  const [subFromDate, setSubFromDate] = useState('');
  const [subToDate, setSubToDate] = useState('');
  const [digestSummary, setDigestSummary] = useState<AdminDigestDispatchSummary | null>(null);
  const [digestBusy, setDigestBusy] = useState(false);

  // New Category
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');

  // New Announcement
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');

  // Quick verified opportunity create
  const [newTitle, setNewTitle] = useState('');
  const [newCat, setNewCat] = useState('Internships');
  const [newOrg, setNewOrg] = useState('');
  const [newInst, setNewInst] = useState('Multi-institution / Open');
  const [newSummary, setNewSummary] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newLoc, setNewLoc] = useState('Nigeria (Remote)');
  const [newMode, setNewMode] = useState<ParticipationMode>('Online');
  const [newElig, setNewElig] = useState('Open to undergraduates');
  const [newUrl, setNewUrl] = useState('https://');

  // WhatsApp / Forwarded Announcement Ingestion Prototype
  const [ingestRaw, setIngestRaw] = useState('');
  const [ingestBusy, setIngestBusy] = useState(false);
  const [ingestResult, setIngestResult] = useState<IngestionPreviewResult | null>(null);
  const [ingestDraft, setIngestDraft] = useState({
    title: '',
    category: 'Internships',
    organiser: '',
    institution: 'Multi-institution / Open',
    location: '',
    mode: 'Online' as ParticipationMode,
    eligibility: '',
    fee: 'Free',
    source_url: '',
    registration_url: '',
    summary: '',
    description: '',
  });

  // Discovery Engine, Sources & Verification Queue
  const [discoveryOverview, setDiscoveryOverview] = useState<AdminDiscoveryOverview | null>(null);
  const [discoveryLoading, setDiscoveryLoading] = useState(false);
  const [cycleBusy, setCycleBusy] = useState(false);
  const [scoutQuery, setScoutQuery] = useState('');
  const [scoutCategoryHint, setScoutCategoryHint] = useState('');
  const [scoutAutoPublish, setScoutAutoPublish] = useState(false);
  const [scoutBusy, setScoutBusy] = useState(false);
  const [scoutResult, setScoutResult] = useState<ScoutOpportunitiesResponse | null>(null);
  const [sourceBusyId, setSourceBusyId] = useState<string | null>(null);
  const [discoveryDecisionBusyId, setDiscoveryDecisionBusyId] = useState<string | null>(null);
  const [discoveryNotes, setDiscoveryNotes] = useState<Record<string, string>>({});
  const [newSourceForm, setNewSourceForm] = useState<{
    name: string;
    url: string;
    source_category: SourceGroupCategory;
    organisation: string;
    access_method: SourceAccessMethod;
    reliability: SourceReliabilityLevel;
    frequency_hours: number;
    notes: string;
  }>({
    name: '',
    url: '',
    source_category: 'official',
    organisation: '',
    access_method: 'rss',
    reliability: 'high',
    frequency_hours: 12,
    notes: '',
  });

  // Festive & Announcement Email Blast
  const [broadcastSubject, setBroadcastSubject] = useState(
    'December Party Era is Live at Beyond the Classroom!'
  );
  const [broadcastHeadline, setBroadcastHeadline] = useState(
    'Celebrate December & Discover Verified Student Opportunities'
  );
  const [broadcastMessage, setBroadcastMessage] = useState(
    "We're live with Beyond the Classroom! Explore verified scholarships, year-end hackathons, campus DevFests, festive December events, and curated growth opportunities built around your interests."
  );
  const [broadcastAudience, setBroadcastAudience] = useState<'opted_in' | 'all_active'>('opted_in');
  const [broadcastFestive, setBroadcastFestive] = useState(true);
  const [broadcastBusy, setBroadcastBusy] = useState(false);
  const [broadcastFeedback, setBroadcastFeedback] = useState<string | null>(null);

  // Seasonal December Mode, Santa's Picks & Curated Content
  const [seasonalForm, setSeasonalForm] = useState<SeasonalConfig>(INITIAL_SEASONAL_CONFIG);
  const [seasonalBusy, setSeasonalBusy] = useState(false);
  const [cloudOppsForSeasonal, setCloudOppsForSeasonal] = useState<Opportunity[]>(
    INITIAL_SAMPLE_OPPORTUNITIES
  );
  const [curatedItems, setCuratedItems] = useState<CuratedContentRecord[]>([]);
  const [contentBusy, setContentBusy] = useState(false);
  const [newContentForm, setNewContentForm] = useState<{
    kind: CuratedContentRecord['kind'];
    title: string;
    summary: string;
    url: string;
    tag: string;
    published_date: string;
  }>({
    kind: 'resource',
    title: '',
    summary: '',
    url: 'https://',
    tag: 'Guide',
    published_date: new Date().toISOString().slice(0, 10),
  });

  // Channels, Email Diagnostics & Social Dispatch State
  const [systemStatus, setSystemStatus] = useState<AdminSystemStatus | null>(null);
  const [systemLoading, setSystemLoading] = useState(false);
  const [firestoreOnline, setFirestoreOnline] = useState<boolean | null>(null);
  const [channelForm, setChannelForm] = useState<ChannelConfig>({
    whatsapp_digits: '',
    whatsapp_channel_url: '',
    x_handle: '',
    x_url: '',
    community_tagline: 'Instant student drops on WhatsApp & X alongside weekly verified digests.',
  });
  const [channelBusy, setChannelBusy] = useState(false);
  const [testEmailTo, setTestEmailTo] = useState<string>(AUTHORIZED_ADMIN_EMAIL);
  const [testEmailBusy, setTestEmailBusy] = useState(false);
  const [testEmailResult, setTestEmailResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [socialHeadline, setSocialHeadline] = useState('Verified Student Drops');
  const [waCopyFeedback, setWaCopyFeedback] = useState(false);
  const [xCopyFeedback, setXCopyFeedback] = useState(false);

  useEffect(() => {
    getAdminAuthStatus().then(setAuthStatus).catch(() => {});
  }, []);

  useEffect(() => {
    const unsub = subscribeFirebaseAuth((user) => {
      setFirebaseUser(user);
      if (!user) {
        setCloudData(null);
        setCloudError(null);
      }
    });
    return unsub;
  }, []);

  const loadAnalytics = useCallback(async () => {
    if (!adminToken) return;
    setAnalyticsLoading(true);
    try {
      const data = await fetchAdminAnalytics(adminToken);
      setAnalytics(data);
    } catch (err) {
      if (err instanceof Error && err.message === 'UNAUTHORIZED') {
        setAdminToken(null);
      }
    } finally {
      setAnalyticsLoading(false);
    }
  }, [adminToken, setAdminToken]);

  const loadCloudAnalytics = useCallback(async () => {
    if (!firebaseUser) return;
    setCloudLoading(true);
    setCloudError(null);
    try {
      const snapshot = await fetchAdminFirestoreAnalyticsData();
      setCloudData(snapshot);
    } catch (err) {
      setCloudData(null);
      const rawMsg = err instanceof Error ? err.message : 'Unable to query Firestore.';
      if (rawMsg.includes('Missing or insufficient permissions') || rawMsg.includes('PERMISSION_DENIED')) {
        setCloudError(
          `Signed in as ${firebaseUser.email || 'unknown user'}, which is not in the Firestore admin allowlist. Sign in with the authorized admin Google account.`
        );
      } else {
        setCloudError('Could not load Cloud Firestore analytics right now.');
      }
    } finally {
      setCloudLoading(false);
    }
  }, [firebaseUser]);

  const loadOverview = useCallback(async () => {
    if (!adminToken) return;
    try {
      const [overviewRes, analyticsRes] = await Promise.all([
        fetchAdminOverview(adminToken),
        fetchAdminAnalytics(adminToken),
      ]);
      setOverview(overviewRes);
      setAnalytics(analyticsRes);
    } catch (err) {
      if (err instanceof Error && err.message === 'UNAUTHORIZED') {
        setAdminToken(null);
      }
    }
  }, [adminToken, setAdminToken]);

  const loadSubscribers = useCallback(async () => {
    if (!adminToken) return;
    setSubscribersLoading(true);
    try {
      const data = await fetchAdminSubscribers(adminToken, {
        q: subQuery.trim() || undefined,
        status: subStatus,
        fromDate: subFromDate || undefined,
        toDate: subToDate || undefined,
      });
      setSubscribersData(data);
    } catch (err) {
      if (err instanceof Error && err.message === 'UNAUTHORIZED') {
        setAdminToken(null);
      }
    } finally {
      setSubscribersLoading(false);
    }
  }, [adminToken, setAdminToken, subQuery, subStatus, subFromDate, subToDate]);

  const loadDiscoveryOverview = useCallback(async () => {
    if (!adminToken) return;
    setDiscoveryLoading(true);
    try {
      const data = await fetchAdminDiscoveryOverview(adminToken);
      setDiscoveryOverview(data);
      setSeasonalForm(data.seasonal_config);
      setCuratedItems(data.curated_content);
    } catch (err) {
      if (err instanceof Error && err.message === 'UNAUTHORIZED') {
        setAdminToken(null);
      }
    } finally {
      setDiscoveryLoading(false);
    }
  }, [adminToken, setAdminToken]);

  const loadSeasonalAndContentState = useCallback(async () => {
    try {
      const [showcase, cloudCfg, cloudOpps, cloudContent, publicFeed] = await Promise.all([
        fetchSeasonalShowcase().catch(() => null),
        fetchSeasonalConfigFromFirestore().catch(() => null),
        fetchCloudOpportunitiesFromFirestore().catch(() => []),
        fetchCuratedContentFromFirestore(true).catch(() => []),
        fetchCuratedContentFeed().catch(() => null),
      ]);

      if (cloudCfg) {
        setSeasonalForm(cloudCfg);
      } else if (showcase?.config) {
        setSeasonalForm(showcase.config);
      }

      const cloudMap = new Map(cloudOpps.map((o) => [o.id, o]));
      const mergedOpps = INITIAL_SAMPLE_OPPORTUNITIES.map((sample) => {
        const cloud = cloudMap.get(sample.id);
        return cloud ? ({ ...sample, ...cloud } as Opportunity) : sample;
      });
      setCloudOppsForSeasonal(mergedOpps);

      if (cloudContent.length > 0) {
        setCuratedItems(cloudContent);
      } else if (publicFeed) {
        setCuratedItems([
          ...publicFeed.articles,
          ...publicFeed.events,
          ...publicFeed.resources,
          ...publicFeed.editorialAnnouncements,
        ]);
      }
    } catch {
      // Keep safe defaults
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (adminToken && (tab === 'discovery' || tab === 'seasonal')) {
      void loadDiscoveryOverview();
    } else if (tab === 'seasonal') {
      void loadSeasonalAndContentState();
    }
  }, [adminToken, tab, loadDiscoveryOverview, loadSeasonalAndContentState]);

  useEffect(() => {
    if (adminToken && tab === 'subscribers') {
      void loadSubscribers();
    }
  }, [adminToken, tab, loadSubscribers]);

  const cloudAdminAuthorized = isAuthorizedAdminFirebaseUser(firebaseUser);
  const hasConsoleAccess = Boolean(adminToken || cloudAdminAuthorized);

  const loadChannelsAndSystem = useCallback(async () => {
    setSystemLoading(true);
    try {
      const [probeOk, pubCfg, cloudCfg, backendStatus, backendChannels] = await Promise.all([
        testFirestoreConnection().catch(() => false),
        fetchPublicConfig().catch(() => null),
        fetchChannelConfigFromFirestore().catch(() => null),
        adminToken ? fetchAdminSystemStatus(adminToken).catch(() => null) : Promise.resolve(null),
        adminToken ? fetchAdminChannelConfig(adminToken).catch(() => null) : Promise.resolve(null),
      ]);
      setFirestoreOnline(probeOk);
      if (backendStatus) {
        setSystemStatus(backendStatus);
      }
      const resolvedChannels: ChannelConfig = {
        whatsapp_digits:
          backendChannels?.whatsapp_digits ||
          cloudCfg?.whatsapp_digits ||
          pubCfg?.whatsappDigits ||
          '',
        whatsapp_channel_url:
          backendChannels?.whatsapp_channel_url ||
          cloudCfg?.whatsapp_channel_url ||
          pubCfg?.whatsappChannelUrl ||
          '',
        x_handle: backendChannels?.x_handle || cloudCfg?.x_handle || pubCfg?.xHandle || '',
        x_url: backendChannels?.x_url || cloudCfg?.x_url || pubCfg?.xUrl || '',
        community_tagline:
          backendChannels?.community_tagline ||
          cloudCfg?.community_tagline ||
          pubCfg?.communityTagline ||
          'Instant student drops on WhatsApp & X alongside weekly verified digests.',
      };
      setChannelForm(resolvedChannels);
    } finally {
      setSystemLoading(false);
    }
  }, [adminToken]);

  useEffect(() => {
    if (hasConsoleAccess && tab === 'channels') {
      void loadChannelsAndSystem();
    }
  }, [hasConsoleAccess, tab, loadChannelsAndSystem]);

  useEffect(() => {
    if (
      hasConsoleAccess &&
      firebaseUser?.emailVerified &&
      (tab === 'analytics' || tab === 'subscribers' || tab === 'channels')
    ) {
      void loadCloudAnalytics();
    }
  }, [hasConsoleAccess, tab, firebaseUser, loadCloudAnalytics]);

  const effectiveAnalytics = useMemo<AdminAnalyticsData | null>(() => {
    if (analytics) return analytics;
    if (cloudAdminAuthorized && cloudData) {
      return computeCloudAdminAnalytics(
        cloudData.waitlist,
        cloudData.profiles,
        INITIAL_SAMPLE_OPPORTUNITIES
      );
    }
    return null;
  }, [analytics, cloudAdminAuthorized, cloudData]);

  const cloudFilteredWaitlist = useMemo(() => {
    if (!cloudData) return [];
    const q = subQuery.trim().toLowerCase();
    const fromMs = subFromDate ? Date.parse(subFromDate) : Number.NaN;
    const toMs = subToDate ? Date.parse(`${subToDate}T23:59:59.999Z`) : Number.NaN;
    return cloudData.waitlist.filter((w) => {
      if (subStatus !== 'all' && w.status !== subStatus) return false;
      const createdMs = Date.parse(w.createdAtIso);
      if (!Number.isNaN(fromMs) && !Number.isNaN(createdMs) && createdMs < fromMs) return false;
      if (!Number.isNaN(toMs) && !Number.isNaN(createdMs) && createdMs > toMs) return false;
      if (!q) return true;
      return (
        w.full_name.toLowerCase().includes(q) ||
        w.email.toLowerCase().includes(q) ||
        w.institution.toLowerCase().includes(q) ||
        w.source.toLowerCase().includes(q)
      );
    });
  }, [cloudData, subQuery, subStatus, subFromDate, subToDate]);

  const cloudSummary = useMemo(() => {
    if (!cloudData) return null;
    const waitlistEmails = new Set(
      cloudData.waitlist.map((w) => w.email.trim().toLowerCase()).filter(Boolean)
    );
    const instCounts = new Map<string, number>();
    const interestCounts = new Map<string, number>();
    const locationCounts = new Map<string, number>();

    for (const w of cloudData.waitlist) {
      if (w.institution.trim()) {
        instCounts.set(w.institution.trim(), (instCounts.get(w.institution.trim()) || 0) + 1);
      }
      const loc = [w.state.trim(), w.country.trim()].filter(Boolean).join(', ') || w.city.trim();
      if (loc) {
        locationCounts.set(loc, (locationCounts.get(loc) || 0) + 1);
      }
    }
    for (const p of cloudData.profiles) {
      if (p.institution.trim()) {
        instCounts.set(p.institution.trim(), (instCounts.get(p.institution.trim()) || 0) + 1);
      }
      const loc =
        [p.location_state.trim(), p.location_country.trim()].filter(Boolean).join(', ') ||
        p.location_city.trim();
      if (loc) {
        locationCounts.set(loc, (locationCounts.get(loc) || 0) + 1);
      }
      for (const item of [...p.interests, ...p.custom_interests]) {
        const clean = item.trim();
        if (clean) {
          interestCounts.set(clean, (interestCounts.get(clean) || 0) + 1);
        }
      }
    }

    return {
      waitlistTotal: cloudData.waitlist.length,
      uniqueWaitlistEmails: waitlistEmails.size,
      marketingOptIn: cloudData.waitlist.filter((w) => w.marketing_consent).length,
      profilesTotal: cloudData.profiles.length,
      onboardingCompleted: cloudData.profiles.filter((p) => p.onboarding_completed).length,
      topInstitutions: Array.from(instCounts.entries())
        .map(([label, count]) => ({ label, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 6),
      topInterests: Array.from(interestCounts.entries())
        .map(([label, count]) => ({ label, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 8),
      topLocations: Array.from(locationCounts.entries())
        .map(([label, count]) => ({ label, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 6),
    };
  }, [cloudData]);

  const mergedWaitlist = useMemo(() => {
    type WaitlistDisplayRow = {
      id: string;
      full_name: string;
      email: string;
      institution: string;
      country: string;
      state: string;
      city: string;
      marketing_consent: boolean;
      status: WaitlistStatus;
      source: string;
      created_at: string;
      store: 'backend' | 'cloud';
    };

    const rows: WaitlistDisplayRow[] = [];
    const seenEmails = new Set<string>();

    if (adminToken && subscribersData) {
      for (const w of subscribersData.waitlist) {
        const key = w.email.trim().toLowerCase();
        seenEmails.add(key);
        rows.push({
          id: w.id,
          full_name: w.full_name,
          email: w.email,
          institution: w.institution || '',
          country: w.country || '',
          state: w.state || '',
          city: w.city || '',
          marketing_consent: w.marketing_consent,
          status: w.status,
          source: w.source,
          created_at: w.created_at,
          store: 'backend',
        });
      }
    }

    for (const cw of cloudFilteredWaitlist) {
      const key = cw.email.trim().toLowerCase();
      if (seenEmails.has(key)) continue;
      seenEmails.add(key);
      rows.push({
        id: cw.id,
        full_name: cw.full_name,
        email: cw.email,
        institution: cw.institution,
        country: cw.country,
        state: cw.state,
        city: cw.city,
        marketing_consent: cw.marketing_consent,
        status: cw.status,
        source: cw.source,
        created_at: cw.createdAtIso,
        store: 'cloud',
      });
    }

    return rows;
  }, [adminToken, subscribersData, cloudFilteredWaitlist]);

  const mergedNewsletter = useMemo(() => {
    const items: {
      id: string;
      first_name: string;
      email: string;
      consent: boolean;
      frequency: string;
      subscribed_at: string;
      store: 'backend' | 'cloud';
    }[] = [];
    const seen = new Set<string>();
    if (adminToken && subscribersData) {
      for (const nl of subscribersData.newsletter) {
        const key = nl.email.trim().toLowerCase();
        seen.add(key);
        items.push({
          id: nl.id,
          first_name: nl.first_name,
          email: nl.email,
          consent: nl.consent,
          frequency: nl.frequency,
          subscribed_at: nl.subscribed_at,
          store: 'backend',
        });
      }
    }
    for (const cnl of cloudData?.newsletter || []) {
      const key = cnl.email.trim().toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      items.push({
        id: cnl.id,
        first_name: cnl.first_name,
        email: cnl.email,
        consent: cnl.consent,
        frequency: cnl.frequency,
        subscribed_at: cnl.createdAtIso,
        store: 'cloud',
      });
    }
    return items;
  }, [adminToken, subscribersData, cloudData]);

  const filteredSubmissions = useMemo(() => {
    if (!overview) return [];
    const q = queueQuery.trim().toLowerCase();
    return overview.submissions.filter((sub) => {
      if (queueFilter !== 'all' && sub.status !== queueFilter) return false;
      if (!q) return true;
      return (
        sub.proposed_fields.title.toLowerCase().includes(q) ||
        sub.proposed_fields.organiser.toLowerCase().includes(q) ||
        sub.proposed_fields.category.toLowerCase().includes(q) ||
        (sub.contributor_name || '').toLowerCase().includes(q)
      );
    });
  }, [overview, queueFilter, queueQuery]);

  const filteredOpportunities = useMemo(() => {
    if (!overview) return [];
    const q = listingQuery.trim().toLowerCase();
    return overview.opportunities.filter((opp) => {
      if (listingFilter !== 'all' && opp.status !== listingFilter) return false;
      if (!q) return true;
      return (
        opp.title.toLowerCase().includes(q) ||
        opp.organiser.toLowerCase().includes(q) ||
        opp.institution.toLowerCase().includes(q) ||
        opp.category.toLowerCase().includes(q)
      );
    });
  }, [overview, listingFilter, listingQuery]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const token = authStatus?.needsClaim
        ? await claimAdminPasscode(passcode)
        : await loginAdmin(passcode);
      setAdminToken(token);
      setPasscode('');
    } catch (err) {
      if (err instanceof BackendUnavailableError) {
        setAuthError(
          'Backend passcode server is offline on this static host. Sign in with your Admin Google Account instead to access Cloud Firestore Analytics and Waitlist records.'
        );
      } else {
        setAuthError(err instanceof Error ? err.message : 'Sign-in failed.');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleAdminGoogleSignIn = async () => {
    setCloudError(null);
    try {
      await signInWithGooglePopup();
    } catch (err) {
      setCloudError(err instanceof Error ? err.message : 'Google sign-in failed.');
    }
  };

  const openModerationEditor = (sub: SubmissionRecord) => {
    if (editingSubId === sub.id) {
      setEditingSubId(null);
      setEditedFields({});
      return;
    }
    setEditingSubId(sub.id);
    setEditedFields({
      title: sub.proposed_fields.title,
      category: sub.proposed_fields.category,
      organiser: sub.proposed_fields.organiser,
      institution: sub.proposed_fields.institution,
      location: sub.proposed_fields.location,
      fee: sub.proposed_fields.fee,
      eligibility: sub.proposed_fields.eligibility,
      source_url: sub.proposed_fields.source_url,
      registration_url: sub.proposed_fields.registration_url,
      summary: sub.proposed_fields.summary,
    });
  };

  const handleReviewSubmission = async (
    id: string,
    action: 'approve' | 'reject' | 'request_updates'
  ) => {
    if (!adminToken) return;
    const note = (rejectNotes[id] || '').trim();
    if ((action === 'reject' || action === 'request_updates') && note.length < 3) {
      setActionMessage(
        action === 'reject'
          ? 'Enter brief feedback in the note field before rejecting.'
          : 'Enter specific update instructions in the note field before requesting updates.'
      );
      return;
    }
    try {
      await adminReviewSubmission(adminToken, id, {
        action,
        review_note: note || undefined,
        proposed_fields: editingSubId === id ? editedFields : undefined,
      });
      setActionMessage(
        action === 'approve'
          ? 'Submission approved and published live.'
          : action === 'request_updates'
            ? 'Updates requested from contributor with moderation notes.'
            : 'Submission rejected with feedback.'
      );
      if (editingSubId === id) {
        setEditingSubId(null);
        setEditedFields({});
      }
      await loadOverview();
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : 'Action failed.');
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    try {
      await adminCreateCategory(adminToken, { name: catName.trim(), description: catDesc.trim() });
      setCatName('');
      setCatDesc('');
      setActionMessage('Category added to live explorer & onboarding.');
      await loadOverview();
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : 'Could not add category.');
    }
  };

  const handleCreateAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    try {
      await adminCreateAnnouncement(adminToken, {
        title: annTitle.trim(),
        body: annBody.trim(),
      });
      setAnnTitle('');
      setAnnBody('');
      setActionMessage('Platform announcement published to Alerts.');
      await loadOverview();
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : 'Could not post announcement.');
    }
  };

  const handleCreateVerified = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    try {
      await adminCreateOpportunity(adminToken, {
        title: newTitle.trim(),
        category: newCat,
        organiser: newOrg.trim(),
        institution: newInst.trim(),
        summary: newSummary.trim(),
        description: newDesc.trim(),
        location: newLoc.trim(),
        mode: newMode,
        eligibility: newElig.trim(),
        fee: 'Free',
        source_url: newUrl.trim(),
        registration_url: newUrl.trim(),
        featured: true,
      });
      setNewTitle('');
      setNewOrg('');
      setNewSummary('');
      setNewDesc('');
      setActionMessage('Verified opportunity published directly.');
      await loadOverview();
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : 'Could not create listing.');
    }
  };

  const handlePreviewIngestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setIngestBusy(true);
    setActionMessage(null);
    try {
      const result = await adminPreviewIngestion(adminToken, {
        raw_text: ingestRaw,
        source_channel: 'WhatsApp Community Forward (Intake)',
      });
      setIngestResult(result);
      setIngestDraft({
        title: result.preview.title || '',
        category: result.preview.category || 'Other',
        organiser: result.preview.organiser || '',
        institution: result.preview.institution || 'Multi-institution / Open',
        location: result.preview.location || '',
        mode: result.preview.mode || 'Online',
        eligibility: result.preview.eligibility || '',
        fee: result.preview.fee || 'Free',
        source_url: result.preview.source_url || '',
        registration_url: result.preview.registration_url || result.preview.source_url || '',
        summary: result.preview.summary || '',
        description: result.preview.description || '',
      });
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : 'Ingestion preview failed.');
    } finally {
      setIngestBusy(false);
    }
  };

  const handleQueueIngestedDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    try {
      await adminQueueIngestionDraft(adminToken, ingestDraft);
      setActionMessage('Extracted draft queued into Review Queue for human verification (not auto-published).');
      setIngestRaw('');
      setIngestResult(null);
      setTab('queue');
      await loadOverview();
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : 'Could not queue draft.');
    }
  };

  const handleCreateDiscoverySource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setActionMessage(null);
    try {
      const created = await adminCreateSource(adminToken, newSourceForm);
      if (cloudAdminAuthorized) {
        await syncDiscoverySourceToFirestore(created).catch(() => {});
      }
      setNewSourceForm({
        name: '',
        url: '',
        source_category: 'official',
        organisation: '',
        access_method: 'rss',
        reliability: 'high',
        frequency_hours: 12,
        notes: '',
      });
      setActionMessage(`Added discovery source "${created.name}".`);
      await loadDiscoveryOverview();
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : 'Failed to add source.');
    }
  };

  const handleRunDiscoveryCycle = async () => {
    if (!adminToken) return;
    setCycleBusy(true);
    setActionMessage(null);
    try {
      const run = await adminRunDiscoveryCycle(adminToken);
      setActionMessage(
        `Discovery cycle finished: checked ${run.sources_checked} sources, found ${run.new_discoveries} new announcements, skipped ${run.duplicates_skipped} duplicates.`
      );
      await Promise.all([loadDiscoveryOverview(), loadOverview()]);
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : 'Discovery cycle failed.');
    } finally {
      setCycleBusy(false);
    }
  };

  const handleRunWebScout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || scoutQuery.trim().length < 3) return;
    setScoutBusy(true);
    setActionMessage(null);
    setScoutResult(null);
    try {
      const result = await adminScoutOpportunities(adminToken, {
        query: scoutQuery.trim(),
        categoryHint: scoutCategoryHint.trim() || undefined,
        autoPublish: scoutAutoPublish,
      });
      setScoutResult(result);
      setActionMessage(
        `AI Web Scout found ${result.scoutedCount} candidates (${result.autoPublishedCount} auto-published, ${result.duplicatesSkipped} skipped as duplicates).`
      );
      await Promise.all([loadDiscoveryOverview(), loadOverview()]);
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : 'AI Web Scout failed.');
    } finally {
      setScoutBusy(false);
    }
  };

  const handleSaveSeasonalConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSeasonalBusy(true);
    setActionMessage(null);
    try {
      let updated: SeasonalConfig = seasonalForm;
      if (adminToken) {
        updated = await adminUpdateSeasonalConfig(adminToken, {
          december_mode_enabled: seasonalForm.december_mode_enabled,
          headline: seasonalForm.headline,
          intro: seasonalForm.intro,
          show_countdown: seasonalForm.show_countdown,
          show_santas_picks: seasonalForm.show_santas_picks,
          show_december_events: seasonalForm.show_december_events,
        });
      }
      if (cloudAdminAuthorized) {
        await saveSeasonalConfigToFirestore({
          december_mode_enabled: seasonalForm.december_mode_enabled,
          headline: seasonalForm.headline,
          intro: seasonalForm.intro,
          show_countdown: seasonalForm.show_countdown,
          show_santas_picks: seasonalForm.show_santas_picks,
          show_december_events: seasonalForm.show_december_events,
        });
      }
      setSeasonalForm(updated);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('btc:seasonal-updated'));
      }
      setActionMessage(
        seasonalForm.december_mode_enabled
          ? 'December Showcase enabled and synced across live homepage.'
          : 'December Showcase toggled off; standard homepage view active.'
      );
      if (adminToken) await loadDiscoveryOverview();
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : 'Could not update seasonal settings.');
    } finally {
      setSeasonalBusy(false);
    }
  };

  const handleToggleSantasPick = async (opp: Opportunity) => {
    setActionMessage(null);
    const nextPick = !Boolean(opp.is_santas_pick);
    try {
      let updatedOpp: Opportunity = { ...opp, is_santas_pick: nextPick };
      if (adminToken) {
        const res = await adminPatchOpportunity(adminToken, opp.id, {
          is_santas_pick: nextPick,
        });
        updatedOpp = res;
        await loadOverview();
      }
      if (cloudAdminAuthorized) {
        await syncOpportunityToFirestore(updatedOpp);
        setCloudOppsForSeasonal((prev) =>
          prev.map((item) => (item.id === opp.id ? { ...item, is_santas_pick: nextPick } : item))
        );
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('btc:seasonal-updated'));
        window.dispatchEvent(new Event('btc:opportunities-updated'));
      }
      setActionMessage(
        nextPick
          ? `Added "${opp.title}" to Santa's Picks.`
          : `Removed "${opp.title}" from Santa's Picks.`
      );
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : "Could not update Santa's Pick.");
    }
  };

  const handleCreateCuratedContent = async (e: React.FormEvent) => {
    e.preventDefault();
    setContentBusy(true);
    setActionMessage(null);
    try {
      let created: CuratedContentRecord;
      if (adminToken) {
        created = await adminCreateCuratedContent(adminToken, {
          kind: newContentForm.kind,
          title: newContentForm.title.trim(),
          summary: newContentForm.summary.trim(),
          url: newContentForm.url.trim(),
          tag: newContentForm.tag.trim() || 'Guide',
          published_date: newContentForm.published_date || null,
          active: true,
        });
      } else {
        created = {
          id: `cnt_${Date.now().toString(36)}`,
          kind: newContentForm.kind,
          title: newContentForm.title.trim(),
          summary: newContentForm.summary.trim(),
          url: newContentForm.url.trim(),
          tag: newContentForm.tag.trim() || 'Guide',
          published_date: newContentForm.published_date || new Date().toISOString().slice(0, 10),
          active: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
      }
      if (cloudAdminAuthorized) {
        await saveCuratedContentToFirestore(created);
      }
      setCuratedItems((prev) => [created, ...prev.filter((i) => i.id !== created.id)]);
      setNewContentForm({
        kind: 'resource',
        title: '',
        summary: '',
        url: 'https://',
        tag: 'Guide',
        published_date: new Date().toISOString().slice(0, 10),
      });
      setActionMessage(`Published "${created.title}" into separate ${created.kind} feed.`);
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : 'Failed to create curated content.');
    } finally {
      setContentBusy(false);
    }
  };

  const handleDeleteCuratedContent = async (id: string) => {
    setActionMessage(null);
    try {
      if (adminToken) {
        await adminDeleteCuratedContent(adminToken, id);
      }
      if (cloudAdminAuthorized) {
        await deleteCuratedContentFromFirestore(id);
      }
      setCuratedItems((prev) => prev.filter((item) => item.id !== id));
      setActionMessage('Removed curated content item.');
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : 'Could not delete item.');
    }
  };

  const handleSaveChannels = async (e: React.FormEvent) => {
    e.preventDefault();
    setChannelBusy(true);
    setActionMessage(null);
    try {
      let saved: ChannelConfig = { ...channelForm };
      if (adminToken) {
        saved = await adminSaveChannelConfig(adminToken, channelForm);
      }
      if (cloudAdminAuthorized) {
        await saveChannelConfigToFirestore(saved);
      }
      setChannelForm(saved);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('btc:channels-updated'));
      }
      setActionMessage('WhatsApp & X channel settings saved and broadcast across the site.');
      await loadChannelsAndSystem();
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : 'Could not save channel settings.');
    } finally {
      setChannelBusy(false);
    }
  };

  const handleSendTestEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setTestEmailBusy(true);
    setTestEmailResult(null);
    try {
      const res = await adminSendTestEmail(adminToken, {
        to: testEmailTo.trim(),
        recipientName: 'Seun (BTC Admin)',
      });
      if (res.ok) {
        setTestEmailResult({
          ok: true,
          text: `Test email sent to ${res.to || testEmailTo} via ${res.provider === 'gmail' ? 'Free Gmail SMTP' : res.from || 'Resend'} (ID: ${res.id || 'queued'}).${res.sandboxMode ? ' Note: Resend sandbox only delivers to your own email — add GMAIL_USER + GMAIL_APP_PASSWORD in Secrets to email everyone free with no domain needed.' : ''}`,
        });
      } else {
        setTestEmailResult({
          ok: false,
          text: res.error || 'Email delivery test failed.',
        });
      }
    } catch (err) {
      setTestEmailResult({
        ok: false,
        text: err instanceof Error ? err.message : 'Could not reach /api/admin/email/test.',
      });
    } finally {
      setTestEmailBusy(false);
    }
  };

  return (
    <AppShell pageTitle="Moderator Console" savedCount={savedIds.length}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#173D32] dark:text-[#D8C39E]">
              <ShieldCheck className="w-4 h-4" />
              <span>Admin &amp; Moderation Dashboard</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#242A26] dark:text-[#F4EFE7] mt-1">
              Beyond the Classroom Moderation
            </h1>
          </div>

          {hasConsoleAccess && (
            <div className="flex flex-wrap items-center gap-2">
              {firebaseUser && (
                <button
                  type="button"
                  onClick={() => void signOutFirebase()}
                  className="min-h-[42px] px-4 rounded-xl border border-[#DFD7C8] dark:border-[#214036] text-xs font-semibold inline-flex items-center gap-2"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Disconnect Google</span>
                </button>
              )}
              {adminToken && (
                <button
                  type="button"
                  onClick={() => setAdminToken(null)}
                  className="min-h-[42px] px-4 rounded-xl border border-[#DFD7C8] dark:border-[#214036] text-xs font-semibold inline-flex items-center gap-2"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out Passcode</span>
                </button>
              )}
            </div>
          )}
        </div>

        {!hasConsoleAccess ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl">
            <section className="rounded-3xl border border-[#256D4E]/30 bg-[#FFFBF5] dark:bg-[#11251E] p-6 sm:p-8 space-y-4 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-xl bg-[#DCE6DA] dark:bg-[#173128] text-[#173D32] dark:text-[#7FD1A7] flex items-center justify-center">
                  <Cloud className="w-5 h-5" />
                </div>
                <h2 className="font-display text-lg font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                  Admin Google Sign-In (Cloud Database)
                </h2>
                <p className="text-xs sm:text-sm text-[#747C75] dark:text-[#A6B5AC]">
                  Sign in with your verified admin Google account ({AUTHORIZED_ADMIN_EMAIL}) to open Cloud Firestore analytics and waitlist subscribers anywhere, including Vercel.
                </p>

                {firebaseUser && !cloudAdminAuthorized && (
                  <div className="rounded-xl border border-[#B44842]/30 bg-[#B44842]/10 p-3 text-xs text-[#B44842] dark:text-[#E57D76] space-y-2">
                    <p>
                      Signed in as <strong>{firebaseUser.email}</strong>, which is not authorized for Cloud Admin access. Switch to {AUTHORIZED_ADMIN_EMAIL}.
                    </p>
                    <button
                      type="button"
                      onClick={() => void signOutFirebase()}
                      className="underline font-semibold"
                    >
                      Sign out and switch account
                    </button>
                  </div>
                )}

                {cloudError && (
                  <p className="text-xs font-medium text-[#B44842] dark:text-[#E57D76]">
                    {cloudError}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => void handleAdminGoogleSignIn()}
                className="w-full min-h-[44px] rounded-xl bg-[#173D32] dark:bg-[#D8C39E] text-[#F7EFE6] dark:text-[#102C25] text-sm font-semibold inline-flex items-center justify-center gap-2"
              >
                <Cloud className="w-4 h-4" />
                <span>Sign In with Admin Google Account</span>
              </button>
            </section>

            <section className="rounded-3xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-6 sm:p-8 space-y-4">
              <div className="w-10 h-10 rounded-xl bg-[#DCE6DA] dark:bg-[#173128] text-[#173D32] dark:text-[#D8C39E] flex items-center justify-center">
                <Lock className="w-5 h-5" />
              </div>
              <h2 className="font-display text-lg font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                {authStatus?.needsClaim
                  ? 'Set Initial Moderator Passcode'
                  : 'Moderator Passcode (Backend)'}
              </h2>
              <p className="text-xs sm:text-sm text-[#747C75] dark:text-[#A6B5AC]">
                {authStatus && !authStatus.backendAvailable
                  ? 'Backend moderation server is offline on this static host. Use Admin Google Sign-In on the left to manage Cloud Analytics and Waitlist.'
                  : authStatus?.needsClaim
                    ? 'No admin passcode is configured yet. Create an 8+ character passcode to also manage submissions, categories, contributors, and reports.'
                    : 'Enter your moderator passcode to open the full backend moderation queue alongside analytics.'}
              </p>
              <form onSubmit={handleAuth} className="space-y-3">
                <label htmlFor="admin-passcode" className="sr-only">
                  Moderator passcode
                </label>
                <input
                  id="admin-passcode"
                  type="password"
                  required
                  minLength={8}
                  disabled={authStatus !== null && !authStatus.backendAvailable}
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Enter moderator passcode"
                  className="w-full min-h-[44px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3.5 text-sm disabled:opacity-50"
                />
                {authError && (
                  <p className="text-xs font-medium text-[#B44842] dark:text-[#E57D76]">
                    {authError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={authBusy || (authStatus !== null && !authStatus.backendAvailable)}
                  className="w-full min-h-[44px] rounded-xl border border-[#173D32] dark:border-[#D8C39E] text-[#173D32] dark:text-[#D8C39E] hover:bg-[#173D32] hover:text-[#F7EFE6] text-sm font-semibold transition-colors disabled:opacity-50"
                >
                  {authBusy
                    ? 'Signing in...'
                    : authStatus?.needsClaim
                      ? 'Claim & Open Console'
                      : 'Sign In with Passcode'}
                </button>
              </form>
            </section>
          </div>
        ) : overview || cloudAdminAuthorized ? (
          <div className="space-y-6">
            {/* Summary Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
              {[
                { label: 'Pending Queue', val: overview?.counts.pendingSubmissions ?? 0 },
                { label: 'Updates Req.', val: overview?.counts.updatesRequestedSubmissions ?? 0 },
                {
                  label: 'Published',
                  val:
                    overview?.counts.published ??
                    INITIAL_SAMPLE_OPPORTUNITIES.filter((o) => o.status === 'published').length,
                },
                { label: 'Expired', val: overview?.counts.expired ?? 0 },
                { label: 'Open Reports', val: overview?.counts.openReports ?? 0 },
                { label: 'Contributors', val: overview?.counts.contributors ?? 0 },
                {
                  label: 'Waitlist',
                  val: overview?.counts.waitlistCount ?? cloudData?.waitlist.length ?? 0,
                },
                {
                  label: 'Cloud Profiles',
                  val: cloudData?.profiles.length ?? overview?.counts.newsletterCount ?? 0,
                },
              ].map((m) => (
                <div
                  key={m.label}
                  className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-4"
                >
                  <p className="text-xs text-[#747C75] dark:text-[#A6B5AC]">{m.label}</p>
                  <p className="mt-1 font-display text-2xl font-bold font-mono tabular-nums text-[#173D32] dark:text-[#D8C39E]">
                    {m.val}
                  </p>
                </div>
              ))}
            </div>

            {actionMessage && (
              <div className="rounded-xl border border-[#256D4E]/30 bg-[#DCE6DA]/60 dark:bg-[#173128] px-4 py-3 text-xs font-semibold text-[#173D32] dark:text-[#D8C39E]">
                {actionMessage}
              </div>
            )}

            {/* Tabs */}
            <div className="flex flex-wrap gap-2">
              {(overview
                ? [
                    { id: 'analytics', label: 'Analytics' },
                    { id: 'channels', label: 'Channels, Email & Setup' },
                    { id: 'discovery', label: 'Discovery & Sources' },
                    { id: 'seasonal', label: 'Seasonal & Content' },
                    { id: 'queue', label: `Review Queue (${overview.counts.pendingSubmissions})` },
                    { id: 'ingestion', label: 'Ingestion Inbox' },
                    { id: 'listings', label: `Listings (${overview.opportunities.length})` },
                    {
                      id: 'subscribers',
                      label: `Subscribers (${Math.max(overview.counts.waitlistCount ?? 0, cloudData?.waitlist.length || 0)})`,
                    },
                    { id: 'categories', label: `Categories (${overview.categories.length})` },
                    { id: 'contributors', label: `Contributors (${overview.contributors.length})` },
                    { id: 'announcements', label: 'Announcements' },
                    { id: 'reports', label: `Reports (${overview.counts.openReports})` },
                    { id: 'audit', label: `Audit Log (${overview.audit_logs.length})` },
                  ]
                : [
                    { id: 'analytics', label: 'Cloud Analytics' },
                    { id: 'channels', label: 'Channels & Setup' },
                    { id: 'seasonal', label: 'Seasonal & Content' },
                    {
                      id: 'subscribers',
                      label: `Cloud Waitlist (${cloudData?.waitlist.length ?? 0})`,
                    },
                  ]
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id as AdminTab)}
                  className={`min-h-[40px] px-4 rounded-xl border text-xs font-semibold transition-colors ${
                    tab === t.id
                      ? 'border-[#173D32] bg-[#173D32] text-[#F7EFE6] dark:border-[#D8C39E] dark:bg-[#D8C39E] dark:text-[#102C25]'
                      : 'border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] text-[#747C75] dark:text-[#A6B5AC]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Tab 0: Backend & Cloud Firestore Analytics */}
            {tab === 'analytics' && (
              <div className="space-y-6">
                {/* Header Controls + Cloud Firestore Admin Sync */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                  <div className="lg:col-span-5 rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 flex flex-col justify-between gap-4">
                    <div className="space-y-1">
                      <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#173D32] dark:text-[#D8C39E]">
                        <BarChart3 className="w-4 h-4" />
                        <span>{adminToken ? 'Backend & Cloud Analytics' : 'Cloud Firestore Analytics'}</span>
                      </div>
                      <h2 className="font-display text-lg font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                        Live Growth, Interest &amp; Listing Health
                      </h2>
                      <p className="text-xs text-[#747C75] dark:text-[#A6B5AC]">
                        {adminToken
                          ? 'Aggregated from the BTC backend store and Cloud Firestore'
                          : 'Live metrics computed directly from Cloud Firestore'}
                        {effectiveAnalytics ? ` · Updated ${formatWatDateTime(effectiveAnalytics.generatedAt)}` : ''}.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {adminToken ? (
                        <button
                          type="button"
                          onClick={() => void loadAnalytics()}
                          disabled={analyticsLoading}
                          className="min-h-[38px] px-4 rounded-xl bg-[#173D32] dark:bg-[#D8C39E] text-[#F7EFE6] dark:text-[#102C25] text-xs font-semibold inline-flex items-center gap-2"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${analyticsLoading ? 'animate-spin' : ''}`} />
                          <span>{analyticsLoading ? 'Refreshing...' : 'Refresh Backend Metrics'}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void loadCloudAnalytics()}
                          disabled={cloudLoading}
                          className="min-h-[38px] px-4 rounded-xl bg-[#173D32] dark:bg-[#D8C39E] text-[#F7EFE6] dark:text-[#102C25] text-xs font-semibold inline-flex items-center gap-2"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${cloudLoading ? 'animate-spin' : ''}`} />
                          <span>{cloudLoading ? 'Refreshing...' : 'Refresh Cloud Metrics'}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="lg:col-span-7 rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 flex flex-col justify-between gap-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#173D32] dark:text-[#D8C39E]">
                          <Cloud className="w-4 h-4" />
                          <span>Cloud Firestore Live Database</span>
                        </div>
                        <h3 className="font-display text-base font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                          {firebaseUser
                            ? `Connected as ${firebaseUser.email || 'Admin User'}`
                            : 'Connect Admin Google Account for Cloud Snapshot'}
                        </h3>
                        <p className="text-xs text-[#747C75] dark:text-[#A6B5AC]">
                          {firebaseUser
                            ? cloudSummary
                              ? `${cloudSummary.waitlistTotal} cloud waitlist records · ${cloudSummary.profilesTotal} cloud student profiles synced from Firestore.`
                              : 'Authenticated with Firebase. Querying Cloud Firestore collections...'
                            : 'Waitlist signups and student profiles also mirror to Cloud Firestore. Sign in with the authorized admin Google account to view cloud records.'}
                        </p>
                      </div>

                      {firebaseUser && (
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#DCE6DA] dark:bg-[#173128] px-2.5 py-1 text-[11px] font-semibold text-[#173D32] dark:text-[#7FD1A7]">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Google Verified</span>
                        </span>
                      )}
                    </div>

                    {cloudError && (
                      <div className="rounded-xl border border-[#B44842]/30 bg-[#B44842]/10 px-3.5 py-2.5 text-xs text-[#B44842] dark:text-[#E57D76]">
                        {cloudError}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2">
                      {!firebaseUser ? (
                        <button
                          type="button"
                          onClick={async () => {
                            setCloudError(null);
                            try {
                              await signInWithGooglePopup();
                            } catch (err) {
                              setCloudError(
                                err instanceof Error ? err.message : 'Google sign-in was cancelled.'
                              );
                            }
                          }}
                          className="min-h-[38px] px-4 rounded-xl border border-[#173D32] dark:border-[#D8C39E] bg-[#DCE6DA]/50 dark:bg-[#173128] text-[#173D32] dark:text-[#D8C39E] text-xs font-semibold inline-flex items-center gap-2"
                        >
                          <Cloud className="w-3.5 h-3.5" />
                          <span>Connect Admin Google Account</span>
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => void loadCloudAnalytics()}
                            disabled={cloudLoading}
                            className="min-h-[38px] px-3.5 rounded-xl border border-[#DFD7C8] dark:border-[#214036] text-xs font-semibold inline-flex items-center gap-1.5"
                          >
                            <RefreshCw className={`w-3.5 h-3.5 ${cloudLoading ? 'animate-spin' : ''}`} />
                            <span>{cloudLoading ? 'Syncing Cloud...' : 'Refresh Cloud Firestore'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await signOutFirebase();
                            }}
                            className="min-h-[38px] px-3.5 rounded-xl border border-[#DFD7C8] dark:border-[#214036] text-xs font-semibold text-[#747C75] hover:text-[#B44842]"
                          >
                            Disconnect Google
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {effectiveAnalytics ? (
                  <>
                    {/* Core KPI Strip */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 space-y-1.5">
                        <p className="text-xs font-semibold text-[#747C75] dark:text-[#A6B5AC]">
                          Waitlist Signups
                        </p>
                        <p className="font-display text-3xl font-bold font-mono text-[#173D32] dark:text-[#D8C39E]">
                          {effectiveAnalytics.summary.waitlistTotal}
                        </p>
                        <p className="text-xs text-[#747C75] dark:text-[#A6B5AC]">
                          {effectiveAnalytics.summary.activeWaitlist} active · {effectiveAnalytics.summary.convertedWaitlist} converted
                          {cloudSummary && analytics ? ` · ${cloudSummary.waitlistTotal} in Cloud` : ''}
                        </p>
                      </div>

                      <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 space-y-1.5">
                        <p className="text-xs font-semibold text-[#747C75] dark:text-[#A6B5AC]">
                          Marketing Consent Rate
                        </p>
                        <p className="font-display text-3xl font-bold font-mono text-[#173D32] dark:text-[#D8C39E]">
                          {effectiveAnalytics.summary.marketingOptInRate}%
                        </p>
                        <p className="text-xs text-[#747C75] dark:text-[#A6B5AC]">
                          {effectiveAnalytics.summary.marketingOptInCount} opted in · {effectiveAnalytics.summary.newsletterTotal} newsletter digests
                        </p>
                      </div>

                      <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 space-y-1.5">
                        <p className="text-xs font-semibold text-[#747C75] dark:text-[#A6B5AC]">
                          Student Accounts &amp; Onboarding
                        </p>
                        <p className="font-display text-3xl font-bold font-mono text-[#173D32] dark:text-[#D8C39E]">
                          {effectiveAnalytics.summary.studentAccountsTotal}
                        </p>
                        <p className="text-xs text-[#747C75] dark:text-[#A6B5AC]">
                          {effectiveAnalytics.summary.onboardingCompletedCount} onboarded ·{' '}
                          {effectiveAnalytics.summary.approvedContributors}/{effectiveAnalytics.summary.contributorsTotal} contributors approved
                        </p>
                      </div>

                      <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 space-y-1.5">
                        <p className="text-xs font-semibold text-[#747C75] dark:text-[#A6B5AC]">
                          Published Listings
                        </p>
                        <p className="font-display text-3xl font-bold font-mono text-[#173D32] dark:text-[#D8C39E]">
                          {effectiveAnalytics.summary.publishedOpportunities}
                        </p>
                        <p className="text-xs text-[#747C75] dark:text-[#A6B5AC]">
                          {effectiveAnalytics.summary.verifiedOpportunities} verified · {effectiveAnalytics.summary.sampleOpportunities} sample · {effectiveAnalytics.summary.expiredOpportunities} expired
                        </p>
                      </div>
                    </div>

                    {/* 14-Day Trend + Sources & Status */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                      <div className="lg:col-span-7 rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 space-y-4">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <TrendingUp className="w-4 h-4 text-[#173D32] dark:text-[#D8C39E]" />
                            <h3 className="font-display text-base font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                              14-Day Waitlist Signups (WAT)
                            </h3>
                          </div>
                          <span className="text-[11px] font-mono text-[#747C75] dark:text-[#A6B5AC]">
                            Total in window:{' '}
                            {effectiveAnalytics.waitlistTrendLast14Days.reduce((sum, pt) => sum + pt.count, 0)}
                          </span>
                        </div>

                        {(() => {
                          const maxDaily = Math.max(
                            1,
                            ...effectiveAnalytics.waitlistTrendLast14Days.map((d) => d.count)
                          );
                          return (
                            <div className="space-y-2">
                              <div className="h-36 flex items-end gap-1.5 pt-4">
                                {effectiveAnalytics.waitlistTrendLast14Days.map((pt) => {
                                  const heightPct = Math.round((pt.count / maxDaily) * 100);
                                  return (
                                    <div
                                      key={pt.date}
                                      className="flex-1 h-full flex flex-col justify-end items-center gap-1 group"
                                      title={`${pt.date}: ${pt.count} signup${pt.count === 1 ? '' : 's'}`}
                                    >
                                      <span className="text-[10px] font-mono text-[#747C75] dark:text-[#A6B5AC] opacity-80">
                                        {pt.count > 0 ? pt.count : ''}
                                      </span>
                                      <div
                                        className={`w-full rounded-t-md transition-all ${
                                          pt.count > 0
                                            ? 'bg-[#173D32] dark:bg-[#D8C39E]'
                                            : 'bg-[#DFD7C8]/60 dark:bg-[#214036]'
                                        }`}
                                        style={{ height: `${Math.max(6, heightPct)}%` }}
                                      />
                                    </div>
                                  );
                                })}
                              </div>
                              <div className="flex items-center justify-between text-[10px] font-mono text-[#747C75] dark:text-[#A6B5AC] border-t border-[#DFD7C8]/70 dark:border-[#214036] pt-2">
                                <span>{effectiveAnalytics.waitlistTrendLast14Days[0]?.date}</span>
                                <span>{effectiveAnalytics.waitlistTrendLast14Days[6]?.date}</span>
                                <span>{effectiveAnalytics.waitlistTrendLast14Days[13]?.date}</span>
                              </div>
                            </div>
                          );
                        })()}
                      </div>

                      <div className="lg:col-span-5 rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 space-y-4">
                        <h3 className="font-display text-base font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                          Waitlist Status &amp; Signup Sources
                        </h3>
                        <div className="grid grid-cols-2 gap-2.5 text-xs">
                          {[
                            { label: 'Active', val: effectiveAnalytics.summary.activeWaitlist },
                            { label: 'Invited', val: effectiveAnalytics.summary.invitedWaitlist },
                            { label: 'Converted', val: effectiveAnalytics.summary.convertedWaitlist },
                            { label: 'Unsubscribed', val: effectiveAnalytics.summary.unsubscribedWaitlist },
                          ].map((s) => (
                            <div
                              key={s.label}
                              className="rounded-xl border border-[#DFD7C8]/80 dark:border-[#214036] bg-[#F7EFE6]/45 dark:bg-[#0B1A15] px-3 py-2 flex items-center justify-between"
                            >
                              <span className="text-[#747C75] dark:text-[#A6B5AC]">{s.label}</span>
                              <span className="font-mono font-semibold text-[#173D32] dark:text-[#D8C39E]">
                                {s.val}
                              </span>
                            </div>
                          ))}
                        </div>

                        <div className="space-y-2 pt-1">
                          <p className="text-xs font-semibold text-[#747C75] dark:text-[#A6B5AC]">
                            By Acquisition Source
                          </p>
                          {effectiveAnalytics.waitlistBySource.length === 0 ? (
                            <p className="text-xs text-[#747C75]">No waitlist signups recorded yet.</p>
                          ) : (
                            effectiveAnalytics.waitlistBySource.map((src) => {
                              const pct = Math.max(
                                4,
                                Math.round(
                                  (src.count / Math.max(1, effectiveAnalytics.summary.waitlistTotal)) *
                                    100
                                )
                              );
                              return (
                                <div key={src.label} className="space-y-1">
                                  <div className="flex justify-between text-xs">
                                    <span className="font-mono">{src.label}</span>
                                    <span className="font-mono font-semibold">{src.count}</span>
                                  </div>
                                  <div className="h-2 rounded-full bg-[#DFD7C8]/60 dark:bg-[#214036] overflow-hidden">
                                    <div
                                      className="h-full bg-[#173D32] dark:bg-[#D8C39E] rounded-full"
                                      style={{ width: `${pct}%` }}
                                    />
                                  </div>
                                </div>
                              );
                            })
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Institutions, Student Interests, Locations */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                      <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 space-y-3">
                        <div className="flex items-center gap-2">
                          <GraduationCap className="w-4 h-4 text-[#173D32] dark:text-[#D8C39E]" />
                          <h3 className="font-display text-base font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                            Top Institutions
                          </h3>
                        </div>
                        {effectiveAnalytics.topInstitutions.length === 0 ? (
                          <p className="text-xs text-[#747C75]">
                            No institution data recorded from waitlist or accounts yet.
                          </p>
                        ) : (
                          <div className="space-y-2.5">
                            {effectiveAnalytics.topInstitutions.map((inst) => {
                              const maxInst = effectiveAnalytics.topInstitutions[0]?.total || 1;
                              const pct = Math.max(6, Math.round((inst.total / maxInst) * 100));
                              return (
                                <div key={inst.label} className="space-y-1">
                                  <div className="flex items-center justify-between gap-2 text-xs">
                                    <span className="truncate font-medium">{inst.label}</span>
                                    <span className="font-mono text-[#747C75] shrink-0">
                                      {inst.total} ({inst.waitlistCount}W / {inst.studentCount}A)
                                    </span>
                                  </div>
                                  <div className="h-1.5 rounded-full bg-[#DFD7C8]/60 dark:bg-[#214036] overflow-hidden">
                                    <div
                                      className="h-full bg-[#173D32] dark:bg-[#D8C39E] rounded-full"
                                      style={{ width: `${pct}%` }}
                                    />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 space-y-3">
                        <div className="flex items-center gap-2">
                          <Heart className="w-4 h-4 text-[#173D32] dark:text-[#D8C39E]" />
                          <h3 className="font-display text-base font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                            Top Student Interests
                          </h3>
                        </div>
                        {effectiveAnalytics.topInterests.length === 0 ? (
                          <p className="text-xs text-[#747C75]">
                            Interests populate as students complete onboarding or save accounts.
                          </p>
                        ) : (
                          <div className="space-y-2">
                            {effectiveAnalytics.topInterests.map((item) => {
                              const maxInt = effectiveAnalytics.topInterests[0]?.count || 1;
                              const pct = Math.max(6, Math.round((item.count / maxInt) * 100));
                              return (
                                <div key={item.label} className="space-y-1">
                                  <div className="flex items-center justify-between gap-2 text-xs">
                                    <span className="truncate font-medium">{item.label}</span>
                                    <span className="font-mono font-semibold">{item.count}</span>
                                  </div>
                                  <div className="h-1.5 rounded-full bg-[#DFD7C8]/60 dark:bg-[#214036] overflow-hidden">
                                    <div
                                      className="h-full bg-[#256D4E] dark:bg-[#7FD1A7] rounded-full"
                                      style={{ width: `${pct}%` }}
                                    />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 space-y-3">
                        <div className="flex items-center gap-2">
                          <MapPin className="w-4 h-4 text-[#173D32] dark:text-[#D8C39E]" />
                          <h3 className="font-display text-base font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                            Top Student Locations
                          </h3>
                        </div>
                        {effectiveAnalytics.topLocations.length === 0 ? (
                          <p className="text-xs text-[#747C75]">
                            No state or country locations recorded yet.
                          </p>
                        ) : (
                          <div className="space-y-2.5">
                            {effectiveAnalytics.topLocations.map((loc) => {
                              const maxLoc = effectiveAnalytics.topLocations[0]?.count || 1;
                              const pct = Math.max(6, Math.round((loc.count / maxLoc) * 100));
                              return (
                                <div key={loc.label} className="space-y-1">
                                  <div className="flex items-center justify-between gap-2 text-xs">
                                    <span className="truncate font-medium">{loc.label}</span>
                                    <span className="font-mono font-semibold">{loc.count}</span>
                                  </div>
                                  <div className="h-1.5 rounded-full bg-[#DFD7C8]/60 dark:bg-[#214036] overflow-hidden">
                                    <div
                                      className="h-full bg-[#173D32] dark:bg-[#D8C39E] rounded-full"
                                      style={{ width: `${pct}%` }}
                                    />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Opportunities Inventory & Submission Funnel */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                      <div className="lg:col-span-7 rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 space-y-3">
                        <h3 className="font-display text-base font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                          Opportunities by Category
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {effectiveAnalytics.opportunitiesByCategory.map((cat) => {
                            const maxCat = effectiveAnalytics.opportunitiesByCategory[0]?.count || 1;
                            const pct = Math.max(6, Math.round((cat.count / maxCat) * 100));
                            return (
                              <div key={cat.label} className="space-y-1">
                                <div className="flex justify-between text-xs">
                                  <span className="truncate">{cat.label}</span>
                                  <span className="font-mono font-semibold">{cat.count}</span>
                                </div>
                                <div className="h-1.5 rounded-full bg-[#DFD7C8]/60 dark:bg-[#214036] overflow-hidden">
                                  <div
                                    className="h-full bg-[#173D32] dark:bg-[#D8C39E] rounded-full"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className="lg:col-span-5 rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 space-y-4">
                        <div className="space-y-2">
                          <h3 className="font-display text-base font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                            Delivery Mode Mix
                          </h3>
                          <div className="grid grid-cols-3 gap-2">
                            {effectiveAnalytics.opportunitiesByMode.map((mode) => (
                              <div
                                key={mode.label}
                                className="rounded-xl border border-[#DFD7C8]/80 dark:border-[#214036] bg-[#F7EFE6]/45 dark:bg-[#0B1A15] p-3 text-center"
                              >
                                <p className="text-[11px] text-[#747C75] dark:text-[#A6B5AC]">
                                  {mode.label}
                                </p>
                                <p className="font-display text-xl font-bold font-mono text-[#173D32] dark:text-[#D8C39E] mt-0.5">
                                  {mode.count}
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-2">
                          <h3 className="font-display text-sm font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                            Contributor Submission Pipeline
                          </h3>
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                            {effectiveAnalytics.submissionFunnel.map((stage) => (
                              <div
                                key={stage.status}
                                className="rounded-xl border border-[#DFD7C8]/70 dark:border-[#214036] px-2.5 py-2 flex items-center justify-between"
                              >
                                <span className="capitalize text-[#747C75] dark:text-[#A6B5AC]">
                                  {stage.status.replace('_', ' ')}
                                </span>
                                <span className="font-mono font-semibold">{stage.count}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Cloud Firestore Live Snapshot Panel (when Google Admin authenticated) */}
                    {cloudSummary && (
                      <div className="rounded-2xl border border-[#256D4E]/30 bg-[#DCE6DA]/35 dark:bg-[#173128]/55 p-5 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Cloud className="w-4 h-4 text-[#173D32] dark:text-[#7FD1A7]" />
                            <h3 className="font-display text-base font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                              Cloud Firestore Live Breakdown
                            </h3>
                          </div>
                          <span className="text-xs font-mono text-[#173D32] dark:text-[#7FD1A7]">
                            {cloudSummary.waitlistTotal} Waitlist · {cloudSummary.marketingOptIn} Marketing Opt-In · {cloudSummary.profilesTotal} Student Profiles ({cloudSummary.onboardingCompleted} Onboarded)
                          </span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                          <div className="rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-4 space-y-2">
                            <p className="font-semibold text-[#173D32] dark:text-[#D8C39E]">
                              Cloud Institutions
                            </p>
                            {cloudSummary.topInstitutions.length === 0 ? (
                              <p className="text-[#747C75]">No cloud institution tags yet.</p>
                            ) : (
                              cloudSummary.topInstitutions.map((item) => (
                                <div key={item.label} className="flex justify-between gap-2">
                                  <span className="truncate">{item.label}</span>
                                  <span className="font-mono font-semibold">{item.count}</span>
                                </div>
                              ))
                            )}
                          </div>

                          <div className="rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-4 space-y-2">
                            <p className="font-semibold text-[#173D32] dark:text-[#D8C39E]">
                              Cloud Student Interests
                            </p>
                            {cloudSummary.topInterests.length === 0 ? (
                              <p className="text-[#747C75]">No cloud interest profiles yet.</p>
                            ) : (
                              cloudSummary.topInterests.map((item) => (
                                <div key={item.label} className="flex justify-between gap-2">
                                  <span className="truncate">{item.label}</span>
                                  <span className="font-mono font-semibold">{item.count}</span>
                                </div>
                              ))
                            )}
                          </div>

                          <div className="rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-4 space-y-2">
                            <p className="font-semibold text-[#173D32] dark:text-[#D8C39E]">
                              Cloud Locations
                            </p>
                            {cloudSummary.topLocations.length === 0 ? (
                              <p className="text-[#747C75]">No cloud location data yet.</p>
                            ) : (
                              cloudSummary.topLocations.map((item) => (
                                <div key={item.label} className="flex justify-between gap-2">
                                  <span className="truncate">{item.label}</span>
                                  <span className="font-mono font-semibold">{item.count}</span>
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="h-44 rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] animate-pulse" />
                )}
              </div>
            )}

            {/* Tab 1: Review Queue with filters, duplicate warnings, inline editing & request_updates */}
            {tab === 'queue' && overview && adminToken && (
              <div className="space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { id: 'all', label: 'All' },
                      { id: 'pending', label: 'Pending' },
                      { id: 'updates_requested', label: 'Updates Requested' },
                      { id: 'published', label: 'Published' },
                      { id: 'rejected', label: 'Rejected' },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setQueueFilter(f.id)}
                        className={`min-h-[36px] px-3 rounded-xl border text-xs font-semibold ${
                          queueFilter === f.id
                            ? 'border-[#173D32] bg-[#173D32] text-[#F7EFE6] dark:border-[#D8C39E] dark:bg-[#D8C39E] dark:text-[#102C25]'
                            : 'border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] text-[#747C75]'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  <div className="relative w-full md:w-72">
                    <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#747C75]" />
                    <input
                      type="search"
                      value={queueQuery}
                      onChange={(e) => setQueueQuery(e.target.value)}
                      placeholder="Filter queue by title, host..."
                      className="w-full min-h-[38px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] pl-9 pr-3 text-xs"
                    />
                  </div>
                </div>

                {filteredSubmissions.length === 0 ? (
                  <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-8 text-center text-sm text-[#747C75]">
                    No matching submissions in this view.
                  </div>
                ) : (
                  filteredSubmissions.map((sub) => {
                    const dupFlags = overview.duplicateFlags[sub.id] || [];
                    const isReviewable =
                      sub.status === 'pending' || sub.status === 'updates_requested';
                    const isEditing = editingSubId === sub.id;
                    return (
                      <div
                        key={sub.id}
                        className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-semibold uppercase tracking-wider text-[#173D32] dark:text-[#D8C39E]">
                            {sub.status.replace('_', ' ')} · {sub.proposed_fields.category}
                          </span>
                          <span className="font-mono text-[#747C75]">
                            {formatWatDate(sub.created_at)}
                          </span>
                        </div>

                        {dupFlags.length > 0 && (
                          <div className="rounded-xl border border-[#B44842]/30 bg-[#B44842]/10 px-3 py-2 text-xs text-[#B44842] dark:text-[#E57D76] flex items-start gap-2">
                            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                            <span>Possible duplicate match: {dupFlags.join('; ')}</span>
                          </div>
                        )}

                        <h3 className="font-display text-lg font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                          {sub.proposed_fields.title}
                        </h3>
                        <p className="text-xs text-[#747C75] dark:text-[#A6B5AC]">
                          By {sub.contributor_name || 'Contributor'} ({sub.submitter_contact_private}) ·{' '}
                          {sub.proposed_fields.organiser} · {sub.proposed_fields.institution}
                        </p>
                        <p className="text-sm text-[#242A26]/90 dark:text-[#F4EFE7]/90">
                          {sub.proposed_fields.summary}
                        </p>

                        {(sub.proposed_fields.supporting_evidence || sub.proposed_fields.contact_info) && (
                          <div className="text-xs text-[#747C75] dark:text-[#A6B5AC] space-y-0.5">
                            {sub.proposed_fields.supporting_evidence && (
                              <p>
                                <strong>Proof / Reference:</strong> {sub.proposed_fields.supporting_evidence}
                              </p>
                            )}
                            {sub.proposed_fields.contact_info && (
                              <p>
                                <strong>Inquiry Contact:</strong> {sub.proposed_fields.contact_info}
                              </p>
                            )}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-4 text-xs">
                          <a
                            href={sub.proposed_fields.source_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-[#173D32] dark:text-[#D8C39E] underline"
                          >
                            Source URL <ExternalLink className="w-3 h-3" />
                          </a>
                          <a
                            href={sub.proposed_fields.registration_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-[#173D32] dark:text-[#D8C39E] underline"
                          >
                            Application URL <ExternalLink className="w-3 h-3" />
                          </a>
                          {isReviewable && (
                            <button
                              type="button"
                              onClick={() => openModerationEditor(sub)}
                              className="inline-flex items-center gap-1 font-semibold text-[#173D32] dark:text-[#D8C39E] underline"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>{isEditing ? 'Hide Field Edits' : 'Edit Details Before Review'}</span>
                            </button>
                          )}
                        </div>

                        {isEditing && (
                          <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/45 dark:bg-[#0B1A15] p-4 space-y-3">
                            <p className="text-xs font-semibold text-[#173D32] dark:text-[#D8C39E]">
                              Edit moderated fields before approving or requesting updates:
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <input
                                type="text"
                                value={editedFields.title || ''}
                                onChange={(e) =>
                                  setEditedFields((prev) => ({ ...prev, title: e.target.value }))
                                }
                                placeholder="Title"
                                className="min-h-[38px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] px-3 text-xs"
                              />
                              <select
                                value={editedFields.category || sub.proposed_fields.category}
                                onChange={(e) =>
                                  setEditedFields((prev) => ({ ...prev, category: e.target.value }))
                                }
                                className="min-h-[38px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] px-3 text-xs"
                              >
                                {overview.categories.map((c) => (
                                  <option key={c.id} value={c.name}>
                                    {c.name}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="text"
                                value={editedFields.organiser || ''}
                                onChange={(e) =>
                                  setEditedFields((prev) => ({ ...prev, organiser: e.target.value }))
                                }
                                placeholder="Organiser"
                                className="min-h-[38px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] px-3 text-xs"
                              />
                              <input
                                type="text"
                                value={editedFields.location || ''}
                                onChange={(e) =>
                                  setEditedFields((prev) => ({ ...prev, location: e.target.value }))
                                }
                                placeholder="Location"
                                className="min-h-[38px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] px-3 text-xs"
                              />
                              <input
                                type="url"
                                value={editedFields.source_url || ''}
                                onChange={(e) =>
                                  setEditedFields((prev) => ({ ...prev, source_url: e.target.value }))
                                }
                                placeholder="Source URL"
                                className="min-h-[38px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] px-3 text-xs"
                              />
                              <input
                                type="url"
                                value={editedFields.registration_url || ''}
                                onChange={(e) =>
                                  setEditedFields((prev) => ({
                                    ...prev,
                                    registration_url: e.target.value,
                                  }))
                                }
                                placeholder="Registration URL"
                                className="min-h-[38px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] px-3 text-xs"
                              />
                            </div>
                            <input
                              type="text"
                              value={editedFields.eligibility || ''}
                              onChange={(e) =>
                                setEditedFields((prev) => ({ ...prev, eligibility: e.target.value }))
                              }
                              placeholder="Eligibility"
                              className="w-full min-h-[38px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] px-3 text-xs"
                            />
                            <textarea
                              rows={2}
                              value={editedFields.summary || ''}
                              onChange={(e) =>
                                setEditedFields((prev) => ({ ...prev, summary: e.target.value }))
                              }
                              placeholder="Summary"
                              className="w-full rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-2.5 text-xs"
                            />
                          </div>
                        )}

                        {isReviewable && (
                          <div className="pt-3 border-t border-[#DFD7C8] dark:border-[#214036] flex flex-col lg:flex-row gap-2.5">
                            <input
                              type="text"
                              value={rejectNotes[sub.id] || ''}
                              onChange={(e) =>
                                setRejectNotes((prev) => ({ ...prev, [sub.id]: e.target.value }))
                              }
                              placeholder="Moderation note (required for Request Updates or Reject)..."
                              className="flex-1 min-h-[42px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                            />
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => void handleReviewSubmission(sub.id, 'approve')}
                                className="min-h-[42px] px-4 rounded-xl bg-[#256D4E] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                              >
                                <CheckCircle2 className="w-4 h-4" />
                                <span>Approve &amp; Publish</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void handleReviewSubmission(sub.id, 'request_updates')
                                }
                                className="min-h-[42px] px-4 rounded-xl border border-[#173D32] text-[#173D32] dark:border-[#D8C39E] dark:text-[#D8C39E] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                              >
                                <MessageSquareWarning className="w-4 h-4" />
                                <span>Request Updates</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleReviewSubmission(sub.id, 'reject')}
                                className="min-h-[42px] px-4 rounded-xl bg-[#B44842] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                              >
                                <XCircle className="w-4 h-4" />
                                <span>Reject</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* Tab 1B: WhatsApp & Community Ingestion Inbox */}
            {tab === 'ingestion' && overview && adminToken && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <section className="lg:col-span-5 rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 space-y-4">
                  <div className="flex items-start gap-2.5">
                    <Inbox className="w-5 h-5 text-[#173D32] dark:text-[#D8C39E] shrink-0 mt-0.5" />
                    <div>
                      <h2 className="font-display text-base font-semibold">
                        Forwarded Announcement Inbox
                      </h2>
                      <p className="text-xs text-[#747C75] dark:text-[#A6B5AC] mt-1">
                        Extracts structured opportunity details from consented WhatsApp or community forward messages and queues them for human verification—never auto-publishing.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIngestRaw(SAMPLE_WHATSAPP_FORWARD)}
                    className="min-h-[36px] px-3 rounded-xl border border-[#DFD7C8] dark:border-[#214036] text-xs font-semibold text-[#173D32] dark:text-[#D8C39E]"
                  >
                    Load Sample Forwarded Alert
                  </button>

                  <form onSubmit={handlePreviewIngestion} className="space-y-3">
                    <label htmlFor="ingest-raw-msg" className="sr-only">
                      Paste forwarded WhatsApp or Telegram announcement text
                    </label>
                    <textarea
                      id="ingest-raw-msg"
                      rows={7}
                      required
                      value={ingestRaw}
                      onChange={(e) => setIngestRaw(e.target.value)}
                      placeholder="Paste raw forwarded opportunity text here..."
                      className="w-full rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] p-3 text-xs"
                    />
                    <button
                      type="submit"
                      disabled={ingestBusy || ingestRaw.trim().length < 20}
                      className="w-full min-h-[42px] rounded-xl bg-[#173D32] dark:bg-[#D8C39E] text-[#F7EFE6] dark:text-[#102C25] text-xs font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      {ingestBusy ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Sparkles className="w-4 h-4" />
                      )}
                      <span>Run Extraction Preview</span>
                    </button>
                  </form>
                </section>

                <section className="lg:col-span-7 rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 space-y-4">
                  {!ingestResult ? (
                    <div className="py-12 text-center space-y-2 text-xs text-[#747C75] dark:text-[#A6B5AC]">
                      <Sparkles className="w-8 h-8 mx-auto opacity-60 text-[#173D32] dark:text-[#D8C39E]" />
                      <p className="font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                        No extraction preview run yet
                      </p>
                      <p>
                        Paste a forwarded notice on the left to inspect extracted fields, flagged missing links/deadlines, and send to Review Queue.
                      </p>
                    </div>
                  ) : (
                    <form onSubmit={handleQueueIngestedDraft} className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-display text-base font-semibold">
                          Extracted Draft (Human Review Required)
                        </h3>
                        <span className="text-[11px] font-mono px-2.5 py-1 rounded-lg bg-[#DCE6DA] dark:bg-[#173128] text-[#173D32] dark:text-[#D8C39E]">
                          {ingestResult.extractorMode === 'gemini-structured'
                            ? 'Gemini Structured Extractor'
                            : 'Deterministic Heuristic Extractor'}
                        </span>
                      </div>

                      {ingestResult.preview.missingOrAmbiguousFields.length > 0 && (
                        <div className="rounded-xl border border-[#B44842]/30 bg-[#B44842]/10 p-3 space-y-1 text-xs text-[#B44842] dark:text-[#E57D76]">
                          <p className="font-semibold flex items-center gap-1.5">
                            <AlertTriangle className="w-4 h-4" />
                            <span>Missing or ambiguous details flagged:</span>
                          </p>
                          <ul className="list-disc list-inside space-y-0.5">
                            {ingestResult.preview.missingOrAmbiguousFields.map((flag) => (
                              <li key={flag}>{flag}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          required
                          value={ingestDraft.title}
                          onChange={(e) => setIngestDraft((d) => ({ ...d, title: e.target.value }))}
                          placeholder="Title"
                          className="min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                        />
                        <select
                          value={ingestDraft.category}
                          onChange={(e) => setIngestDraft((d) => ({ ...d, category: e.target.value }))}
                          className="min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                        >
                          {overview.categories.map((c) => (
                            <option key={c.id} value={c.name}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          required
                          value={ingestDraft.organiser}
                          onChange={(e) =>
                            setIngestDraft((d) => ({ ...d, organiser: e.target.value }))
                          }
                          placeholder="Organiser"
                          className="min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                        />
                        <input
                          type="text"
                          required
                          value={ingestDraft.location}
                          onChange={(e) =>
                            setIngestDraft((d) => ({ ...d, location: e.target.value }))
                          }
                          placeholder="Location"
                          className="min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                        />
                        <input
                          type="url"
                          required
                          value={ingestDraft.source_url}
                          onChange={(e) =>
                            setIngestDraft((d) => ({ ...d, source_url: e.target.value }))
                          }
                          placeholder="Verified Source URL (https://...)"
                          className="min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                        />
                        <input
                          type="url"
                          required
                          value={ingestDraft.registration_url}
                          onChange={(e) =>
                            setIngestDraft((d) => ({ ...d, registration_url: e.target.value }))
                          }
                          placeholder="Registration URL (https://...)"
                          className="min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                        />
                      </div>

                      <input
                        type="text"
                        required
                        value={ingestDraft.eligibility}
                        onChange={(e) =>
                          setIngestDraft((d) => ({ ...d, eligibility: e.target.value }))
                        }
                        placeholder="Eligibility"
                        className="w-full min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                      />
                      <textarea
                        rows={2}
                        required
                        value={ingestDraft.summary}
                        onChange={(e) =>
                          setIngestDraft((d) => ({ ...d, summary: e.target.value }))
                        }
                        placeholder="Summary"
                        className="w-full rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] p-2.5 text-xs"
                      />
                      <textarea
                        rows={3}
                        required
                        value={ingestDraft.description}
                        onChange={(e) =>
                          setIngestDraft((d) => ({ ...d, description: e.target.value }))
                        }
                        placeholder="Full description"
                        className="w-full rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] p-2.5 text-xs"
                      />

                      <button
                        type="submit"
                        className="w-full min-h-[42px] rounded-xl bg-[#256D4E] text-white text-xs font-semibold"
                      >
                        Send Draft to Pending Review Queue
                      </button>
                    </form>
                  )}
                </section>
              </div>
            )}

            {/* Tab 2: Listings Catalog + Filters + Quick Direct Create */}
            {tab === 'listings' && overview && adminToken && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-7 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="flex flex-wrap gap-1.5">
                      {['all', 'published', 'expired', 'cancelled', 'archived'].map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setListingFilter(st)}
                          className={`min-h-[34px] px-3 rounded-xl border text-xs font-semibold capitalize ${
                            listingFilter === st
                              ? 'border-[#173D32] bg-[#173D32] text-[#F7EFE6] dark:border-[#D8C39E] dark:bg-[#D8C39E] dark:text-[#102C25]'
                              : 'border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] text-[#747C75]'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                    <div className="relative sm:w-56">
                      <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#747C75]" />
                      <input
                        type="search"
                        value={listingQuery}
                        onChange={(e) => setListingQuery(e.target.value)}
                        placeholder="Search listings..."
                        className="w-full min-h-[36px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] pl-8 pr-3 text-xs"
                      />
                    </div>
                  </div>

                  {filteredOpportunities.map((opp) => (
                    <div
                      key={opp.id}
                      className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#173D32] dark:text-[#D8C39E]">
                          {opp.status} · {opp.category}
                          {opp.featured ? ' · Featured' : ''}
                          {opp.is_sample ? ' · Sample' : ''}
                        </p>
                        <p className="font-display text-sm font-semibold text-[#242A26] dark:text-[#F4EFE7] truncate">
                          {opp.title}
                        </p>
                        <p className="text-xs text-[#747C75] truncate">
                          {opp.organiser} · {opp.institution}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={async () => {
                            const updated = await adminPatchOpportunity(adminToken, opp.id, {
                              featured: !opp.featured,
                            });
                            if (cloudAdminAuthorized) {
                              await syncOpportunityToFirestore(updated).catch(() => {});
                            }
                            await loadOverview();
                          }}
                          className="min-h-[36px] px-3 rounded-lg border border-[#DFD7C8] dark:border-[#214036] text-xs font-semibold"
                        >
                          {opp.featured ? 'Unfeature' : 'Feature'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleSantasPick(opp)}
                          className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold border ${
                            opp.is_santas_pick
                              ? 'bg-[#0E2F23] text-[#FBF6EE] border-[#C9A24D]'
                              : 'border-[#DFD7C8] dark:border-[#214036]'
                          }`}
                        >
                          {opp.is_santas_pick ? "Santa's Pick ★" : "Santa's Pick"}
                        </button>
                        {!opp.verified_at && (
                          <button
                            type="button"
                            onClick={async () => {
                              await adminPatchOpportunity(adminToken, opp.id, {
                                mark_verified: true,
                                status: 'published',
                              });
                              await loadOverview();
                            }}
                            className="min-h-[36px] px-3 rounded-lg bg-[#256D4E] text-white text-xs font-semibold"
                          >
                            Verify Source
                          </button>
                        )}
                        {opp.status !== 'published' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await adminPatchOpportunity(adminToken, opp.id, {
                                status: 'published',
                              });
                              await loadOverview();
                            }}
                            className="min-h-[36px] px-3 rounded-lg border border-[#256D4E]/40 text-[#256D4E] dark:text-[#7FD1A7] text-xs font-semibold"
                          >
                            Restore
                          </button>
                        )}
                        {opp.status !== 'expired' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await adminPatchOpportunity(adminToken, opp.id, {
                                status: 'expired',
                              });
                              await loadOverview();
                            }}
                            className="min-h-[36px] px-3 rounded-lg border border-[#B44842]/40 text-[#B44842] text-xs font-semibold"
                          >
                            Mark Expired
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                <form
                  onSubmit={handleCreateVerified}
                  className="lg:col-span-5 rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 space-y-3"
                >
                  <h2 className="font-display text-base font-semibold">
                    Publish Verified Listing
                  </h2>
                  <input
                    type="text"
                    required
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Title"
                    className="w-full min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                  />
                  <select
                    value={newCat}
                    onChange={(e) => setNewCat(e.target.value)}
                    className="w-full min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                  >
                    {overview.categories.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    required
                    value={newOrg}
                    onChange={(e) => setNewOrg(e.target.value)}
                    placeholder="Organiser"
                    className="w-full min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                  />
                  <input
                    type="text"
                    required
                    value={newInst}
                    onChange={(e) => setNewInst(e.target.value)}
                    placeholder="Institution"
                    className="w-full min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      value={newLoc}
                      onChange={(e) => setNewLoc(e.target.value)}
                      placeholder="Location"
                      className="w-full min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                    />
                    <select
                      value={newMode}
                      onChange={(e) => setNewMode(e.target.value as ParticipationMode)}
                      className="w-full min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                    >
                      {PARTICIPATION_MODES.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                  <input
                    type="text"
                    required
                    value={newElig}
                    onChange={(e) => setNewElig(e.target.value)}
                    placeholder="Eligibility"
                    className="w-full min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                  />
                  <input
                    type="url"
                    required
                    value={newUrl}
                    onChange={(e) => setNewUrl(e.target.value)}
                    placeholder="Official URL (https://...)"
                    className="w-full min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                  />
                  <textarea
                    rows={2}
                    required
                    value={newSummary}
                    onChange={(e) => setNewSummary(e.target.value)}
                    placeholder="Short summary (15+ chars)"
                    className="w-full rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] p-2.5 text-xs"
                  />
                  <textarea
                    rows={3}
                    required
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                    placeholder="Full description (30+ chars)"
                    className="w-full rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] p-2.5 text-xs"
                  />
                  <button
                    type="submit"
                    className="w-full min-h-[42px] rounded-xl bg-[#173D32] dark:bg-[#D8C39E] text-[#F7EFE6] dark:text-[#102C25] text-xs font-semibold"
                  >
                    Create &amp; Publish Verified
                  </button>
                </form>
              </div>
            )}

            {/* Tab 3: Expandable Categories Manager */}
            {tab === 'categories' && overview && adminToken && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-7 space-y-2.5">
                  {overview.categories.map((cat) => (
                    <div
                      key={cat.id}
                      className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-4 flex items-center justify-between gap-4"
                    >
                      <div>
                        <p className="font-display text-sm font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                          {cat.name}
                        </p>
                        <p className="text-xs text-[#747C75] dark:text-[#A6B5AC]">
                          {cat.description}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await adminUpdateCategory(adminToken, cat.id, { active: !cat.active });
                          await loadOverview();
                        }}
                        className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold shrink-0 ${
                          cat.active
                            ? 'bg-[#256D4E] text-white'
                            : 'border border-[#DFD7C8] dark:border-[#214036] text-[#747C75]'
                        }`}
                      >
                        {cat.active ? 'Active' : 'Hidden'}
                      </button>
                    </div>
                  ))}
                </div>

                <form
                  onSubmit={handleCreateCategory}
                  className="lg:col-span-5 rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 space-y-3"
                >
                  <div className="flex items-center gap-2">
                    <FolderPlus className="w-4 h-4 text-[#173D32] dark:text-[#D8C39E]" />
                    <h2 className="font-display text-base font-semibold">
                      Add Expandable Category
                    </h2>
                  </div>
                  <input
                    type="text"
                    required
                    value={catName}
                    onChange={(e) => setCatName(e.target.value)}
                    placeholder="e.g. Research Assistants"
                    className="w-full min-h-[42px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-sm"
                  />
                  <textarea
                    rows={2}
                    value={catDesc}
                    onChange={(e) => setCatDesc(e.target.value)}
                    placeholder="Brief description shown during onboarding..."
                    className="w-full rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] p-3 text-xs"
                  />
                  <button
                    type="submit"
                    className="w-full min-h-[42px] rounded-xl bg-[#173D32] dark:bg-[#D8C39E] text-[#F7EFE6] dark:text-[#102C25] text-xs font-semibold"
                  >
                    Add Category
                  </button>
                </form>
              </div>
            )}

            {/* Tab 2B: Waitlist & Newsletter Subscribers */}
            {tab === 'subscribers' && (
              <div className="space-y-5">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-4">
                    <p className="text-xs text-[#747C75] dark:text-[#A6B5AC]">Total Waitlist</p>
                    <p className="mt-1 font-display text-2xl font-bold font-mono text-[#173D32] dark:text-[#D8C39E]">
                      {adminToken && subscribersData
                        ? Math.max(subscribersData.counts.waitlistTotal, cloudData?.waitlist.length ?? 0)
                        : (cloudData?.waitlist.length ?? 0)}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-4">
                    <p className="text-xs text-[#747C75] dark:text-[#A6B5AC]">Active Waitlist</p>
                    <p className="mt-1 font-display text-2xl font-bold font-mono text-[#173D32] dark:text-[#D8C39E]">
                      {adminToken && subscribersData
                        ? subscribersData.counts.activeWaitlist
                        : (cloudData?.waitlist.filter((w) => w.status === 'active').length ?? 0)}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-4">
                    <p className="text-xs text-[#747C75] dark:text-[#A6B5AC]">Marketing Opt-In</p>
                    <p className="mt-1 font-display text-2xl font-bold font-mono text-[#173D32] dark:text-[#D8C39E]">
                      {adminToken && subscribersData
                        ? subscribersData.counts.marketingOptInWaitlist
                        : (cloudData?.waitlist.filter((w) => w.marketing_consent).length ?? 0)}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-4">
                    <p className="text-xs text-[#747C75] dark:text-[#A6B5AC]">
                      Newsletter Opt-Ins
                    </p>
                    <p className="mt-1 font-display text-2xl font-bold font-mono text-[#173D32] dark:text-[#D8C39E]">
                      {Math.max(subscribersData?.counts.newsletterTotal ?? 0, mergedNewsletter.length)}
                    </p>
                  </div>
                </div>

                {!adminToken && (
                  <div className="rounded-2xl border border-[#256D4E]/30 bg-[#DCE6DA]/50 dark:bg-[#173128] p-4 text-xs text-[#173D32] dark:text-[#D8C39E]">
                    Cloud Admin is active — you can view, filter, update, and export Firestore waitlist &amp; newsletter records. Enter your Moderator Passcode as well whenever you want to dispatch live Resend email blasts.
                  </div>
                )}

                {adminToken && (
                  <div className="rounded-2xl border border-[#C9A24D]/50 dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-[#B45309] dark:text-[#FDE68A] inline-flex items-center gap-1.5">
                          <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Festive &amp; Site-Live Subscriber Email Blast</span>
                        </p>
                        <p className="text-xs text-[#52525B] dark:text-[#A6B5AC] mt-0.5">
                          Merges Backend &amp; Cloud Firestore waitlist + newsletter subscribers so no signup is missed after cold starts.
                        </p>
                      </div>
                      <label className="inline-flex items-center gap-2 text-xs font-medium text-[#173D32] dark:text-[#D8C39E]">
                        <input
                          type="checkbox"
                          checked={broadcastFestive}
                          onChange={(e) => setBroadcastFestive(e.target.checked)}
                          className="rounded border-[#DFD7C8]"
                        />
                        <span>Festive December Theme</span>
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        value={broadcastSubject}
                        onChange={(e) => setBroadcastSubject(e.target.value)}
                        placeholder="Email subject line"
                        className="min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFFFF] dark:bg-[#0B1A15] px-3 text-xs"
                      />
                      <select
                        value={broadcastAudience}
                        onChange={(e) =>
                          setBroadcastAudience(e.target.value as 'opted_in' | 'all_active')
                        }
                        className="min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFFFF] dark:bg-[#0B1A15] px-3 text-xs"
                      >
                        <option value="opted_in">Opted-in subscribers only (Recommended)</option>
                        <option value="all_active">All active non-unsubscribed waitlist</option>
                      </select>
                    </div>

                    <input
                      type="text"
                      value={broadcastHeadline}
                      onChange={(e) => setBroadcastHeadline(e.target.value)}
                      placeholder="Banner headline inside email"
                      className="w-full min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFFFF] dark:bg-[#0B1A15] px-3 text-xs"
                    />

                    <textarea
                      rows={3}
                      value={broadcastMessage}
                      onChange={(e) => setBroadcastMessage(e.target.value)}
                      placeholder="Write your announcement or festive message..."
                      className="w-full rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFFFF] dark:bg-[#0B1A15] p-3 text-xs"
                    />

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      {broadcastFeedback ? (
                        <p className="text-xs font-medium text-[#0F766E] dark:text-[#5EEAD4]">
                          {broadcastFeedback}
                        </p>
                      ) : (
                        <span className="text-[11px] text-[#747C75] dark:text-[#A6B5AC]">
                          Uses RESEND_API_KEY when configured; merges {cloudData?.waitlist.length ?? 0} Cloud Waitlist + {cloudData?.newsletter.length ?? 0} Cloud Newsletter emails automatically.
                        </span>
                      )}

                      <button
                        type="button"
                        disabled={broadcastBusy}
                        onClick={async () => {
                          if (!adminToken) return;
                          setBroadcastBusy(true);
                          setBroadcastFeedback(null);
                          try {
                            const extraRecipients = [
                              ...(cloudData?.waitlist || [])
                                .filter((w) => w.status !== 'unsubscribed')
                                .map((w) => ({
                                  email: w.email,
                                  name: w.full_name,
                                  marketing_consent: w.marketing_consent,
                                })),
                              ...(cloudData?.newsletter || [])
                                .filter((n) => n.consent)
                                .map((n) => ({
                                  email: n.email,
                                  name: n.first_name,
                                  marketing_consent: true,
                                })),
                            ].slice(0, 500);

                            const res = await adminSendWaitlistBroadcast(adminToken, {
                              subject: broadcastSubject,
                              headline: broadcastHeadline,
                              message: broadcastMessage,
                              audience: broadcastAudience,
                              festiveTheme: broadcastFestive,
                              extraRecipients,
                            });
                            const errHint =
                              res.errorsSample && res.errorsSample.length > 0
                                ? ` Details: ${res.errorsSample[0]}`
                                : '';
                            setBroadcastFeedback(
                              res.dryRun
                                ? `Dry-run complete for ${res.totalTargets} subscribers. Add RESEND_API_KEY in Secrets / Vercel Env Vars to send live emails.`
                                : `Delivered to ${res.sentCount} of ${res.totalTargets} subscribers (${res.failedCount} failed).${errHint}`
                            );
                          } catch (err) {
                            setBroadcastFeedback(
                              err instanceof Error ? err.message : 'Broadcast failed.'
                            );
                          } finally {
                            setBroadcastBusy(false);
                          }
                        }}
                        className="min-h-[40px] px-4 rounded-xl bg-[#0F766E] hover:bg-[#0D5F59] text-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-2 disabled:opacity-60"
                      >
                        {broadcastBusy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Megaphone className="w-3.5 h-3.5" />
                        )}
                        <span>{broadcastBusy ? 'Sending...' : 'Send Festive Email Blast'}</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Filters + CSV Exports */}
                <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-4 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#747C75]" />
                      <input
                        type="search"
                        value={subQuery}
                        onChange={(e) => setSubQuery(e.target.value)}
                        placeholder="Search name, email, school..."
                        className="w-full min-h-[38px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] pl-8 pr-3 text-xs"
                      />
                    </div>
                    <select
                      value={subStatus}
                      onChange={(e) => setSubStatus(e.target.value as 'all' | WaitlistStatus)}
                      className="min-h-[38px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                    >
                      <option value="all">All statuses</option>
                      <option value="active">Active</option>
                      <option value="invited">Invited</option>
                      <option value="converted">Converted</option>
                      <option value="unsubscribed">Unsubscribed</option>
                    </select>
                    <input
                      type="date"
                      value={subFromDate}
                      onChange={(e) => setSubFromDate(e.target.value)}
                      aria-label="Filter subscribers from date"
                      className="min-h-[38px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                    />
                    <input
                      type="date"
                      value={subToDate}
                      onChange={(e) => setSubToDate(e.target.value)}
                      aria-label="Filter subscribers to date"
                      className="min-h-[38px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          const csv = adminToken
                            ? await downloadAdminSubscribersCsv(adminToken, 'waitlist')
                            : buildCloudWaitlistCsv(cloudFilteredWaitlist);
                          const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = adminToken
                            ? 'btc-waitlist-subscribers.csv'
                            : 'btc-waitlist-cloud.csv';
                          a.click();
                          URL.revokeObjectURL(url);
                        }}
                        className="min-h-[38px] px-3.5 rounded-xl bg-[#173D32] dark:bg-[#D8C39E] text-[#F7EFE6] dark:text-[#102C25] text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Export Waitlist CSV</span>
                      </button>

                      {adminToken ? (
                        <button
                          type="button"
                          onClick={async () => {
                            const csv = await downloadAdminSubscribersCsv(adminToken, 'newsletter');
                            const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = url;
                            a.download = 'btc-newsletter-subscribers.csv';
                            a.click();
                            URL.revokeObjectURL(url);
                          }}
                          className="min-h-[38px] px-3.5 rounded-xl border border-[#DFD7C8] dark:border-[#214036] text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Export Newsletter CSV</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void loadCloudAnalytics()}
                          disabled={cloudLoading}
                          className="min-h-[38px] px-3.5 rounded-xl border border-[#DFD7C8] dark:border-[#214036] text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${cloudLoading ? 'animate-spin' : ''}`} />
                          <span>Refresh Cloud Waitlist</span>
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setSubQuery('');
                        setSubStatus('all');
                        setSubFromDate('');
                        setSubToDate('');
                      }}
                      className="text-xs font-semibold text-[#747C75] hover:text-[#173D32]"
                    >
                      Reset filters
                    </button>
                  </div>
                </div>

                {subscribersData &&
                  (subscribersData.duplicateEmails.length > 0 ||
                    subscribersData.invalidIds.length > 0) && (
                    <div className="rounded-xl border border-[#B44842]/30 bg-[#B44842]/10 p-3 text-xs text-[#B44842] dark:text-[#E57D76] space-y-1">
                      {subscribersData.duplicateEmails.length > 0 && (
                        <p>
                          Duplicate emails flagged: {subscribersData.duplicateEmails.join(', ')}
                        </p>
                      )}
                      {subscribersData.invalidIds.length > 0 && (
                        <p>Invalid record IDs flagged: {subscribersData.invalidIds.join(', ')}</p>
                      )}
                    </div>
                  )}

                {(adminToken ? subscribersLoading : cloudLoading) ? (
                  <div className="h-32 rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] animate-pulse" />
                ) : mergedWaitlist.length === 0 ? (
                  <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-8 text-center text-sm text-[#747C75]">
                    No waitlist subscribers match this filter yet.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {mergedWaitlist.map((sub) => (
                      <div
                        key={`${sub.store}-${sub.id}`}
                        className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-display text-sm font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                              {sub.full_name}
                            </p>
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-md ${
                                sub.marketing_consent
                                  ? 'bg-[#DCE6DA] text-[#173D32] dark:bg-[#173128] dark:text-[#7FD1A7]'
                                  : 'bg-[#E2E8F0]/70 text-[#52525B] dark:bg-[#2E325C]/60 dark:text-[#B9BFE3]'
                              }`}
                            >
                              {sub.marketing_consent ? 'Newsletter Opt-In' : 'Waitlist Only'}
                            </span>
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded-md border border-[#DFD7C8] dark:border-[#214036]">
                              {sub.status}
                            </span>
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-[#F7EFE6] dark:bg-[#0B1A15] text-[#747C75] dark:text-[#A6B5AC]">
                              {sub.store === 'cloud' ? 'Cloud Firestore' : 'Backend Store'}
                            </span>
                          </div>
                          <p className="text-xs text-[#747C75] dark:text-[#A6B5AC] truncate">
                            {sub.email}
                            {sub.institution ? ` · ${sub.institution}` : ''}
                            {sub.city || sub.country
                              ? ` · ${[sub.city, sub.state, sub.country].filter(Boolean).join(', ')}`
                              : ''}
                          </p>
                          <p className="text-[11px] font-mono text-[#747C75]">
                            Source: {sub.source} · Signed up {formatWatDateTime(sub.created_at)}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <select
                            aria-label={`Status for ${sub.email}`}
                            value={sub.status}
                            onChange={async (e) => {
                              const nextStatus = e.target.value as WaitlistStatus;
                              if (sub.store === 'cloud') {
                                await updateWaitlistSubscriberStatusInFirestore(sub.id, nextStatus);
                                await loadCloudAnalytics();
                                setActionMessage(`Updated Cloud waitlist status for ${sub.email} to ${nextStatus}.`);
                              } else if (adminToken) {
                                await adminUpdateWaitlistStatus(adminToken, sub.id, nextStatus);
                                await Promise.all([loadSubscribers(), loadOverview()]);
                              }
                            }}
                            className="min-h-[36px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/60 dark:bg-[#0B1A15] px-2.5 text-xs font-semibold"
                          >
                            <option value="active">active</option>
                            <option value="invited">invited</option>
                            <option value="converted">converted</option>
                            <option value="unsubscribed">unsubscribed</option>
                          </select>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {adminToken && (
                  <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <Mail className="w-4 h-4 text-[#173D32] dark:text-[#D8C39E]" />
                          <h3 className="font-display text-sm font-semibold">
                            Personalized Digest &amp; Notification Engine
                          </h3>
                        </div>
                        <p className="text-xs text-[#747C75] dark:text-[#A6B5AC]">
                          Matches verified open opportunities to each subscriber&apos;s categories, interests, and location while enforcing cadence cooldowns and deduplicating sent listings.
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={digestBusy}
                          onClick={async () => {
                            setDigestBusy(true);
                            try {
                              const res = await fetchAdminDigestPreview(adminToken);
                              setDigestSummary(res);
                            } catch (err) {
                              setActionMessage(
                                err instanceof Error ? err.message : 'Preview failed.'
                              );
                            } finally {
                              setDigestBusy(false);
                            }
                          }}
                          className="min-h-[38px] px-3.5 rounded-xl border border-[#DFD7C8] dark:border-[#214036] text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          {digestBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                          <span>Preview Digest Reach</span>
                        </button>
                        <button
                          type="button"
                          disabled={digestBusy}
                          onClick={async () => {
                            setDigestBusy(true);
                            try {
                              const res = await adminSendDigest(adminToken);
                              setDigestSummary(res);
                              setActionMessage(
                                res.emailServiceConfigured
                                  ? `Digest cycle complete: ${res.sentCount} sent, ${res.skippedCooldown} cooldown skipped.`
                                  : `Dry evaluation complete (${res.eligibleCount} eligible subscribers). Configure RESEND_API_KEY on the server to send outbound emails.`
                              );
                            } catch (err) {
                              setActionMessage(
                                err instanceof Error ? err.message : 'Digest send failed.'
                              );
                            } finally {
                              setDigestBusy(false);
                            }
                          }}
                          className="min-h-[38px] px-3.5 rounded-xl bg-[#173D32] dark:bg-[#D8C39E] text-[#F7EFE6] dark:text-[#102C25] text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          <span>Dispatch Eligible Digests</span>
                        </button>
                      </div>
                    </div>

                    {digestSummary && (
                      <div className="space-y-3 pt-2 border-t border-[#DFD7C8]/60 dark:border-[#214036]/60">
                        {!digestSummary.emailServiceConfigured && (
                          <div className="rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-3 py-2 text-xs text-[#92400E] dark:text-[#FCD34D]">
                            RESEND_API_KEY is not configured yet on the server — matching and deduplication ran, awaiting email credentials to dispatch live mail.
                          </div>
                        )}
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
                          <div className="rounded-xl border border-[#DFD7C8]/70 dark:border-[#214036] p-2.5">
                            <p className="text-[11px] text-[#747C75]">Subscribers</p>
                            <p className="font-mono font-bold text-base">{digestSummary.totalSubscribers}</p>
                          </div>
                          <div className="rounded-xl border border-[#DFD7C8]/70 dark:border-[#214036] p-2.5">
                            <p className="text-[11px] text-[#747C75]">Eligible Now</p>
                            <p className="font-mono font-bold text-base text-[#256D4E] dark:text-[#7FD1A7]">{digestSummary.eligibleCount}</p>
                          </div>
                          <div className="rounded-xl border border-[#DFD7C8]/70 dark:border-[#214036] p-2.5">
                            <p className="text-[11px] text-[#747C75]">Dispatched</p>
                            <p className="font-mono font-bold text-base">{digestSummary.sentCount}</p>
                          </div>
                          <div className="rounded-xl border border-[#DFD7C8]/70 dark:border-[#214036] p-2.5">
                            <p className="text-[11px] text-[#747C75]">Cooldown Skip</p>
                            <p className="font-mono font-bold text-base">{digestSummary.skippedCooldown}</p>
                          </div>
                          <div className="rounded-xl border border-[#DFD7C8]/70 dark:border-[#214036] p-2.5">
                            <p className="text-[11px] text-[#747C75]">No New Match</p>
                            <p className="font-mono font-bold text-base">{digestSummary.skippedEmpty}</p>
                          </div>
                        </div>
                        {digestSummary.details.length > 0 && (
                          <div className="max-h-44 overflow-y-auto divide-y divide-[#DFD7C8]/50 dark:divide-[#214036]/50 text-xs">
                            {digestSummary.details.slice(0, 20).map((d) => (
                              <div key={d.email} className="py-1.5 flex items-center justify-between gap-2">
                                <span className="truncate">
                                  <strong>{d.first_name}</strong> ({d.email}) · {d.frequency}
                                </span>
                                <span className="font-mono text-[11px] text-[#747C75] shrink-0">
                                  {d.status} · {d.reason}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {mergedNewsletter.length > 0 && (
                  <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 space-y-3">
                    <div className="flex items-center gap-2">
                      <Mail className="w-4 h-4 text-[#173D32] dark:text-[#D8C39E]" />
                      <h3 className="font-display text-sm font-semibold">
                        Newsletter Digest Opt-Ins ({mergedNewsletter.length})
                      </h3>
                    </div>
                    <div className="divide-y divide-[#DFD7C8]/60 dark:divide-[#214036]/60">
                      {mergedNewsletter.map((nl) => (
                        <div
                          key={`${nl.store}-${nl.id}`}
                          className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold">{nl.first_name}</span> · {nl.email}
                            {nl.consent ? '' : ' (Unsubscribed)'}
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-[#F7EFE6] dark:bg-[#0B1A15] text-[#747C75] dark:text-[#A6B5AC]">
                              {nl.store === 'cloud' ? 'Cloud Firestore' : 'Backend Store'}
                            </span>
                          </div>
                          <span className="font-mono text-[11px] text-[#747C75]">
                            {nl.frequency} · {formatWatDate(nl.subscribed_at)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Tab 4: Contributors Moderation */}
            {tab === 'contributors' && overview && adminToken && (
              <div className="space-y-3">
                {overview.contributors.length === 0 ? (
                  <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-8 text-center text-sm text-[#747C75]">
                    No registered contributors yet.
                  </div>
                ) : (
                  overview.contributors.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-4 flex flex-wrap items-center justify-between gap-4"
                    >
                      <div className="flex items-start gap-3">
                        <Users className="w-5 h-5 text-[#173D32] dark:text-[#D8C39E] mt-0.5" />
                        <div>
                          <p className="font-display text-sm font-semibold">
                            {c.name} · {c.organisation}
                          </p>
                          <p className="text-xs text-[#747C75]">
                            {c.institution} · {c.email} · Status: <strong>{c.status}</strong>
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {c.status !== 'approved' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await adminUpdateContributor(adminToken, c.id, 'approved');
                              await loadOverview();
                            }}
                            className="min-h-[36px] px-3 rounded-lg bg-[#256D4E] text-white text-xs font-semibold"
                          >
                            Approve
                          </button>
                        )}
                        {c.status !== 'suspended' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await adminUpdateContributor(adminToken, c.id, 'suspended');
                              await loadOverview();
                            }}
                            className="min-h-[36px] px-3 rounded-lg bg-[#B44842] text-white text-xs font-semibold"
                          >
                            Suspend
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Tab 5: Platform Announcements */}
            {tab === 'announcements' && overview && adminToken && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-7 space-y-3">
                  {overview.announcements.map((a) => (
                    <div
                      key={a.id}
                      className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-4 flex items-start justify-between gap-4"
                    >
                      <div>
                        <p className="font-display text-sm font-semibold">{a.title}</p>
                        <p className="text-xs text-[#747C75] mt-1">{a.body}</p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await adminUpdateAnnouncement(adminToken, a.id, !a.active);
                          await loadOverview();
                        }}
                        className="min-h-[36px] px-3 rounded-lg border border-[#DFD7C8] dark:border-[#214036] text-xs font-semibold shrink-0"
                      >
                        {a.active ? 'Active' : 'Archived'}
                      </button>
                    </div>
                  ))}
                </div>

                <form
                  onSubmit={handleCreateAnnouncement}
                  className="lg:col-span-5 rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 space-y-3"
                >
                  <div className="flex items-center gap-2">
                    <Megaphone className="w-4 h-4 text-[#173D32] dark:text-[#D8C39E]" />
                    <h2 className="font-display text-base font-semibold">
                      Publish Platform Announcement
                    </h2>
                  </div>
                  <input
                    type="text"
                    required
                    value={annTitle}
                    onChange={(e) => setAnnTitle(e.target.value)}
                    placeholder="Announcement title"
                    className="w-full min-h-[42px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-sm"
                  />
                  <textarea
                    rows={3}
                    required
                    value={annBody}
                    onChange={(e) => setAnnBody(e.target.value)}
                    placeholder="Message visible inside student Alerts..."
                    className="w-full rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] p-3 text-xs"
                  />
                  <button
                    type="submit"
                    className="w-full min-h-[42px] rounded-xl bg-[#173D32] dark:bg-[#D8C39E] text-[#F7EFE6] dark:text-[#102C25] text-xs font-semibold"
                  >
                    Publish Notice
                  </button>
                </form>
              </div>
            )}

            {/* Tab 6: Reports */}
            {tab === 'reports' && overview && adminToken && (
              <div className="space-y-3">
                {overview.reports.length === 0 ? (
                  <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-8 text-center text-sm text-[#747C75]">
                    No user reports received.
                  </div>
                ) : (
                  overview.reports.map((rep) => (
                    <div
                      key={rep.id}
                      className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-4 flex flex-wrap items-center justify-between gap-4"
                    >
                      <div className="flex items-start gap-3">
                        <Flag className="w-4 h-4 text-[#B44842] mt-1 shrink-0" />
                        <div>
                          <p className="font-display text-sm font-semibold">
                            {rep.opportunity_title} · {rep.reason}
                          </p>
                          <p className="text-xs text-[#747C75] mt-0.5">
                            {rep.details} ({rep.status})
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {rep.status === 'open' && (
                          <>
                            <button
                              type="button"
                              onClick={async () => {
                                await adminUpdateReport(adminToken, rep.id, 'resolved');
                                await loadOverview();
                              }}
                              className="min-h-[36px] px-3 rounded-lg bg-[#256D4E] text-white text-xs font-semibold"
                            >
                              Resolve
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await adminUpdateReport(adminToken, rep.id, 'dismissed');
                                await loadOverview();
                              }}
                              className="min-h-[36px] px-3 rounded-lg border border-[#DFD7C8] dark:border-[#214036] text-xs font-semibold"
                            >
                              Dismiss
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Tab 7: Audit Log */}
            {tab === 'audit' && overview && adminToken && (
              <div className="space-y-3">
                {overview.audit_logs.length === 0 ? (
                  <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-8 text-center text-sm text-[#747C75]">
                    No moderation audit actions recorded yet.
                  </div>
                ) : (
                  overview.audit_logs.map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-3">
                        <ClipboardList className="w-4 h-4 text-[#173D32] dark:text-[#D8C39E] mt-1 shrink-0" />
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wider text-[#173D32] dark:text-[#D8C39E]">
                            {entry.action} · {entry.target_type}
                          </p>
                          <p className="font-display text-sm font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                            {entry.target_label}
                          </p>
                          {entry.note && (
                            <p className="text-xs text-[#747C75] dark:text-[#A6B5AC] mt-0.5">
                              {entry.note}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="text-right text-[11px] font-mono text-[#747C75] dark:text-[#A6B5AC] shrink-0">
                        <p>{entry.actor}</p>
                        <p>{formatWatDateTime(entry.timestamp)}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
            {/* Tab: Automated Discovery Engine & Source Registry */}
            {tab === 'discovery' && adminToken && (
              <div className="space-y-6">
                <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#173D32] dark:text-[#D8C39E]">
                      <Globe className="w-4 h-4" />
                      <span>BTC Automated Opportunity Discovery Engine</span>
                    </div>
                    <h2 className="font-display text-lg font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                      Source Registry, AI Extraction &amp; Verification Queue
                    </h2>
                    <p className="text-xs text-[#747C75] dark:text-[#A6B5AC]">
                      Inspects permitted public RSS/Atom/JSON feeds and public announcement portals on a 30-minute background schedule. Restricted social channels remain manual-intake only.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={cycleBusy}
                    onClick={() => void handleRunDiscoveryCycle()}
                    className="min-h-[42px] px-4 rounded-xl bg-[#173D32] dark:bg-[#D8C39E] text-[#F7EFE6] dark:text-[#102C25] text-xs font-semibold inline-flex items-center gap-2 disabled:opacity-60"
                  >
                    {cycleBusy ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <RefreshCw className="w-4 h-4" />
                    )}
                    <span>{cycleBusy ? 'Running Pipeline...' : 'Run Discovery Cycle Now'}</span>
                  </button>
                </div>

                {/* Live AI Web Scout (Gemini Google Search Grounding) */}
                <form
                  onSubmit={(e) => void handleRunWebScout(e)}
                  className="rounded-2xl border border-[#0F766E]/35 bg-[#FFFFFF] dark:bg-[#11251E] p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]">
                        <Sparkles className="w-4 h-4" />
                        <span>Live AI Web Scout (Google Search Grounding)</span>
                      </div>
                      <p className="text-xs text-[#57534E] dark:text-[#A6B5AC]">
                        Search the live web for real, active student opportunities across creative arts, sports, concerts, study abroad, hackathons, or scholarships—verify links automatically and queue or publish straight into BTC.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: 'Creative Arts & Film Fellowships', q: 'student creative arts photography film grants 2026 2027', cat: 'Awards' },
                      { label: 'University Sports & Esports', q: 'university student sports leadership scholarship athletics programme', cat: 'Leadership Programmes' },
                      { label: 'Campus Concerts & Youth Festivals', q: 'student music showcase campus festival open call 2026', cat: 'Student Events' },
                      { label: 'Study Abroad & Summer Research', q: 'fully funded undergraduate summer research fellowship abroad 2026 2027', cat: 'Research Opportunities' },
                      { label: 'Open Source Paid Internships', q: 'paid remote open source student internship 2026 2027', cat: 'Internships' },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          setScoutQuery(preset.q);
                          setScoutCategoryHint(preset.cat);
                        }}
                        className="min-h-[34px] px-3 rounded-lg border border-[#DFD7C8] dark:border-[#214036] bg-[#FBF9F5] dark:bg-[#0D1E18] text-[11px] font-semibold text-[#173D32] dark:text-[#D8C39E] hover:border-[#0F766E]"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                    <input
                      type="text"
                      required
                      value={scoutQuery}
                      onChange={(e) => setScoutQuery(e.target.value)}
                      placeholder="e.g. paid design internships or music festivals for Nigerian & global students 2026"
                      className="md:col-span-6 min-h-[44px] px-3.5 rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FBF9F5] dark:bg-[#0D1E18] text-sm text-[#242A26] dark:text-[#F4EFE7]"
                    />
                    <select
                      value={scoutCategoryHint}
                      onChange={(e) => setScoutCategoryHint(e.target.value)}
                      className="md:col-span-3 min-h-[44px] px-3 rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FBF9F5] dark:bg-[#0D1E18] text-xs font-medium text-[#242A26] dark:text-[#F4EFE7]"
                    >
                      <option value="">Auto-detect category</option>
                      {DEFAULT_OPPORTUNITY_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                    <button
                      type="submit"
                      disabled={scoutBusy || scoutQuery.trim().length < 3}
                      className="md:col-span-3 min-h-[44px] px-4 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] disabled:opacity-50 text-[#FFFFFF] text-xs font-semibold inline-flex items-center justify-center gap-2"
                    >
                      {scoutBusy ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Search className="w-4 h-4" />
                      )}
                      <span>{scoutBusy ? 'Scouting Live Web...' : 'Scout Live Opportunities'}</span>
                    </button>
                  </div>

                  <label className="inline-flex items-center gap-2 text-xs text-[#57534E] dark:text-[#A6B5AC] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={scoutAutoPublish}
                      onChange={(e) => setScoutAutoPublish(e.target.checked)}
                      className="w-4 h-4 rounded accent-[#0F766E]"
                    />
                    <span>
                      Auto-publish matches that pass live reachability, anti-scam &amp; ≥75% verification checks
                    </span>
                  </label>

                  {scoutResult && (
                    <div className="rounded-xl border border-[#0F766E]/30 bg-[#F0FDFA] dark:bg-[#0D2B24] p-3.5 space-y-2 text-xs">
                      <p className="font-semibold text-[#173D32] dark:text-[#7FD1A7]">
                        Scouted {scoutResult.scoutedCount} items · {scoutResult.autoPublishedCount} auto-published · {scoutResult.duplicatesSkipped} duplicates skipped
                      </p>
                      {scoutResult.groundSources.length > 0 && (
                        <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[#57534E] dark:text-[#A6B5AC]">
                          <span className="font-semibold">Grounded sources:</span>
                          {scoutResult.groundSources.slice(0, 5).map((gs) => (
                            <a
                              key={gs.url}
                              href={gs.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="underline hover:text-[#0F766E] truncate max-w-[220px]"
                            >
                              {gs.title}
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </form>

                {discoveryLoading && !discoveryOverview ? (
                  <div className="h-32 rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] animate-pulse" />
                ) : (
                  <>
                    {discoveryOverview?.runs && discoveryOverview.runs.length > 0 && (
                      <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-4">
                        <p className="text-xs font-semibold uppercase tracking-wider text-[#747C75] dark:text-[#A6B5AC] mb-3">
                          Latest Discovery Run ({discoveryOverview.runs[0].trigger}) ·{' '}
                          {formatWatDateTime(discoveryOverview.runs[0].completed_at)}
                        </p>
                        <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
                          {[
                            { label: 'Sources Checked', val: discoveryOverview.runs[0].sources_checked },
                            { label: 'New Discoveries', val: discoveryOverview.runs[0].new_discoveries },
                            { label: 'Auto-Published', val: discoveryOverview.runs[0].auto_published ?? 0 },
                            { label: 'Duplicates Skipped', val: discoveryOverview.runs[0].duplicates_skipped },
                            { label: 'Expired Flagged', val: discoveryOverview.runs[0].expired_marked },
                            { label: 'Errors', val: discoveryOverview.runs[0].errors.length },
                          ].map((stat) => (
                            <div
                              key={stat.label}
                              className="rounded-xl border border-[#DFD7C8]/70 dark:border-[#214036] p-3"
                            >
                              <p className="text-[11px] text-[#747C75] dark:text-[#A6B5AC]">
                                {stat.label}
                              </p>
                              <p className="font-mono text-lg font-bold text-[#173D32] dark:text-[#D8C39E]">
                                {stat.val}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                      {/* Source Registry List */}
                      <div className="lg:col-span-7 space-y-3">
                        <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-[#747C75] dark:text-[#A6B5AC]">
                          Registered Discovery Sources ({discoveryOverview?.sources.length ?? 0})
                        </h3>
                        {(discoveryOverview?.sources || []).map((src) => (
                          <div
                            key={src.id}
                            className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-4 space-y-2"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-wider">
                                  <span className="text-[#173D32] dark:text-[#D8C39E]">
                                    {src.source_category}
                                  </span>
                                  <span>·</span>
                                  <span>{src.access_method}</span>
                                  <span>·</span>
                                  <span
                                    className={
                                      src.status === 'active'
                                        ? 'text-[#256D4E] dark:text-[#7FD1A7]'
                                        : src.status === 'error'
                                          ? 'text-[#B44842]'
                                          : 'text-[#747C75]'
                                    }
                                  >
                                    {src.status}
                                  </span>
                                </div>
                                <p className="font-display text-sm font-semibold text-[#242A26] dark:text-[#F4EFE7] mt-0.5">
                                  {src.name}
                                </p>
                                <p className="text-xs text-[#747C75] dark:text-[#A6B5AC] truncate">
                                  {src.organisation} · {src.url}
                                </p>
                                {src.last_error && (
                                  <p className="text-[11px] text-[#B44842] mt-1">
                                    Last error: {src.last_error}
                                  </p>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                {src.access_method !== 'manual_submission' && (
                                  <button
                                    type="button"
                                    disabled={sourceBusyId === src.id}
                                    onClick={async () => {
                                      setSourceBusyId(src.id);
                                      try {
                                        const res = await adminCheckSource(adminToken, src.id);
                                        setActionMessage(
                                          `Checked "${src.name}": ${res.result.newDiscoveries} new, ${res.result.duplicatesSkipped} duplicates${
                                            res.result.error ? ` (error: ${res.result.error})` : ''
                                          }.`
                                        );
                                        await loadDiscoveryOverview();
                                      } catch (err) {
                                        setActionMessage(
                                          err instanceof Error ? err.message : 'Check failed.'
                                        );
                                      } finally {
                                        setSourceBusyId(null);
                                      }
                                    }}
                                    className="min-h-[34px] px-2.5 rounded-lg bg-[#173D32] dark:bg-[#D8C39E] text-[#F7EFE6] dark:text-[#102C25] text-[11px] font-semibold inline-flex items-center gap-1"
                                  >
                                    <RefreshCw className="w-3 h-3" />
                                    <span>Check</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await adminPatchSource(adminToken, src.id, {
                                      active: !src.active,
                                    });
                                    await loadDiscoveryOverview();
                                  }}
                                  className="min-h-[34px] px-2.5 rounded-lg border border-[#DFD7C8] dark:border-[#214036] text-[11px] font-semibold inline-flex items-center gap-1"
                                >
                                  {src.active ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                                  <span>{src.active ? 'Pause' : 'Resume'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await adminDeleteSource(adminToken, src.id);
                                    await loadDiscoveryOverview();
                                  }}
                                  aria-label={`Remove source ${src.name}`}
                                  className="min-h-[34px] px-2 rounded-lg border border-[#B44842]/40 text-[#B44842] text-[11px] font-semibold inline-flex items-center"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Add Source Form */}
                      <form
                        onSubmit={handleCreateDiscoverySource}
                        className="lg:col-span-5 rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 space-y-3"
                      >
                        <div className="flex items-center gap-2">
                          <Plus className="w-4 h-4 text-[#173D32] dark:text-[#D8C39E]" />
                          <h3 className="font-display text-base font-semibold">
                            Register Discovery Source
                          </h3>
                        </div>
                        <input
                          type="text"
                          required
                          value={newSourceForm.name}
                          onChange={(e) =>
                            setNewSourceForm((p) => ({ ...p, name: e.target.value }))
                          }
                          placeholder="Source name (e.g. Opportunity Desk RSS)"
                          className="w-full min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                        />
                        <input
                          type="url"
                          required
                          value={newSourceForm.url}
                          onChange={(e) =>
                            setNewSourceForm((p) => ({ ...p, url: e.target.value }))
                          }
                          placeholder="https://example.org/feed.xml"
                          className="w-full min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                        />
                        <input
                          type="text"
                          required
                          value={newSourceForm.organisation}
                          onChange={(e) =>
                            setNewSourceForm((p) => ({ ...p, organisation: e.target.value }))
                          }
                          placeholder="Publisher / Organisation"
                          className="w-full min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <select
                            value={newSourceForm.source_category}
                            onChange={(e) =>
                              setNewSourceForm((p) => ({
                                ...p,
                                source_category: e.target.value as SourceGroupCategory,
                              }))
                            }
                            className="min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-2.5 text-xs"
                          >
                            <option value="official">Official Source</option>
                            <option value="opportunity_platform">Opportunity Platform</option>
                            <option value="events_community">Events &amp; Community</option>
                            <option value="social_public">Public Social / Manual</option>
                          </select>
                          <select
                            value={newSourceForm.access_method}
                            onChange={(e) =>
                              setNewSourceForm((p) => ({
                                ...p,
                                access_method: e.target.value as SourceAccessMethod,
                              }))
                            }
                            className="min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-2.5 text-xs"
                          >
                            <option value="rss">RSS Feed</option>
                            <option value="atom">Atom Feed</option>
                            <option value="json_feed">JSON Feed</option>
                            <option value="html_public">Permitted Public HTML</option>
                            <option value="manual_submission">Manual Intake Only</option>
                          </select>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <select
                            value={newSourceForm.reliability}
                            onChange={(e) =>
                              setNewSourceForm((p) => ({
                                ...p,
                                reliability: e.target.value as SourceReliabilityLevel,
                              }))
                            }
                            className="min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-2.5 text-xs"
                          >
                            <option value="high">High Reliability</option>
                            <option value="medium">Medium Reliability</option>
                            <option value="unverified">Unverified</option>
                          </select>
                          <input
                            type="number"
                            min={1}
                            max={720}
                            value={newSourceForm.frequency_hours}
                            onChange={(e) =>
                              setNewSourceForm((p) => ({
                                ...p,
                                frequency_hours: Number(e.target.value) || 24,
                              }))
                            }
                            placeholder="Hours"
                            className="min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                          />
                        </div>
                        <button
                          type="submit"
                          className="w-full min-h-[42px] rounded-xl bg-[#173D32] dark:bg-[#D8C39E] text-[#F7EFE6] dark:text-[#102C25] text-xs font-semibold"
                        >
                          Add Discovery Source
                        </button>
                      </form>
                    </div>

                    {/* Raw Discovery Verification Queue */}
                    <div className="space-y-3">
                      <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-[#747C75] dark:text-[#A6B5AC]">
                        Discovered Announcements Queue ({discoveryOverview?.discoveries.length ?? 0})
                      </h3>
                      {!discoveryOverview?.discoveries.length ? (
                        <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-8 text-center text-xs text-[#747C75]">
                          No automated discovery items pending right now. Click &ldquo;Run Discovery Cycle Now&rdquo; to inspect active feeds.
                        </div>
                      ) : (
                        discoveryOverview.discoveries.map((disc) => (
                          <div
                            key={disc.id}
                            className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-4 space-y-3"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div className="space-y-1 min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-wider">
                                  <span className="text-[#173D32] dark:text-[#D8C39E]">
                                    {disc.pipeline_status}
                                  </span>
                                  <span>·</span>
                                  <span>{disc.extracted_fields.category || 'Uncategorized'}</span>
                                  <span>·</span>
                                  <span className="font-mono">
                                    Confidence {disc.confidence_score}% ({disc.extractor_mode})
                                  </span>
                                </div>
                                <p className="font-display text-base font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                                  {disc.extracted_fields.title || disc.raw_title}
                                </p>
                                <p className="text-xs text-[#747C75] dark:text-[#A6B5AC]">
                                  From {disc.source_name} ·{' '}
                                  <a
                                    href={disc.raw_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="underline hover:text-[#173D32]"
                                  >
                                    {disc.raw_url}
                                  </a>
                                </p>
                                <p className="text-xs text-[#242A26] dark:text-[#DFD7C8]">
                                  {disc.extracted_fields.summary || disc.raw_excerpt}
                                </p>
                              </div>
                            </div>

                            {/* Verification Checks & Duplicate Matches */}
                            <div className="flex flex-wrap gap-2 text-[11px]">
                              {disc.verification_checks.map((vc) => (
                                <span
                                  key={vc.check}
                                  className={`px-2 py-0.5 rounded-md font-medium ${
                                    vc.passed
                                      ? 'bg-[#DCE6DA] text-[#173D32] dark:bg-[#173128] dark:text-[#7FD1A7]'
                                      : vc.severity === 'error'
                                        ? 'bg-[#B44842]/15 text-[#B44842]'
                                        : 'bg-[#F59E0B]/15 text-[#92400E] dark:text-[#FCD34D]'
                                  }`}
                                >
                                  {vc.check}: {vc.passed ? 'OK' : vc.detail}
                                </span>
                              ))}
                              {disc.duplicate_matches.length > 0 && (
                                <span className="px-2 py-0.5 rounded-md bg-[#B44842]/15 text-[#B44842] font-semibold">
                                  Possible duplicate: {disc.duplicate_matches[0].title}
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#DFD7C8]/60 dark:border-[#214036]/60">
                              <input
                                type="text"
                                value={discoveryNotes[disc.id] || ''}
                                onChange={(e) =>
                                  setDiscoveryNotes((p) => ({ ...p, [disc.id]: e.target.value }))
                                }
                                placeholder="Verification note or rejection reason..."
                                className="flex-1 min-w-[180px] min-h-[36px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                              />
                              <button
                                type="button"
                                disabled={discoveryDecisionBusyId === disc.id}
                                onClick={async () => {
                                  setDiscoveryDecisionBusyId(disc.id);
                                  try {
                                    const res = await adminDecideDiscovery(adminToken, disc.id, {
                                      action: 'publish',
                                      review_note: discoveryNotes[disc.id],
                                    });
                                    if (cloudAdminAuthorized && res.opportunity) {
                                      await syncOpportunityToFirestore(res.opportunity).catch(() => {});
                                    }
                                    setActionMessage('Discovered opportunity approved and published.');
                                    await Promise.all([loadDiscoveryOverview(), loadOverview()]);
                                  } finally {
                                    setDiscoveryDecisionBusyId(null);
                                  }
                                }}
                                className="min-h-[36px] px-3 rounded-lg bg-[#256D4E] text-white text-xs font-semibold"
                              >
                                Approve &amp; Publish
                              </button>
                              <button
                                type="button"
                                disabled={discoveryDecisionBusyId === disc.id}
                                onClick={async () => {
                                  setDiscoveryDecisionBusyId(disc.id);
                                  try {
                                    const res = await adminDecideDiscovery(adminToken, disc.id, {
                                      action: 'publish',
                                      is_santas_pick: true,
                                      featured: true,
                                      review_note: discoveryNotes[disc.id],
                                    });
                                    if (cloudAdminAuthorized && res.opportunity) {
                                      await syncOpportunityToFirestore(res.opportunity).catch(() => {});
                                    }
                                    setActionMessage("Published and marked as Santa's Pick.");
                                    await Promise.all([loadDiscoveryOverview(), loadOverview()]);
                                  } finally {
                                    setDiscoveryDecisionBusyId(null);
                                  }
                                }}
                                className="min-h-[36px] px-3 rounded-lg bg-[#0E2F23] text-[#FBF6EE] border border-[#C9A24D] text-xs font-semibold"
                              >
                                + Publish as Santa&apos;s Pick
                              </button>
                              <button
                                type="button"
                                disabled={discoveryDecisionBusyId === disc.id}
                                onClick={async () => {
                                  setDiscoveryDecisionBusyId(disc.id);
                                  try {
                                    await adminDecideDiscovery(adminToken, disc.id, {
                                      action: 'verify',
                                      review_note: discoveryNotes[disc.id],
                                    });
                                    await loadDiscoveryOverview();
                                  } finally {
                                    setDiscoveryDecisionBusyId(null);
                                  }
                                }}
                                className="min-h-[36px] px-3 rounded-lg border border-[#DFD7C8] dark:border-[#214036] text-xs font-semibold"
                              >
                                Mark Verified
                              </button>
                              <button
                                type="button"
                                disabled={discoveryDecisionBusyId === disc.id}
                                onClick={async () => {
                                  setDiscoveryDecisionBusyId(disc.id);
                                  try {
                                    await adminDecideDiscovery(adminToken, disc.id, {
                                      action: 'reject',
                                      review_note: discoveryNotes[disc.id] || 'Rejected during verification',
                                    });
                                    await loadDiscoveryOverview();
                                  } finally {
                                    setDiscoveryDecisionBusyId(null);
                                  }
                                }}
                                className="min-h-[36px] px-3 rounded-lg bg-[#B44842] text-white text-xs font-semibold"
                              >
                                Reject
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Tab: December Showcase, Santa's Picks & Separate Curated Content */}
            {tab === 'seasonal' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Seasonal Controls */}
                  <form
                    onSubmit={handleSaveSeasonalConfig}
                    className="lg:col-span-6 rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 space-y-4"
                  >
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#173D32] dark:text-[#D8C39E]">
                      <Calendar className="w-4 h-4" />
                      <span>Seasonal December Layer Controls</span>
                    </div>
                    <p className="text-xs text-[#747C75] dark:text-[#A6B5AC]">
                      Controls the festive showcase embedded inside the Home page, Christmas Countdown, Santa Hat graduation cap logo, and Santa&apos;s Picks (curated strictly from verified real listings).
                    </p>

                    <div className="space-y-2.5 text-xs">
                      {[
                        {
                          key: 'december_mode_enabled' as const,
                          label: 'Enable December Showcase & Festive Hat Logo',
                        },
                        {
                          key: 'show_countdown' as const,
                          label: 'Show Live Christmas Countdown (Dec 25)',
                        },
                        {
                          key: 'show_santas_picks' as const,
                          label: "Show Santa's Picks Showcase",
                        },
                        {
                          key: 'show_december_events' as const,
                          label: 'Show December Events & Closing Listings',
                        },
                      ].map((toggle) => (
                        <label
                          key={toggle.key}
                          className="flex items-center justify-between gap-3 rounded-xl border border-[#DFD7C8]/80 dark:border-[#214036] px-3.5 py-2.5 cursor-pointer"
                        >
                          <span className="font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                            {toggle.label}
                          </span>
                          <input
                            type="checkbox"
                            checked={Boolean(seasonalForm[toggle.key])}
                            onChange={(e) =>
                              setSeasonalForm((p) => ({
                                ...p,
                                [toggle.key]: e.target.checked,
                              }))
                            }
                            className="h-4 w-4 accent-[#0E2F23]"
                          />
                        </label>
                      ))}
                    </div>

                    <div className="space-y-2">
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#747C75]">
                        Seasonal Headline
                      </label>
                      <input
                        type="text"
                        required
                        value={seasonalForm.headline}
                        onChange={(e) =>
                          setSeasonalForm((p) => ({ ...p, headline: e.target.value }))
                        }
                        className="w-full min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                      />
                    </div>

                    <div className="space-y-2">
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#747C75]">
                        Seasonal Intro
                      </label>
                      <textarea
                        rows={2}
                        required
                        value={seasonalForm.intro}
                        onChange={(e) =>
                          setSeasonalForm((p) => ({ ...p, intro: e.target.value }))
                        }
                        className="w-full rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] p-2.5 text-xs"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={seasonalBusy}
                      className="w-full min-h-[42px] rounded-xl bg-[#0E2F23] text-[#FBF6EE] border border-[#C9A24D]/60 text-xs font-semibold"
                    >
                      {seasonalBusy ? 'Saving...' : 'Save Seasonal Settings'}
                    </button>
                  </form>

                  {/* Curated Separate Content Manager */}
                  <form
                    onSubmit={handleCreateCuratedContent}
                    className="lg:col-span-6 rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 space-y-3"
                  >
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#173D32] dark:text-[#D8C39E]">
                      <Sparkles className="w-4 h-4" />
                      <span>Curated Content Manager (Separate from Opportunities)</span>
                    </div>
                    <p className="text-xs text-[#747C75] dark:text-[#A6B5AC]">
                      Publish articles, community events, prep resources, or editorial announcements without mixing non-opportunity content into opportunity feeds.
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={newContentForm.kind}
                        onChange={(e) =>
                          setNewContentForm((p) => ({
                            ...p,
                            kind: e.target.value as CuratedContentRecord['kind'],
                          }))
                        }
                        className="min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                      >
                        <option value="resource">Prep Resource</option>
                        <option value="article">Knowledge Article</option>
                        <option value="event">Community Event</option>
                        <option value="announcement">Announcement</option>
                      </select>
                      <input
                        type="text"
                        value={newContentForm.tag}
                        onChange={(e) =>
                          setNewContentForm((p) => ({ ...p, tag: e.target.value }))
                        }
                        placeholder="Tag (e.g. CV Guide)"
                        className="min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                      />
                    </div>
                    <input
                      type="text"
                      required
                      value={newContentForm.title}
                      onChange={(e) =>
                        setNewContentForm((p) => ({ ...p, title: e.target.value }))
                      }
                      placeholder="Content headline"
                      className="w-full min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                    />
                    <input
                      type="url"
                      required
                      value={newContentForm.url}
                      onChange={(e) =>
                        setNewContentForm((p) => ({ ...p, url: e.target.value }))
                      }
                      placeholder="https://..."
                      className="w-full min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                    />
                    <textarea
                      rows={2}
                      required
                      value={newContentForm.summary}
                      onChange={(e) =>
                        setNewContentForm((p) => ({ ...p, summary: e.target.value }))
                      }
                      placeholder="Brief concise summary..."
                      className="w-full rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] p-2.5 text-xs"
                    />
                    <button
                      type="submit"
                      disabled={contentBusy}
                      className="w-full min-h-[42px] rounded-xl bg-[#173D32] dark:bg-[#D8C39E] text-[#F7EFE6] dark:text-[#102C25] text-xs font-semibold"
                    >
                      {contentBusy ? 'Publishing...' : 'Publish Curated Content Item'}
                    </button>
                  </form>
                </div>

                {/* Santa's Picks Selector from Real Published Opportunities */}
                <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 space-y-3">
                  <h3 className="font-display text-base font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                    Santa&apos;s Picks (Real Verified Opportunities Only)
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {(overview?.opportunities || cloudOppsForSeasonal)
                      .filter((o) => o.status === 'published')
                      .slice(0, 12)
                      .map((opp) => (
                        <div
                          key={opp.id}
                          className="rounded-xl border border-[#DFD7C8]/80 dark:border-[#214036] p-3.5 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#173D32] dark:text-[#D8C39E]">
                              {opp.category} · {opp.mode}
                            </p>
                            <p className="font-display text-sm font-semibold truncate text-[#242A26] dark:text-[#F4EFE7]">
                              {opp.title}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleToggleSantasPick(opp)}
                            className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold shrink-0 border ${
                              opp.is_santas_pick
                                ? 'bg-[#0E2F23] text-[#FBF6EE] border-[#C9A24D]'
                                : 'border-[#DFD7C8] dark:border-[#214036] text-[#747C75]'
                            }`}
                          >
                            {opp.is_santas_pick ? "Santa's Pick ★" : 'Select'}
                          </button>
                        </div>
                      ))}
                  </div>
                </div>

                {/* Curated Content Feed List */}
                <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 space-y-3">
                  <h3 className="font-display text-base font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                    Published Curated Content ({curatedItems.length})
                  </h3>
                  {curatedItems.length === 0 ? (
                    <p className="text-xs text-[#747C75]">No separate curated content items published yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {curatedItems.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-xl border border-[#DFD7C8]/80 dark:border-[#214036] p-3 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#173D32] dark:text-[#D8C39E]">
                              {item.kind} · {item.tag}
                            </p>
                            <p className="font-display text-sm font-semibold truncate">{item.title}</p>
                            <p className="text-xs text-[#747C75] truncate">{item.summary}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleDeleteCuratedContent(item.id)}
                            aria-label={`Delete ${item.title}`}
                            className="min-h-[34px] px-2.5 rounded-lg border border-[#B44842]/40 text-[#B44842] text-xs font-semibold shrink-0"
                          >
                            Delete
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Tab: Channels, Email & Setup */}
            {tab === 'channels' && (() => {
              const publishPool = (overview?.opportunities || cloudOppsForSeasonal).filter(
                (o) => o.status === 'published'
              );
              const origin =
                typeof window !== 'undefined'
                  ? window.location.origin
                  : systemStatus?.appUrl || 'https://beyondtheclassroom.example.com';
              const waDigestText = formatWhatsappBroadcastDigest(
                publishPool,
                origin,
                socialHeadline.trim() || 'Beyond the Classroom — Verified Student Drops'
              );
              const xPostDraft = formatXBroadcastPost(
                publishPool,
                origin,
                socialHeadline.trim() || undefined
              );
              const waDirectUrl = channelForm.whatsapp_digits
                ? buildWhatsappDirectUrl(channelForm.whatsapp_digits, waDigestText)
                : '';
              const waShareUrl = buildWhatsappShareUrl(waDigestText);
              const xIntentUrl = buildXIntentUrl(xPostDraft);
              const xProfileUrl = resolveXProfileUrl(channelForm.x_url, channelForm.x_handle);

              return (
                <div className="space-y-6">
                  {/* Section A: Database, Hosting & Secret Diagnostics */}
                  <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#173D32] dark:text-[#D8C39E]">
                          <Server className="w-4 h-4" />
                          <span>Database, Resend &amp; Vercel Diagnostics</span>
                        </div>
                        <h2 className="font-display text-lg font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                          Live Backend, Cloud Firestore &amp; Environment Status
                        </h2>
                      </div>
                      <button
                        type="button"
                        onClick={() => void loadChannelsAndSystem()}
                        disabled={systemLoading}
                        className="min-h-[38px] px-4 rounded-xl border border-[#DFD7C8] dark:border-[#214036] text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${systemLoading ? 'animate-spin' : ''}`} />
                        <span>{systemLoading ? 'Checking...' : 'Re-Check Live Status'}</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                      <div className="rounded-xl border border-[#DFD7C8]/80 dark:border-[#214036] p-4 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                            Cloud Firestore
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md font-mono text-[10px] font-semibold ${
                              firestoreOnline
                                ? 'bg-[#DCE6DA] text-[#173D32] dark:bg-[#173128] dark:text-[#7FD1A7]'
                                : 'bg-[#B44842]/15 text-[#B44842] dark:text-[#E57D76]'
                            }`}
                          >
                            {firestoreOnline === null ? 'Probing...' : firestoreOnline ? 'Connected' : 'Check Auth / Rules'}
                          </span>
                        </div>
                        <p className="text-[#747C75] dark:text-[#A6B5AC] font-mono text-[11px] break-all">
                          Project: {systemStatus?.firebaseProjectId || 'red-air-wlxdt'}
                        </p>
                        <p className="text-[#747C75] dark:text-[#A6B5AC]">
                          Cloud Waitlist: <strong>{cloudData?.waitlist.length ?? 0}</strong> · Profiles:{' '}
                          <strong>{cloudData?.profiles.length ?? 0}</strong> · Newsletter:{' '}
                          <strong>{cloudData?.newsletter.length ?? 0}</strong>
                        </p>
                      </div>

                      <div className="rounded-xl border border-[#DFD7C8]/80 dark:border-[#214036] p-4 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                            Email Delivery ({systemStatus?.emailProvider === 'gmail' ? 'Gmail Free' : 'Resend'})
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md font-mono text-[10px] font-semibold ${
                              systemStatus?.emailServiceConfigured
                                ? systemStatus?.emailSandboxMode
                                  ? 'bg-[#F59E0B]/20 text-[#92400E] dark:text-[#FCD34D]'
                                  : 'bg-[#DCE6DA] text-[#173D32] dark:bg-[#173128] dark:text-[#7FD1A7]'
                                : 'bg-[#F59E0B]/20 text-[#92400E] dark:text-[#FCD34D]'
                            }`}
                          >
                            {!adminToken
                              ? 'Unlock Passcode'
                              : systemStatus?.emailProvider === 'gmail'
                                ? 'Gmail SMTP Ready'
                                : systemStatus?.emailServiceConfigured
                                  ? 'Resend Sandbox'
                                  : 'Missing Credentials'}
                          </span>
                        </div>
                        <p className="text-[#747C75] dark:text-[#A6B5AC] font-mono text-[11px] truncate">
                          From: {systemStatus?.fromEmail || 'Not configured yet'}
                        </p>
                        {systemStatus?.emailProvider === 'gmail' ? (
                          <p className="text-[11px] text-[#256D4E] dark:text-[#7FD1A7]">
                            Sends free to all student emails with zero domain purchase required.
                          </p>
                        ) : systemStatus?.emailSandboxMode ? (
                          <p className="text-[11px] text-[#92400E] dark:text-[#FCD34D]">
                            Resend sandbox only emails your own address. Add free <code>GMAIL_USER</code> + <code>GMAIL_APP_PASSWORD</code> in Secrets to email everyone free without buying a domain.
                          </p>
                        ) : null}
                      </div>

                      <div className="rounded-xl border border-[#DFD7C8]/80 dark:border-[#214036] p-4 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                            AI, Secrets &amp; Runtime
                          </span>
                          <span className="px-2 py-0.5 rounded-md font-mono text-[10px] font-semibold bg-[#F7EFE6] dark:bg-[#0B1A15]">
                            {systemStatus?.isVercel ? 'Vercel Runtime' : 'Express Server'}
                          </span>
                        </div>
                        <p className="text-[#747C75] dark:text-[#A6B5AC]">
                          GEMINI_API_KEY: <strong>{adminToken ? (systemStatus?.aiConfigured ? 'Set' : 'Missing') : '—'}</strong> · ADMIN_PASSCODE:{' '}
                          <strong>{adminToken ? (systemStatus?.adminPasscodeEnvConfigured ? 'Set' : 'Claimed/File') : '—'}</strong>
                        </p>
                        <p className="text-[#747C75] dark:text-[#A6B5AC]">
                          CRON_SECRET: <strong>{adminToken ? (systemStatus?.cronSecretConfigured ? 'Set' : 'Not set') : '—'}</strong> · Local Store Opps:{' '}
                          <strong>{systemStatus?.storeCounts.publishedOpportunities ?? publishPool.length}</strong>
                        </p>
                      </div>
                    </div>

                    <div className="rounded-xl border border-[#256D4E]/25 bg-[#DCE6DA]/40 dark:bg-[#173128]/70 p-3.5 text-xs text-[#242A26] dark:text-[#D8C39E] space-y-1">
                      <p className="font-semibold">Quick Deployment &amp; Secrets Checklist (Vercel &amp; Firebase)</p>
                      <p className="text-[11px] text-[#52525B] dark:text-[#A6B5AC]">
                        1) For free emails to all students with NO domain purchase: add <code>GMAIL_USER</code> + <code>GMAIL_APP_PASSWORD</code> (plus <code>GEMINI_API_KEY</code>, <code>ADMIN_PASSCODE</code>, <code>ADMIN_SESSION_SECRET</code>, <code>APP_URL</code>) in AI Studio Secrets &amp; Vercel Environment Variables.
                        {' '}2) In Firebase Console → Authentication → Settings → Authorized domains, add your <code>*.vercel.app</code> domain so Admin Google Sign-In works everywhere.
                      </p>
                    </div>
                  </div>

                  {/* Section B & C: Test Email + WhatsApp & X Settings */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    <form
                      onSubmit={handleSendTestEmail}
                      className="lg:col-span-5 rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 space-y-3"
                    >
                      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#173D32] dark:text-[#D8C39E]">
                        <Mail className="w-4 h-4" />
                        <span>Send Live Test Email</span>
                      </div>
                      <p className="text-xs text-[#747C75] dark:text-[#A6B5AC]">
                        Tests your active sender (Free <code>GMAIL_USER</code> + <code>GMAIL_APP_PASSWORD</code> or <code>RESEND_API_KEY</code>).
                      </p>
                      <input
                        type="email"
                        required
                        value={testEmailTo}
                        onChange={(e) => setTestEmailTo(e.target.value)}
                        placeholder="Recipient email (e.g. your own Gmail)"
                        className="w-full min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                      />
                      {!adminToken && (
                        <p className="text-[11px] text-[#B44842] dark:text-[#E57D76]">
                          Sign in with your Moderator Passcode as well to trigger server-side test emails.
                        </p>
                      )}
                      {testEmailResult && (
                        <div
                          className={`rounded-xl border p-3 text-xs ${
                            testEmailResult.ok
                              ? 'border-[#256D4E]/30 bg-[#DCE6DA]/60 text-[#173D32] dark:bg-[#173128] dark:text-[#7FD1A7]'
                              : 'border-[#B44842]/30 bg-[#B44842]/10 text-[#B44842] dark:text-[#E57D76]'
                          }`}
                        >
                          {testEmailResult.text}
                        </div>
                      )}
                      <button
                        type="submit"
                        disabled={testEmailBusy || !adminToken}
                        className="w-full min-h-[42px] rounded-xl bg-[#173D32] dark:bg-[#D8C39E] text-[#F7EFE6] dark:text-[#102C25] text-xs font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50"
                      >
                        {testEmailBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                        <span>{testEmailBusy ? 'Sending Test...' : 'Send Test Email'}</span>
                      </button>
                    </form>

                    <form
                      onSubmit={handleSaveChannels}
                      className="lg:col-span-7 rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 space-y-3"
                    >
                      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#173D32] dark:text-[#D8C39E]">
                        <Radio className="w-4 h-4" />
                        <span>Official WhatsApp &amp; X Channel Settings</span>
                      </div>
                      <p className="text-xs text-[#747C75] dark:text-[#A6B5AC]">
                        Displayed across Alerts, Waitlist Confirmations, Contribute, Footer, and Opportunity Share buttons. Syncs to both Backend and Cloud Firestore.
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-[#747C75]">
                            WhatsApp Number (Digits with country code)
                          </label>
                          <input
                            type="text"
                            value={channelForm.whatsapp_digits}
                            onChange={(e) =>
                              setChannelForm((p) => ({
                                ...p,
                                whatsapp_digits: e.target.value.replace(/\D/g, ''),
                              }))
                            }
                            placeholder="2348012345678"
                            className="w-full min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs font-mono"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-[#747C75]">
                            WhatsApp Channel / Broadcast Link
                          </label>
                          <input
                            type="url"
                            value={channelForm.whatsapp_channel_url}
                            onChange={(e) =>
                              setChannelForm((p) => ({ ...p, whatsapp_channel_url: e.target.value }))
                            }
                            placeholder="https://whatsapp.com/channel/..."
                            className="w-full min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-[#747C75]">
                            X (Twitter) Handle
                          </label>
                          <input
                            type="text"
                            value={channelForm.x_handle}
                            onChange={(e) =>
                              setChannelForm((p) => ({ ...p, x_handle: e.target.value }))
                            }
                            placeholder="@beyondclassroom"
                            className="w-full min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-[#747C75]">
                            X Profile URL (Optional override)
                          </label>
                          <input
                            type="url"
                            value={channelForm.x_url}
                            onChange={(e) =>
                              setChannelForm((p) => ({ ...p, x_url: e.target.value }))
                            }
                            placeholder="https://x.com/beyondclassroom"
                            className="w-full min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                          />
                        </div>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-[#747C75]">
                          Community Tagline
                        </label>
                        <input
                          type="text"
                          value={channelForm.community_tagline}
                          onChange={(e) =>
                            setChannelForm((p) => ({ ...p, community_tagline: e.target.value }))
                          }
                          placeholder="Instant student drops on WhatsApp & X..."
                          className="w-full min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={channelBusy}
                        className="w-full min-h-[42px] rounded-xl bg-[#256D4E] text-white text-xs font-semibold"
                      >
                        {channelBusy ? 'Saving Channel Config...' : 'Save WhatsApp & X Settings'}
                      </button>
                    </form>
                  </div>

                  {/* Section D: WhatsApp & X Dispatch Composer */}
                  <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#173D32] dark:text-[#D8C39E]">
                          <MessageCircle className="w-4 h-4" />
                          <span>WhatsApp &amp; X Opportunity Dispatch Studio</span>
                        </div>
                        <h3 className="font-display text-base font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                          Auto-Formatted Drops from Your {publishPool.length} Live Opportunities
                        </h3>
                      </div>
                      <input
                        type="text"
                        value={socialHeadline}
                        onChange={(e) => setSocialHeadline(e.target.value)}
                        placeholder="Custom broadcast header..."
                        className="min-h-[38px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs sm:w-64"
                      />
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      <div className="rounded-xl border border-[#DFD7C8]/80 dark:border-[#214036] p-4 space-y-3">
                        <p className="text-xs font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                          WhatsApp Broadcast Digest (Top 5 Live Listings)
                        </p>
                        <pre className="whitespace-pre-wrap text-[11px] font-sans rounded-xl bg-[#F7EFE6]/60 dark:bg-[#0B1A15] p-3 border border-[#DFD7C8]/60 dark:border-[#214036] max-h-56 overflow-y-auto">
                          {waDigestText}
                        </pre>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              if (navigator.clipboard) {
                                await navigator.clipboard.writeText(waDigestText);
                                setWaCopyFeedback(true);
                                window.setTimeout(() => setWaCopyFeedback(false), 2000);
                              }
                            }}
                            className="min-h-[36px] px-3 rounded-xl border border-[#DFD7C8] dark:border-[#214036] text-xs font-semibold inline-flex items-center gap-1.5"
                          >
                            <Copy className="w-3.5 h-3.5" />
                            <span>{waCopyFeedback ? 'Copied!' : 'Copy Digest'}</span>
                          </button>
                          <a
                            href={waShareUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[36px] px-3.5 rounded-xl bg-[#1E7A4C] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>Open in WhatsApp</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                          {waDirectUrl && (
                            <a
                              href={waDirectUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[36px] px-3.5 rounded-xl border border-[#1E7A4C]/40 text-[#1E7A4C] dark:text-[#7FD1A7] text-xs font-semibold inline-flex items-center gap-1.5"
                            >
                              <span>Send to My WhatsApp</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      </div>

                      <div className="rounded-xl border border-[#DFD7C8]/80 dark:border-[#214036] p-4 space-y-3 flex flex-col justify-between">
                        <div className="space-y-3">
                          <p className="text-xs font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                            X (Twitter) Post Draft
                          </p>
                          <pre className="whitespace-pre-wrap text-xs font-sans rounded-xl bg-[#F7EFE6]/60 dark:bg-[#0B1A15] p-3 border border-[#DFD7C8]/60 dark:border-[#214036]">
                            {xPostDraft}
                          </pre>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              if (navigator.clipboard) {
                                await navigator.clipboard.writeText(xPostDraft);
                                setXCopyFeedback(true);
                                window.setTimeout(() => setXCopyFeedback(false), 2000);
                              }
                            }}
                            className="min-h-[36px] px-3 rounded-xl border border-[#DFD7C8] dark:border-[#214036] text-xs font-semibold inline-flex items-center gap-1.5"
                          >
                            <Copy className="w-3.5 h-3.5" />
                            <span>{xCopyFeedback ? 'Copied!' : 'Copy X Post'}</span>
                          </button>
                          <a
                            href={xIntentUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[36px] px-3.5 rounded-xl bg-[#242A26] text-white dark:bg-[#F4EFE7] dark:text-[#102C25] text-xs font-semibold inline-flex items-center gap-1.5"
                          >
                            <span>Post on X</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                          {xProfileUrl && (
                            <a
                              href={xProfileUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[36px] px-3.5 rounded-xl border border-[#DFD7C8] dark:border-[#214036] text-xs font-semibold inline-flex items-center gap-1.5"
                            >
                              <span>Open {channelForm.x_handle || 'X Profile'}</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        ) : (
          <div className="h-48 rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5]/60 animate-pulse" />
        )}
      </div>
    </AppShell>
  );
};
