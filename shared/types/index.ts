export type MetroLine = 'pink' | 'purple' | 'aqua';

export type OperationalStatus = 'operational' | 'delayed' | 'closed' | 'maintenance';

export type PinkLineStationStatus = 'operational' | 'skipped' | 'unverified';

export type SupportedLanguage = 'en' | 'mr' | 'hi';

export interface Station {
  id: string;
  name: string;
  marathiName?: string;
  line: MetroLine;
  status: OperationalStatus;
  isInterchange: boolean;
  facilities: string[];
  lastUpdated: string;
}

export interface PinkLineStationNames {
  en: string;
  mr: string;
  hi: string;
}

export interface PinkLineStation {
  id: string;
  code: string;
  sequence: number;
  names: PinkLineStationNames;
  status: PinkLineStationStatus;
  isInterchange: boolean;
  interchangeLines: MetroLine[];
  verifiedAlternativeNotes: string | null;
  lastVerifiedAt: string;
  source: string;
}

export interface StationsDatasetResponse {
  line: 'pink';
  lineName: string;
  corridor: string;
  isLiveTelemetry: false;
  disclaimer: string;
  lastVerifiedAt: string;
  source: string;
  count: number;
  totalStations: number;
  stations: PinkLineStation[];
}

export type TargetInterchangeLine = 'purple' | 'aqua';

export type VerificationStatus = 'verified' | 'unverified';

export interface LocalizedText {
  en: string;
  mr: string;
  hi: string;
}

export type InterchangeStepType =
  | 'paid_area_exit'
  | 'footover_bridge'
  | 'security_reentry'
  | 'ticketing'
  | 'platform_connectivity';

export interface InterchangeTicketing {
  separateTicketRequired: true;
  paidAreaContinuous: false;
  qrRule: LocalizedText;
  ncmcRule: LocalizedText;
}

export interface ConnectingLineInfo {
  line: TargetInterchangeLine;
  lineNumber: number;
  name: LocalizedText;
  corridor: LocalizedText;
  operator: string;
  stationLevel: 'underground' | 'elevated' | 'at_grade';
  platformDetailsStatus: VerificationStatus;
  guidance: LocalizedText;
}

export interface DistrictCourtStep {
  order: number;
  id: string;
  type: InterchangeStepType;
  title: LocalizedText;
  instruction: LocalizedText;
  applicableLines: TargetInterchangeLine[];
  estimatedMinutes?: number;
  approxDistanceMeters?: number;
  landmark?: LocalizedText;
  verificationStatus: VerificationStatus;
  accessibility: {
    status: VerificationStatus;
    note: LocalizedText;
  };
}

export interface AccessibilitySummaryItem {
  id: string;
  status: VerificationStatus;
  description: LocalizedText;
}

export interface DistrictCourtInterchangeResponse {
  id: 'district-court';
  stationId: 'pmr-23';
  stationCode: 'PMR-23';
  stationNames: LocalizedText;
  fromLine: 'pink';
  toLines: TargetInterchangeLine[];
  selectedTargetLine?: TargetInterchangeLine;
  estimatedTotalWalkMinutes: number;
  bridgeDistanceMeters: 150;
  requiresPaidAreaExit: true;
  requiresSecurityReentry: true;
  isLiveTelemetry: false;
  ticketing: InterchangeTicketing;
  connectingLines: ConnectingLineInfo[];
  steps: DistrictCourtStep[];
  accessibilitySummary: AccessibilitySummaryItem[];
  unverifiedItems: string[];
  disclaimer: LocalizedText;
  lastVerifiedAt: string;
  source: string;
}

export interface InterchangeStep {
  order: number;
  instruction: string;
  landmark?: string;
  accessibilityNote?: string;
}

export interface InterchangeGuide {
  id: string;
  stationId: string;
  stationName: string;
  fromLine: MetroLine;
  toLine: MetroLine;
  estimatedWalkMinutes: number;
  steps: InterchangeStep[];
}

export interface ShuttleRoute {
  id: string;
  routeNumber: string;
  name: string;
  originStationId: string;
  destinations: string[];
  frequencyMinutes?: number;
  firstBusTime?: string;
  lastBusTime?: string;
  fareInr?: number;
  status: OperationalStatus;
}

export interface FareRequest {
  origin: string;
  destination: string;
  distanceKm: number;
  isNightTariff?: boolean;
  waitingMinutes?: number;
}

export interface FareBreakdown {
  baseFareInr: number;
  distanceChargeInr: number;
  nightSurchargeInr: number;
  waitingChargeInr: number;
  totalFareInr: number;
  currency: 'INR';
  tariffSource: string;
}

export interface FareCalculateRequest {
  distanceKm: number;
  quotedFareInr?: number;
  isNight?: boolean;
  luggageItems?: number;
}

export interface FareComparison {
  quotedFareInr: number;
  differenceInr: number;
  overchargePercentage: number;
  isOvercharged: boolean;
}

export interface AutoFareTariffMeta {
  effectiveFrom: string;
  source: string;
  nightWindow: string;
}

export interface AutoFareResult {
  distanceKm: number;
  baseFareInr: number;
  additionalDistanceKm: number;
  distanceFareInr: number;
  nightSurchargeInr: number;
  luggageFeeInr: number;
  totalEstimatedFareInr: number;
  comparison: FareComparison | null;
  currency: 'INR';
  isNight: boolean;
  luggageItems: number;
  tariff: AutoFareTariffMeta;
  disclaimer: string;
}

export type CommuterIntent =
  | 'station_status'
  | 'interchange'
  | 'shuttle'
  | 'fare_check'
  | 'complaint'
  | 'general';

export interface GeminiIntentResponse {
  intent: CommuterIntent;
  language: SupportedLanguage;
  reply: string;
  actionCard?: {
    type: CommuterIntent;
    title: string;
    payload?: Record<string, unknown>;
  };
  confidence?: number;
}

export type ComplaintCategory =
  | 'auto_fare'
  | 'station_facility'
  | 'shuttle_service'
  | 'safety'
  | 'other';

export type ComplaintLanguage = 'en' | 'mr';

export type ComplaintDraftCategory = 'auto_fare' | 'shuttle_service';

export interface ComplaintDraftRequest {
  category: ComplaintDraftCategory;
  language: ComplaintLanguage;
  quotedFareInr?: number;
  estimatedFareInr?: number;
  distanceKm?: number;
  vehiclePlate?: string;
  routeNumber?: string;
  incidentLocation?: string;
  incidentTimestamp?: string;
  notes?: string;
}

export interface ComplaintDraftResponse {
  authority: string;
  language: ComplaintLanguage;
  subject: string;
  body: string;
  fullText: string;
  generatedAt: string;
}

export interface ComplaintDraft {
  id?: string;
  category: ComplaintCategory;
  authority: string;
  subject: string;
  body: string;
  language: SupportedLanguage;
  incidentLocation?: string;
  incidentTimestamp?: string;
}
