import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type { EnterpriseApp, CorporateAnnouncement, ActivityLogItem, PortalDataSyncResponse, VendorContact, VendorQuotation, AffiliateCompany, AirConditionerAsset, CompanyHoliday } from '../types/index.ts';
import { ENTERPRISE_APPS, CORPORATE_ANNOUNCEMENTS } from '../data/portalData.ts';
import { INITIAL_VENDOR_CONTACTS } from '../data/vendorData.ts';
import { INITIAL_AFFILIATES } from '../data/affiliatesData.ts';
import { AIR_CONDITIONER_ASSETS } from '../data/airConditionerData.ts';
import { getDefaultCompanyHolidays } from '../data/calendar2026Data.ts';
import { resolveAppIcon } from '../utils/iconResolver.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const getStoragePath = () => {
  const cwdPath = path.resolve(process.cwd(), 'central-portal-store.json');
  if (fs.existsSync(cwdPath)) return cwdPath;
  const relPath = path.resolve(__dirname, '../../central-portal-store.json');
  if (fs.existsSync(relPath)) return relPath;
  return cwdPath;
};
const STORAGE_FILE = getStoragePath();

const getAffiliatesStoragePath = () => {
  const cwdDir = path.resolve(process.cwd(), 'data');
  if (!fs.existsSync(cwdDir)) {
    try { fs.mkdirSync(cwdDir, { recursive: true }); } catch {}
  }
  return path.resolve(cwdDir, 'affiliates.json');
};
const AFFILIATES_FILE = getAffiliatesStoragePath();

export interface CentralStoreSchema {
  version: number;
  adminPin: string;
  latestAnnouncementId: string;
  latestAnnouncementUpdatedAt: number;
  lastAnnouncementAction?: 'create' | 'update' | 'delete' | 'init';
  apps: EnterpriseApp[];
  deletedAppIds?: string[];
  announcements: CorporateAnnouncement[];
  vendorContacts: VendorContact[];
  airConditioners?: AirConditionerAsset[];
  companyHolidays?: CompanyHoliday[];
  activityLogs: ActivityLogItem[];
  lastModified: number;
}

// Initial seed activity logs reflecting realistic corporate LAN access
const INITIAL_ACTIVITY_LOGS: ActivityLogItem[] = [
  {
    id: 'log-seed-1',
    appId: 'app-express',
    appName: 'Express Accounting',
    appNameTh: 'ระบบบัญชี Express for Windows',
    appUrl: 'rdp://192.168.20.10:3389',
    category: 'accounting',
    clientIp: '192.168.20.12',
    workstationHostname: 'QS-BKK-ACC-PC03',
    userName: 'Suda Pornpitak',
    userRole: 'user',
    timestamp: Date.now() - 1000 * 60 * 12, // 12 mins ago
    status: 'online',
    action: 'Launched RDP Session'
  },
  {
    id: 'log-seed-2',
    appId: 'app-protrack',
    appName: 'ProTrack System',
    appNameTh: 'ระบบบริหารและติดตามความคืบหน้างาน ProTrack',
    appUrl: 'https://protrack.qisheng.internal',
    category: 'it',
    clientIp: '192.168.10.45',
    workstationHostname: 'QISHENG-022',
    userName: 'Paramed Cherdchoo',
    userRole: 'admin',
    timestamp: Date.now() - 1000 * 60 * 28, // 28 mins ago
    status: 'online',
    action: 'Opened Dashboard'
  },
  {
    id: 'log-seed-3',
    appId: 'app-etax',
    appName: 'e-Tax Invoice & e-Receipt Portal',
    appNameTh: 'ระบบใบกำกับภาษีอิเล็กทรอนิกส์ (e-Tax)',
    appUrl: 'https://etax.rd.go.th',
    category: 'accounting',
    clientIp: '192.168.20.14',
    workstationHostname: 'QS-BKK-ACC-PC05',
    userName: 'Accounting Staff',
    userRole: 'user',
    timestamp: Date.now() - 1000 * 60 * 55, // 55 mins ago
    status: 'online',
    action: 'Tax Certificate Verify'
  },
  {
    id: 'log-seed-4',
    appId: 'app-mikrotik',
    appName: 'MikroTik CCR2004 Core Router',
    appNameTh: 'เราเตอร์เครือข่ายหลักและไฟร์วอลล์ MikroTik',
    appUrl: 'https://192.168.1.1',
    category: 'it',
    clientIp: '192.168.10.46',
    workstationHostname: 'QS-BKK-IT-NB04',
    userName: 'Somchai Vijitsilp',
    userRole: 'admin',
    timestamp: Date.now() - 1000 * 60 * 90, // 1.5 hours ago
    status: 'online',
    action: 'RouterOS Traffic Check'
  }
];

class CentralStoreManager {
  private store: CentralStoreSchema;
  private affiliates: AffiliateCompany[] = [];
  private isLoaded: boolean = false;

  constructor() {
    this.store = this.getDefaultStore();
    this.loadStore();
  }

  private getDefaultStore(): CentralStoreSchema {
    const now = Date.now();
    const seededAnnouncements = CORPORATE_ANNOUNCEMENTS.map((a, idx) => ({
      ...a,
      updatedAt: now - (idx * 3600000)
    }));

    return {
      version: 1,
      adminPin: '1111',
      latestAnnouncementId: seededAnnouncements[0]?.id || 'ann-welcome',
      latestAnnouncementUpdatedAt: seededAnnouncements[0]?.updatedAt || now,
      apps: [...ENTERPRISE_APPS],
      deletedAppIds: [],
      announcements: seededAnnouncements,
      vendorContacts: [...INITIAL_VENDOR_CONTACTS],
      airConditioners: [...AIR_CONDITIONER_ASSETS],
      companyHolidays: getDefaultCompanyHolidays(),
      activityLogs: [...INITIAL_ACTIVITY_LOGS],
      lastModified: now
    };
  }

  private loadStore() {
    try {
      if (fs.existsSync(STORAGE_FILE)) {
        const raw = fs.readFileSync(STORAGE_FILE, 'utf-8');
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.apps) && Array.isArray(parsed.announcements)) {
          const deletedAppIds: string[] = Array.isArray(parsed.deletedAppIds) ? parsed.deletedAppIds : [];
          const deletedSet = new Set<string>(deletedAppIds);

          const existingAppIds = new Set(parsed.apps.map((a: any) => a.id));
          // Only add missing defaults if they were never deleted by the user
          const missingAppDefaults = ENTERPRISE_APPS.filter(a => !existingAppIds.has(a.id) && !deletedSet.has(a.id));
          const allMergedApps = [...parsed.apps, ...missingAppDefaults]
            .filter(a => !deletedSet.has(a.id))
            .map(a => {
              const resolved = resolveAppIcon(a);
              const clean = {
                ...a,
                iconName: resolved.iconName,
                customIconUrl: resolved.customIconUrl,
                icon: resolved.icon
              };
              if (!resolved.isCustom) {
                delete (clean as any).customIconUrl;
              }
              return clean;
            });

          this.store = {
            version: parsed.version || 1,
            adminPin: parsed.adminPin || '1111',
            latestAnnouncementId: parsed.latestAnnouncementId !== undefined ? parsed.latestAnnouncementId : (parsed.announcements[0]?.id || ''),
            latestAnnouncementUpdatedAt: parsed.latestAnnouncementUpdatedAt || (parsed.announcements[0]?.updatedAt || Date.now()),
            lastAnnouncementAction: parsed.lastAnnouncementAction || 'init',
            apps: allMergedApps,
            deletedAppIds: Array.from(deletedSet),
            announcements: parsed.announcements,
            vendorContacts: Array.isArray(parsed.vendorContacts) ? parsed.vendorContacts : [...INITIAL_VENDOR_CONTACTS],
            airConditioners: Array.isArray(parsed.airConditioners) && parsed.airConditioners.length > 0
              ? parsed.airConditioners.map((item: AirConditionerAsset) => {
                  const def = AIR_CONDITIONER_ASSETS.find(d => d.id === item.id);
                  if (!item.scheduledDateIso && def?.scheduledDateIso) {
                    return { ...item, scheduledDateIso: def.scheduledDateIso };
                  }
                  return item;
                })
              : [...AIR_CONDITIONER_ASSETS],
            companyHolidays: Array.isArray(parsed.companyHolidays)
              ? parsed.companyHolidays
              : getDefaultCompanyHolidays(),
            activityLogs: Array.isArray(parsed.activityLogs) ? parsed.activityLogs : [...INITIAL_ACTIVITY_LOGS],
            lastModified: parsed.lastModified || Date.now()
          };
          this.affiliates = this.loadAffiliates();
          this.isLoaded = true;
          return;
        }
      }
    } catch (err) {
      console.warn('[CentralStore] Failed to load central store from disk, falling back to defaults:', err);
    }
    this.affiliates = this.loadAffiliates();
    this.store = this.getDefaultStore();
    this.persistStore();
    this.isLoaded = true;
  }

  private loadAffiliates(): AffiliateCompany[] {
    try {
      if (fs.existsSync(AFFILIATES_FILE)) {
        const raw = fs.readFileSync(AFFILIATES_FILE, 'utf-8');
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch (err) {
      console.warn('[CentralStore] Failed to read affiliates file, falling back to defaults:', err);
    }
    this.persistAffiliates(INITIAL_AFFILIATES);
    return [...INITIAL_AFFILIATES];
  }

  private persistAffiliates(affiliates: AffiliateCompany[]): void {
    try {
      const dir = path.dirname(AFFILIATES_FILE);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(AFFILIATES_FILE, JSON.stringify(affiliates, null, 2), 'utf-8');
    } catch (err) {
      console.error('[CentralStore] Failed to persist affiliates to file:', err);
    }
  }

  private persistStore() {
    try {
      this.store.lastModified = Date.now();
      fs.writeFileSync(STORAGE_FILE, JSON.stringify(this.store, null, 2), 'utf-8');
    } catch (err) {
      console.error('[CentralStore] Failed to save store to file:', err);
    }
  }

  public getPortalData(clientIp?: string, clientHost?: string, deviceId?: string): PortalDataSyncResponse {
    let clientLogs: ActivityLogItem[] = [];
    if (deviceId || clientIp || clientHost) {
      const normDeviceId = (deviceId || '').trim();
      const normIp = (clientIp || '').trim().toLowerCase();
      const normHost = (clientHost || '').trim().toLowerCase();

      clientLogs = this.store.activityLogs.filter((log) => {
        const logDeviceId = (log.deviceId || '').trim();
        if (normDeviceId && logDeviceId) {
          return logDeviceId === normDeviceId;
        }
        if (normIp && log.clientIp && log.clientIp.trim().toLowerCase() === normIp) return true;
        if (normHost && log.workstationHostname && log.workstationHostname.trim().toLowerCase() === normHost) return true;
        return false;
      }).slice(0, 20);
    }

    return {
      apps: this.store.apps,
      deletedAppIds: this.store.deletedAppIds || [],
      announcements: this.store.announcements,
      vendorContacts: this.store.vendorContacts,
      affiliates: this.getAffiliates(),
      airConditioners: this.getAirConditioners(),
      companyHolidays: this.getCompanyHolidays(),
      activityLogs: clientLogs,
      latestAnnouncementId: this.store.latestAnnouncementId,
      latestAnnouncementUpdatedAt: this.store.latestAnnouncementUpdatedAt,
      lastAnnouncementAction: this.store.lastAnnouncementAction || 'init',
      serverTime: Date.now(),
      lastModified: this.store.lastModified,
      version: this.store.version
    };
  }

  public getApps(): EnterpriseApp[] {
    return this.store.apps;
  }

  public addApp(app: EnterpriseApp): EnterpriseApp {
    if (this.store.deletedAppIds) {
      this.store.deletedAppIds = this.store.deletedAppIds.filter(id => id !== app.id);
    }
    const resolved = resolveAppIcon(app);
    const cleanApp: EnterpriseApp = {
      ...app,
      iconName: resolved.iconName,
      customIconUrl: resolved.customIconUrl,
      icon: resolved.icon
    };
    if (!resolved.isCustom) {
      delete (cleanApp as any).customIconUrl;
    }
    const existingIdx = this.store.apps.findIndex(a => a.id === app.id);
    if (existingIdx >= 0) {
      this.store.apps[existingIdx] = cleanApp;
    } else {
      this.store.apps.unshift(cleanApp);
    }
    this.store.version += 1;
    this.persistStore();
    return cleanApp;
  }

  public updateApp(app: EnterpriseApp): EnterpriseApp | null {
    if (this.store.deletedAppIds) {
      this.store.deletedAppIds = this.store.deletedAppIds.filter(id => id !== app.id);
    }
    const idx = this.store.apps.findIndex(a => a.id === app.id);
    if (idx === -1) {
      return this.addApp(app);
    }
    const existing = this.store.apps[idx];
    const resolved = resolveAppIcon(app);

    const updatedApp: EnterpriseApp = {
      ...existing,
      ...app,
      iconName: resolved.iconName,
      customIconUrl: resolved.customIconUrl,
      icon: resolved.icon
    };

    if (!resolved.isCustom) {
      delete (updatedApp as any).customIconUrl;
    }

    this.store.apps[idx] = updatedApp;
    this.store.version += 1;
    this.persistStore();
    return this.store.apps[idx];
  }

  public deleteApp(appId: string): boolean {
    if (!this.store.deletedAppIds) {
      this.store.deletedAppIds = [];
    }
    if (!this.store.deletedAppIds.includes(appId)) {
      this.store.deletedAppIds.push(appId);
    }
    const initialLen = this.store.apps.length;
    this.store.apps = this.store.apps.filter(a => a.id !== appId);
    this.store.version += 1;
    this.persistStore();
    return true;
  }

  public getAnnouncements(): { announcements: CorporateAnnouncement[]; latestAnnouncementId: string; latestAnnouncementUpdatedAt: number } {
    return {
      announcements: this.store.announcements,
      latestAnnouncementId: this.store.latestAnnouncementId,
      latestAnnouncementUpdatedAt: this.store.latestAnnouncementUpdatedAt
    };
  }

  public addAnnouncement(ann: CorporateAnnouncement): CorporateAnnouncement {
    const now = Date.now();
    const newAnn: CorporateAnnouncement = {
      ...ann,
      id: ann.id || `ann-${now}`,
      updatedAt: now
    };
    this.store.announcements.unshift(newAnn);
    this.store.latestAnnouncementId = newAnn.id;
    this.store.latestAnnouncementUpdatedAt = now;
    this.store.lastAnnouncementAction = 'create';
    this.store.version += 1;
    this.persistStore();
    return newAnn;
  }

  public updateAnnouncement(ann: CorporateAnnouncement): CorporateAnnouncement | null {
    const idx = this.store.announcements.findIndex(a => a.id === ann.id);
    const now = Date.now();
    if (idx === -1) {
      return this.addAnnouncement(ann);
    }
    const updated: CorporateAnnouncement = {
      ...this.store.announcements[idx],
      ...ann,
      updatedAt: now
    };
    this.store.announcements[idx] = updated;
    this.store.latestAnnouncementId = updated.id;
    this.store.latestAnnouncementUpdatedAt = now;
    this.store.lastAnnouncementAction = 'update';
    this.store.version += 1;
    this.persistStore();
    return updated;
  }

  public deleteAnnouncement(annId: string): boolean {
    const initialLen = this.store.announcements.length;
    this.store.announcements = this.store.announcements.filter(a => a.id !== annId);
    if (this.store.announcements.length !== initialLen) {
      this.store.lastAnnouncementAction = 'delete';
      if (this.store.announcements.length > 0) {
        this.store.latestAnnouncementId = this.store.announcements[0].id;
        const rawTs = this.store.announcements[0].updatedAt;
        this.store.latestAnnouncementUpdatedAt = typeof rawTs === 'number' ? rawTs : (Date.parse(String(rawTs)) || 0);
      } else {
        this.store.latestAnnouncementId = '';
        this.store.latestAnnouncementUpdatedAt = 0;
      }
      this.store.version += 1;
      this.persistStore();
      return true;
    }
    return false;
  }

  public getActivityLogs(limit: number = 20, clientIp?: string, clientHost?: string, deviceId?: string): ActivityLogItem[] {
    if (!deviceId && !clientIp && !clientHost) {
      return [];
    }
    const normDeviceId = (deviceId || '').trim();
    const normIp = (clientIp || '').trim().toLowerCase();
    const normHost = (clientHost || '').trim().toLowerCase();

    return this.store.activityLogs.filter((log) => {
      const logDeviceId = (log.deviceId || '').trim();
      if (normDeviceId && logDeviceId) {
        return logDeviceId === normDeviceId;
      }
      if (normIp && log.clientIp && log.clientIp.trim().toLowerCase() === normIp) return true;
      if (normHost && log.workstationHostname && log.workstationHostname.trim().toLowerCase() === normHost) return true;
      return false;
    }).slice(0, limit);
  }

  public addActivityLog(entry: Partial<ActivityLogItem>): ActivityLogItem {
    const now = Date.now();
    const clientHost = (entry.workstationHostname || '').trim().toLowerCase();
    const clientIp = (entry.clientIp || '').trim().toLowerCase();
    const deviceId = (entry.deviceId || '').trim();

    // Check if entry for the SAME app on the SAME machine already exists
    const existingIdx = this.store.activityLogs.findIndex((log) => {
      const logHost = (log.workstationHostname || '').trim().toLowerCase();
      const logIp = (log.clientIp || '').trim().toLowerCase();
      const logDeviceId = (log.deviceId || '').trim();
      
      const sameMachine = 
        (Boolean(deviceId) && Boolean(logDeviceId) && deviceId === logDeviceId) ||
        (Boolean(clientHost) && Boolean(logHost) && clientHost === logHost) ||
        (Boolean(clientIp) && Boolean(logIp) && clientIp === logIp);
      
      const sameApp = (entry.appId && log.appId && entry.appId === log.appId) ||
                      (entry.appUrl && log.appUrl && entry.appUrl === log.appUrl) ||
                      (entry.appName && log.appName && entry.appName.toLowerCase() === log.appName.toLowerCase());

      return sameMachine && sameApp;
    });

    if (existingIdx >= 0) {
      const existing = this.store.activityLogs[existingIdx];
      const updatedItem: ActivityLogItem = {
        ...existing,
        ...entry,
        id: existing.id,
        deviceId: deviceId || existing.deviceId,
        timestamp: now,
        status: entry.status || 'launched',
        action: entry.action || existing.action || 'Launched Web Application'
      };
      this.store.activityLogs.splice(existingIdx, 1);
      this.store.activityLogs.unshift(updatedItem);
      // Notice: Do NOT increment store.version - activity log is local audit and must not broadcast to LAN!
      this.persistStore();
      return updatedItem;
    }

    const logItem: ActivityLogItem = {
      id: `log-${now}-${Math.random().toString(36).substring(2, 7)}`,
      appId: entry.appId,
      appName: entry.appName || 'Unknown Application',
      appNameTh: entry.appNameTh || entry.appName || 'แอปพลิเคชัน',
      appUrl: entry.appUrl,
      category: entry.category || 'general',
      deviceId: entry.deviceId,
      clientIp: entry.clientIp || '127.0.0.1',
      workstationHostname: entry.workstationHostname || 'Workstation',
      userName: entry.userName || 'General User',
      userRole: entry.userRole || 'user',
      timestamp: now,
      status: entry.status || 'launched',
      action: entry.action || 'Direct Application Launch'
    };

    this.store.activityLogs.unshift(logItem);
    // Keep max 100 historical logs
    if (this.store.activityLogs.length > 100) {
      this.store.activityLogs = this.store.activityLogs.slice(0, 100);
    }
    // Notice: Do NOT increment store.version - prevents LAN broadcast!
    this.persistStore();
    return logItem;
  }

  public verifyPin(pin: string): boolean {
    if (!pin) return false;
    return pin.trim() === this.store.adminPin.trim();
  }

  public getVendorContacts(): VendorContact[] {
    return this.store.vendorContacts || [];
  }

  public setVendorContacts(vendors: VendorContact[]): void {
    this.store.vendorContacts = [...vendors];
    this.store.version += 1;
    this.persistStore();
  }

  private sanitizeVendor(vendor: VendorContact): VendorContact {
    const cleaned: VendorContact = { ...vendor };
    const optionalKeys: (keyof VendorContact)[] = [
      'nameEn',
      'contactPerson',
      'taxId',
      'phoneSecondary',
      'email',
      'lineId',
      'website',
      'address',
      'mapUrl',
      'operatingHours',
      'contractNumber',
      'notes'
    ];
    for (const key of optionalKeys) {
      const val = cleaned[key];
      if (typeof val === 'string' && val.trim() === '') {
        delete cleaned[key];
      }
    }
    return cleaned;
  }

  public addVendor(vendor: VendorContact): VendorContact {
    const sanitized = this.sanitizeVendor(vendor);
    const existingIdx = this.store.vendorContacts.findIndex(v => v.id === sanitized.id);
    if (existingIdx >= 0) {
      this.store.vendorContacts[existingIdx] = sanitized;
    } else {
      this.store.vendorContacts.unshift(sanitized);
    }
    this.store.version += 1;
    this.persistStore();
    return sanitized;
  }

  public updateVendor(vendor: VendorContact): VendorContact | null {
    const idx = this.store.vendorContacts.findIndex(v => v.id === vendor.id);
    if (idx === -1) {
      return this.addVendor(vendor);
    }
    const existing = this.store.vendorContacts[idx];
    this.store.vendorContacts[idx] = this.sanitizeVendor({
      ...existing,
      ...vendor,
      quotations: vendor.quotations !== undefined ? vendor.quotations : existing.quotations
    });
    this.store.version += 1;
    this.persistStore();
    return this.store.vendorContacts[idx];
  }

  public isDuplicateQuotationFileName(vendorId: string, fileName?: string, excludeQuotationId?: string): boolean {
    const normalized = (fileName || '').trim().toLowerCase();
    if (!normalized) return false;
    const vendor = this.store.vendorContacts.find(v => v.id === vendorId);
    if (!vendor || !Array.isArray(vendor.quotations)) return false;
    return vendor.quotations.some((q) => {
      if (excludeQuotationId && q.id === excludeQuotationId) return false;
      const existingName = (q.fileName || '').trim().toLowerCase();
      return existingName !== '' && existingName === normalized;
    });
  }

  public saveVendorQuotation(
    vendorId: string,
    quotation: VendorQuotation
  ): { status: 'ok'; vendor: VendorContact; quotation: VendorQuotation } | { status: 'duplicate'; duplicateFileName: string } | { status: 'not_found' } {
    const idx = this.store.vendorContacts.findIndex(v => v.id === vendorId);
    if (idx === -1) return { status: 'not_found' };

    const existingVendor = this.store.vendorContacts[idx];
    const currentQuotations = Array.isArray(existingVendor.quotations) ? [...existingVendor.quotations] : [];

    // Enforce unique filename per vendor
    const incomingFileName = (quotation.fileName || '').trim();
    if (incomingFileName) {
      const normalizedIncoming = incomingFileName.toLowerCase();
      const duplicate = currentQuotations.find(
        (q) => q.id !== quotation.id && (q.fileName || '').trim().toLowerCase() === normalizedIncoming
      );
      if (duplicate) {
        return { status: 'duplicate', duplicateFileName: incomingFileName };
      }
    }

    const qIdx = currentQuotations.findIndex(q => q.id === quotation.id);
    if (qIdx >= 0) {
      currentQuotations[qIdx] = quotation;
    } else {
      currentQuotations.unshift(quotation);
    }

    const updatedVendor: VendorContact = {
      ...existingVendor,
      quotations: currentQuotations,
      updatedAt: new Date().toISOString().split('T')[0]
    };
    this.store.vendorContacts[idx] = updatedVendor;
    this.store.version += 1;
    this.persistStore();
    return { status: 'ok', vendor: updatedVendor, quotation };
  }

  public deleteVendorQuotation(vendorId: string, quotationId: string): { vendor: VendorContact; deletedFileUrl?: string } | null {
    const idx = this.store.vendorContacts.findIndex(v => v.id === vendorId);
    if (idx === -1) return null;

    const existingVendor = this.store.vendorContacts[idx];
    const currentQuotations = Array.isArray(existingVendor.quotations) ? [...existingVendor.quotations] : [];
    const target = currentQuotations.find(q => q.id === quotationId);
    if (!target) return null;

    const updatedQuotations = currentQuotations.filter(q => q.id !== quotationId);
    const updatedVendor: VendorContact = {
      ...existingVendor,
      quotations: updatedQuotations,
      updatedAt: new Date().toISOString().split('T')[0]
    };
    this.store.vendorContacts[idx] = updatedVendor;
    this.store.version += 1;
    this.persistStore();
    return { vendor: updatedVendor, deletedFileUrl: target.fileUrl };
  }

  public deleteVendor(vendorId: string): boolean {
    const initialLen = this.store.vendorContacts.length;
    this.store.vendorContacts = this.store.vendorContacts.filter(v => v.id !== vendorId);
    if (this.store.vendorContacts.length !== initialLen) {
      this.store.version += 1;
      this.persistStore();
      return true;
    }
    return false;
  }

  public resetVendors(): VendorContact[] {
    this.store.vendorContacts = [...INITIAL_VENDOR_CONTACTS];
    this.store.version += 1;
    this.persistStore();
    return this.store.vendorContacts;
  }

  public changePin(currentPin: string, newPin: string): { success: boolean; error?: string } {
    if (!this.verifyPin(currentPin)) {
      return { success: false, error: 'Current PIN is invalid' };
    }
    if (!newPin || newPin.trim().length < 4) {
      return { success: false, error: 'New PIN must be at least 4 digits' };
    }
    this.store.adminPin = newPin.trim();
    this.store.version += 1;
    this.persistStore();
    return { success: true };
  }

  // -------------------------------------------------------------
  // Qisheng Group Affiliates (Persisted in data/affiliates.json)
  // -------------------------------------------------------------
  public getAffiliates(): AffiliateCompany[] {
    if (!this.affiliates || this.affiliates.length === 0) {
      this.affiliates = this.loadAffiliates();
    }
    return this.affiliates;
  }

  public setAffiliates(affiliates: AffiliateCompany[]): AffiliateCompany[] {
    this.affiliates = [...affiliates];
    this.persistAffiliates(this.affiliates);
    this.store.version += 1;
    this.persistStore();
    return this.affiliates;
  }

  private sanitizeAffiliate(company: AffiliateCompany): AffiliateCompany {
    const cleaned: AffiliateCompany = { ...company };
    const optionalKeys: (keyof AffiliateCompany)[] = [
      'shortCode',
      'email',
      'website',
      'addressEn',
      'mapUrl',
      'operatingHours',
      'notes'
    ];
    for (const key of optionalKeys) {
      const val = cleaned[key];
      if (typeof val === 'string' && val.trim() === '') {
        delete cleaned[key];
      }
    }
    return cleaned;
  }

  public addAffiliate(company: AffiliateCompany): AffiliateCompany {
    const sanitized = this.sanitizeAffiliate(company);
    const existingIdx = this.affiliates.findIndex(c => c.id === sanitized.id);
    if (existingIdx >= 0) {
      this.affiliates[existingIdx] = sanitized;
    } else {
      this.affiliates.unshift(sanitized);
    }
    this.persistAffiliates(this.affiliates);
    this.store.version += 1;
    this.persistStore();
    return sanitized;
  }

  public updateAffiliate(company: AffiliateCompany): AffiliateCompany | null {
    const idx = this.affiliates.findIndex(c => c.id === company.id);
    if (idx === -1) {
      return this.addAffiliate(company);
    }
    this.affiliates[idx] = this.sanitizeAffiliate({ ...this.affiliates[idx], ...company });
    this.persistAffiliates(this.affiliates);
    this.store.version += 1;
    this.persistStore();
    return this.affiliates[idx];
  }

  public deleteAffiliate(id: string): boolean {
    const initialLen = this.affiliates.length;
    this.affiliates = this.affiliates.filter(c => c.id !== id);
    if (this.affiliates.length !== initialLen) {
      this.persistAffiliates(this.affiliates);
      this.store.version += 1;
      this.persistStore();
      return true;
    }
    return false;
  }

  public resetAffiliates(): AffiliateCompany[] {
    this.affiliates = [...INITIAL_AFFILIATES];
    this.persistAffiliates(this.affiliates);
    this.store.version += 1;
    this.persistStore();
    return this.affiliates;
  }

  // -------------------------------------------------------------
  // Corporate Air Conditioners & Scheduled Maintenance Dates
  // -------------------------------------------------------------
  public getAirConditioners(): AirConditionerAsset[] {
    if (!Array.isArray(this.store.airConditioners) || this.store.airConditioners.length === 0) {
      this.store.airConditioners = [...AIR_CONDITIONER_ASSETS];
    }
    return this.store.airConditioners;
  }

  public saveAirConditioner(asset: AirConditionerAsset): AirConditionerAsset {
    const list = this.getAirConditioners();
    const idx = list.findIndex((item) => item.id === asset.id);
    const updatedItem: AirConditionerAsset = {
      ...asset,
      updatedAt: new Date().toISOString().split('T')[0]
    };
    if (idx >= 0) {
      list[idx] = { ...list[idx], ...updatedItem };
    } else {
      list.push(updatedItem);
    }
    this.store.airConditioners = [...list];
    this.store.version += 1;
    this.persistStore();
    return idx >= 0 ? this.store.airConditioners[idx] : updatedItem;
  }

  public resetAirConditioners(): AirConditionerAsset[] {
    this.store.airConditioners = [...AIR_CONDITIONER_ASSETS];
    this.store.version += 1;
    this.persistStore();
    return this.store.airConditioners;
  }

  // -------------------------------------------------------------
  // Corporate Company Holidays (Persisted & Synced Across LAN)
  // -------------------------------------------------------------
  public getCompanyHolidays(): CompanyHoliday[] {
    if (!Array.isArray(this.store.companyHolidays)) {
      this.store.companyHolidays = getDefaultCompanyHolidays();
    }
    return [...this.store.companyHolidays].sort(
      (a, b) => a.year - b.year || a.month - b.month || a.date - b.date
    );
  }

  public setCompanyHolidays(holidays: CompanyHoliday[]): CompanyHoliday[] {
    const dedupedMap = new Map<string, CompanyHoliday>();
    for (const item of holidays) {
      const year = Number(item.year) || 2026;
      const month = Number(item.month);
      const date = Number(item.date);
      if (!month || !date) continue;
      const key = `${year}-${month}-${date}`;
      dedupedMap.set(key, {
        ...item,
        id: item.id || `hol-${year}-${month}-${date}`,
        year,
        month,
        date,
        occasionTh: String(item.occasionTh || '').trim(),
        occasionEn: String(item.occasionEn || item.occasionTh || '').trim(),
        updatedAt: item.updatedAt || new Date().toISOString().split('T')[0]
      });
    }
    const sorted = Array.from(dedupedMap.values()).sort(
      (a, b) => a.year - b.year || a.month - b.month || a.date - b.date
    );
    this.store.companyHolidays = sorted;
    this.store.version += 1;
    this.persistStore();
    return sorted;
  }

  public saveCompanyHoliday(
    holiday: Partial<CompanyHoliday>
  ):
    | { status: 'ok'; holiday: CompanyHoliday; holidays: CompanyHoliday[] }
    | { status: 'duplicate_date'; existing: CompanyHoliday } {
    const list = this.getCompanyHolidays();
    const year = Number(holiday.year) || 2026;
    const month = Number(holiday.month);
    const date = Number(holiday.date);
    const id = holiday.id ? String(holiday.id) : `hol-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;

    // Enforce zero overlap among company holidays on the same date
    const existingOnDate = list.find(
      (h) => h.year === year && h.month === month && h.date === date && h.id !== id
    );
    if (existingOnDate) {
      return { status: 'duplicate_date', existing: existingOnDate };
    }

    const cleanOccasionTh = String(holiday.occasionTh || '').trim();
    const cleanOccasionEn = String(holiday.occasionEn || cleanOccasionTh).trim();
    const savedItem: CompanyHoliday = {
      id,
      year,
      month,
      date,
      occasionTh: cleanOccasionTh,
      occasionEn: cleanOccasionEn,
      isCustom: holiday.isCustom ?? true,
      isPinnedCustom: holiday.isPinnedCustom ?? false,
      updatedAt: new Date().toISOString().split('T')[0]
    };

    const existingIdx = list.findIndex((h) => h.id === id);
    if (existingIdx >= 0) {
      list[existingIdx] = { ...list[existingIdx], ...savedItem };
    } else {
      list.push(savedItem);
    }

    const sorted = list.sort((a, b) => a.year - b.year || a.month - b.month || a.date - b.date);
    this.store.companyHolidays = sorted;
    this.store.version += 1;
    this.persistStore();
    return { status: 'ok', holiday: savedItem, holidays: sorted };
  }

  public deleteCompanyHoliday(id: string): CompanyHoliday[] | null {
    const list = this.getCompanyHolidays();
    const next = list.filter((h) => h.id !== id);
    if (next.length === list.length) {
      return null;
    }
    this.store.companyHolidays = next;
    this.store.version += 1;
    this.persistStore();
    return next;
  }

  public resetCompanyHolidays(): CompanyHoliday[] {
    this.store.companyHolidays = getDefaultCompanyHolidays();
    this.store.version += 1;
    this.persistStore();
    return this.getCompanyHolidays();
  }
}

export const centralStore = new CentralStoreManager();
