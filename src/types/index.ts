export type RoleLevel = 'admin' | 'user';
export type UserRole = 'ADMIN' | 'ACCOUNTING' | 'IT' | 'HR' | 'SALES_OPERATIONS' | 'admin' | 'user';

export interface UserProfile {
  id: string;
  username?: string;
  password?: string;
  name: string;
  nameTh: string;
  email: string;
  role: UserRole;
  roleLevel?: RoleLevel;
  department: string;
  departmentTh: string;
  position: string;
  employeeId: string;
  avatar: string;
  workstationHostname?: string;
  assignedVlan?: string;
  localIp?: string;
  ssoProvider?: 'EntraID' | 'GoogleWorkspace' | 'LocalAD' | 'DirectAuth';
  createdAt?: string;
}

export const isAdminUser = (user?: UserProfile | null): boolean => {
  if (!user) return false;
  const r = (user.role || '').toLowerCase();
  return r === 'admin' || user.roleLevel === 'admin';
};

export const getUserRoleLevel = (user?: UserProfile | null): RoleLevel => {
  return isAdminUser(user) ? 'admin' : 'user';
};

export type AppCategory = 
  | 'all'
  | 'accounting' 
  | 'boi' 
  | 'it' 
  | 'external';

export type AppStatus = 'online' | 'maintenance' | 'restricted';
export type AppLaunchType = 'web' | 'intranet' | 'remote_rdp' | 'cloud';

export interface EnterpriseApp {
  id: string;
  name: string;
  nameTh: string;
  category: Exclude<AppCategory, 'all'>;
  description: string;
  descriptionTh: string;
  iconName: string;
  customIconUrl?: string;
  icon?: string;
  badge?: string;
  url: string;
  allowedRoles: UserRole[];
  status: AppStatus;
  launchType: AppLaunchType;
  isFrequent?: boolean;
  version?: string;
  internalPort?: string;
  serverHost?: string;
  documentationUrl?: string;
}

export interface NetworkAdapterInfo {
  name: string;
  ip: string;
  isPhysical: boolean;
  mac?: string;
}

export interface DeviceHardwareSpecs {
  deviceName: string;
  domainSuffix?: string;
  processor: string;
  installedRam: string;
  graphicsCard: string;
  storage: string;
  deviceId: string;
  productId: string;
  systemType: string;
  penAndTouch: string;
}

export interface ClientMachineInfo {
  hostname: string;
  deviceName?: string;
  localIp: string;
  publicIp: string;
  gatewayIp: string;
  dnsServer: string;
  domainName: string;
  vlan: string;
  osName: string;
  osVersion: string;
  browserName: string;
  browserVersion: string;
  screenResolution: string;
  networkType: string;
  downlinkSpeed: string;
  latencyMs: number;
  detectedAt: string;
  detectionMethod: 'WebRTC & Backend Intranet Forwarder' | 'Intranet Agent Simulation' | 'Host OS Live Detection' | string;
  isRealLocalhost?: boolean;
  realHostname?: string;
  realLocalIp?: string;
  corporateHostname?: string;
  corporateLocalIp?: string;
  networkAdapters?: NetworkAdapterInfo[];
  displayMode?: 'real' | 'corporate';
  deviceSpecs?: DeviceHardwareSpecs;
  showFqdn?: boolean;
}

export interface SystemServiceHealth {
  id: string;
  name: string;
  category: string;
  status: 'online' | 'degraded' | 'maintenance';
  latency: number;
  uptime: string;
  host: string;
}

export interface CorporateAnnouncement {
  id: string;
  title: string;
  titleEn: string;
  summary: string;
  date: string;
  tag: 'IT Maintenance' | 'HR Policy' | 'General' | 'Tax Deadline' | 'Policy' | string;
  priority: 'normal' | 'high' | 'urgent';
  author: string;
  read?: boolean;
  updatedAt?: number | string;
  createdAt?: string;
}

export interface AccessLogEntry {
  id: string;
  appId?: string;
  appName: string;
  appTh?: string;
  category?: string;
  timestamp: string | number;
  formattedTime?: string;
  user?: string;
  status: string;
  url?: string;
  iconName?: string;
  clientIp?: string;
}

export interface ActivityLogItem {
  id: string;
  appId?: string;
  appName: string;
  appNameTh?: string;
  appUrl?: string;
  category?: string;
  deviceId?: string;
  clientIp?: string;
  workstationHostname?: string;
  userName?: string;
  userRole?: string;
  timestamp: number;
  timeFormatted?: string;
  status: 'online' | 'success' | 'redirected' | 'launched';
  action?: string;
}

export interface PortalDataSyncResponse {
  apps: EnterpriseApp[];
  announcements: CorporateAnnouncement[];
  activityLogs: ActivityLogItem[];
  latestAnnouncementId: string;
  latestAnnouncementUpdatedAt: number;
  lastAnnouncementAction?: 'create' | 'update' | 'delete' | 'init';
  serverTime: number;
  lastModified?: number;
  version: number;
  vendorContacts?: VendorContact[];
  affiliates?: AffiliateCompany[];
  airConditioners?: AirConditionerAsset[];
  companyHolidays?: CompanyHoliday[];
  deletedAppIds?: string[];
}

export interface HelpdeskTicket {
  id: string;
  subject: string;
  category: string;
  priority: 'Low' | 'Medium' | 'High' | 'Critical';
  status: 'Pending' | 'In Progress' | 'Resolved';
  reportedBy: string;
  workstation: string;
  createdAt: string;
  description: string;
}

export interface RoomBooking {
  id: string;
  roomName: string;
  capacity: number;
  date: string;
  timeSlot: string;
  title: string;
  bookedBy: string;
  department: string;
}

export type VendorCategory = 
  | 'accounting' 
  | 'boi' 
  | 'it' 
  | 'isp' 
  | 'facility' 
  | 'other';

export type QuotationStatus = 'pending' | 'approved' | 'completed' | 'rejected';

export interface VendorQuotation {
  id: string;
  quotationNo?: string;
  title: string;
  amount?: number;
  issueDate: string;
  validUntil?: string;
  status: QuotationStatus;
  fileUrl?: string;
  fileName?: string;
  fileMimeType?: string;
  externalUrl?: string;
  notes?: string;
  isLocalOnly?: boolean;
  updatedAt: string;
}

export interface VendorContact {
  id: string;
  name: string;
  nameEn?: string;
  category: VendorCategory;
  serviceDescription: string;
  contactPerson?: string;
  taxId?: string;
  phone: string;
  phoneSecondary?: string;
  email?: string;
  lineId?: string;
  website?: string;
  address?: string;
  mapUrl?: string;
  operatingHours?: string;
  contractNumber?: string;
  notes?: string;
  isHotline24h?: boolean;
  updatedAt?: string;
  quotations?: VendorQuotation[];
}

export interface AffiliateCompany {
  id: string;
  nameTh: string;
  nameEn: string;
  shortCode?: string;
  businessTypeTh: string;
  businessTypeEn: string;
  taxId: string;
  phone: string;
  email?: string;
  website?: string;
  addressTh: string;
  addressEn?: string;
  mapUrl?: string;
  operatingHours?: string;
  isHeadquarters?: boolean;
  notes?: string;
  updatedAt?: string;
}

export type AirConditionerStatus = 'completed' | 'scheduled' | 'upcoming';

export interface AirConditionerAsset {
  id: string;
  floor: string;
  floorEn: string;
  company: string;
  roomTh: string;
  roomEn: string;
  unitCount: number;
  typeAndBtuTh: string;
  typeAndBtuEn: string;
  status: AirConditionerStatus;
  statusLabelTh: string;
  statusLabelEn: string;
  serviceDateTh: string;
  serviceDateEn: string;
  scheduledDateIso?: string; // YYYY-MM-DD for calendar sync & 1-2 day advance reminder
  quotationRef?: string;
  notes?: string;
  updatedAt?: string;
}

export interface AirConditionerChecklistStep {
  step: number;
  titleTh: string;
  titleEn: string;
  descriptionTh: string;
  descriptionEn: string;
}

export interface CompanyHoliday {
  id: string;
  year: number;
  month: number; // 1-12
  date: number; // 1-31
  occasionTh: string;
  occasionEn: string;
  isCustom?: boolean;
  isPinnedCustom?: boolean;
  updatedAt?: string;
}

export type NavTab = 
  | 'dashboard' 
  | 'affiliates' 
  | 'vendor-contact'
  | 'calendar' 
  | 'air-conditioners'
  | 'announcements';
