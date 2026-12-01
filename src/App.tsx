import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  CORPORATE_USERS, 
  DEFAULT_ADMIN_ACCOUNT,
  DEFAULT_USER_ACCOUNT,
  SOMCHAI_AVATAR,
  INITIAL_ROOM_BOOKINGS,
  CORPORATE_ANNOUNCEMENTS,
  ENTERPRISE_APPS
} from './data/portalData';
import { 
  UserProfile, 
  EnterpriseApp, 
  AppCategory, 
  ClientMachineInfo, 
  RoomBooking,
  VendorContact,
  VendorQuotation,
  CorporateAnnouncement,
  NavTab,
  ActivityLogItem,
  AffiliateCompany,
  AirConditionerAsset,
  CompanyHoliday
} from './types';
import { centralSyncService } from './services/centralSyncService';
import { detectClientMachineInfo, getOrCreateClientDeviceId } from './utils/clientMachineDetector';
import { ADMIN_PIN } from './config/adminConfig';
import { APP_CATEGORY_TABS, VALID_NAV_TABS, getNavTabTitle } from './config/navigationConfig';
import { INITIAL_VENDOR_CONTACTS } from './data/vendorData';
import { INITIAL_AFFILIATES } from './data/affiliatesData';
import {
  AIR_CONDITIONER_ASSETS,
  getUpcomingAcReminders,
  getLocalTodayIso
} from './data/airConditionerData';
import { getDefaultCompanyHolidays } from './data/calendar2026Data';
import { resolveAppIcon } from './utils/iconResolver';

import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { HeroClientInfo } from './components/HeroClientInfo';
import { AppCard, ICON_MAP } from './components/AppCard';
import { AppLaunchModal } from './components/AppLaunchModal';
import { QuickActionsModal } from './components/QuickActionsModal';
import { SystemStatusDrawer } from './components/SystemStatusDrawer';
import { CalendarView } from './components/CalendarView';
import { ExternalPortalsView } from './components/ExternalPortalsView';
import { GoogleSearchModal } from './components/GoogleSearchModal';
import { GoogleTranslateModal } from './components/GoogleTranslateModal';
import { AnnouncementsView } from './components/AnnouncementsView';
import { AppManageModal } from './components/AppManageModal';
import { VendorContactView } from './components/VendorContactView';
import { AdminPinModal } from './components/AdminPinModal';
import { DailyAnnouncementModal } from './components/DailyAnnouncementModal';
import { AffiliatesView } from './components/AffiliatesView';
import { AirConditionerView } from './components/AirConditionerView';
import { ErrorBoundary } from './components/ErrorBoundary';

import { 
  Clock, 
  Grid, 
  Search, 
  Plus, 
  Trash2, 
  Calculator, 
  ReceiptText, 
  Network, 
  Landmark, 
  Activity, 
  HardDrive, 
  Layers,
  BookUser,
  Bell,
  BellRing,
  Star,
  ArrowUpRight,
  AirVent,
  Calendar as CalendarIcon,
  X
} from 'lucide-react';

export default function App() {
  // Requirement #1: Ensure default route is '/' and clear any leftover '/login'
  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.pathname !== '/' && window.location.pathname.includes('login')) {
      window.history.replaceState(null, '', '/');
    }
  }, []);

  // 1. Available User Accounts (Stored in localStorage for User Management)
  const [availableUsers, setAvailableUsers] = useState<UserProfile[]>(() => {
    try {
      const stored = localStorage.getItem('qs_user_accounts');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return CORPORATE_USERS;
  });

  // Requirement #1: Admin PIN Mode (PIN 1111)
  // Replaced automatic IP/Hostname authentication with explicit Admin PIN Unlock
  const [isAdminMode, setIsAdminMode] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('qs_admin_mode') === 'true';
    } catch {
      return false;
    }
  });

  const [adminPinModalOpen, setAdminPinModalOpen] = useState(false);

  // Client Machine Info (for badge display and telemetry only)
  const [machineInfo, setMachineInfo] = useState<ClientMachineInfo | null>(null);

  // Default initial user state is regular User role
  const [currentUser, setCurrentUser] = useState<UserProfile>(() => {
    return {
      ...DEFAULT_USER_ACCOUNT,
      workstationHostname: 'QISHENG-122',
      localIp: '192.168.7.122',
      role: 'user',
      roleLevel: 'user',
      name: 'General User',
      nameTh: 'ผู้ใช้งานทั่วไป (User)',
    };
  });

  // Effective Admin privilege is strictly driven by Admin Mode (PIN 1111)
  const isAdmin = isAdminMode;

  const currentUserRef = useRef<UserProfile>(currentUser);
  useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);

  // Sync currentUser with Admin Mode toggle
  useEffect(() => {
    setCurrentUser((prev) => ({
      ...prev,
      role: isAdminMode ? 'admin' : 'user',
      roleLevel: isAdminMode ? 'admin' : 'user',
      nameTh: isAdminMode ? 'ผู้ดูแลระบบ (Admin)' : 'ผู้ใช้งานทั่วไป (User)',
      name: isAdminMode ? 'System Administrator' : 'General User',
    }));
  }, [isAdminMode]);

  // Handle Admin PIN Unlock / Exit
  const handleAdminPinSuccess = () => {
    setIsAdminMode(true);
    try {
      sessionStorage.setItem('qs_admin_mode', 'true');
    } catch {}
  };

  const handleExitAdminMode = () => {
    setIsAdminMode(false);
    try {
      sessionStorage.removeItem('qs_admin_mode');
    } catch {}
    if (currentTab === 'announcements') {
      setCurrentTab('dashboard');
      try {
        sessionStorage.setItem('qs_active_tab', 'dashboard');
      } catch {}
    }
  };

  // Detect Client Machine on startup for badge display & strict machine isolation
  useEffect(() => {
    let isMounted = true;
    detectClientMachineInfo(currentUser).then((info) => {
      if (!isMounted) return;
      setMachineInfo(info);
      const clientIp = info.localIp || '192.168.7.122';
      const clientHostname = info.deviceName || info.hostname || 'QISHENG-122';
      const deviceId = getOrCreateClientDeviceId();

      centralSyncService.setClientMachine(clientHostname, clientIp, deviceId);

      setCurrentUser((prev) => ({
        ...prev,
        workstationHostname: clientHostname,
        localIp: clientIp,
      }));

      // Filter machineActivityLogs strictly to guarantee no foreign logs remain on this machine
      setMachineActivityLogs((prev) => {
        const filtered = prev.filter(log => isStrictCurrentMachineLog(log, clientHostname, clientIp, deviceId));
        try {
          localStorage.setItem('qs_local_machine_activity_logs_v4', JSON.stringify(filtered));
        } catch {}
        return filtered;
      });
    });
    return () => { isMounted = false; };
  }, []);

  // 1. Centralized Announcements State (Prioritizes Storage over Default Mock Data)
  const [announcements, setAnnouncements] = useState<CorporateAnnouncement[]>(() => {
    try {
      const stored = localStorage.getItem('qs_announcements_v1');
      if (stored !== null) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          return parsed; // Persisted announcements (including deletions)
        }
      }
    } catch {}
    return CORPORATE_ANNOUNCEMENTS;
  });

  // Strict Client Isolation: Check if an activity log strictly belongs to THIS specific workstation/machine
  const isStrictCurrentMachineLog = (
    log: ActivityLogItem,
    workstationHostname?: string,
    localIp?: string,
    deviceId?: string
  ): boolean => {
    if (!log) return false;
    const myDeviceId = (deviceId || '').trim();
    const logDeviceId = (log.deviceId || '').trim();
    if (myDeviceId && logDeviceId) {
      return myDeviceId === logDeviceId;
    }

    const myHost = (workstationHostname || '').trim().toLowerCase();
    const myIp = (localIp || '').trim().toLowerCase();
    const logHost = (log.workstationHostname || '').trim().toLowerCase();
    const logIp = (log.clientIp || '').trim().toLowerCase();

    // Strict exact matching — NEVER use .includes() or fuzzy matching that would leak across LAN
    if (myHost && logHost && myHost === logHost) return true;
    if (myIp && logIp && myIp === logIp) return true;

    return false;
  };

  // Centralized Activity Logs State (from server)
  const [activityLogs, setActivityLogs] = useState<ActivityLogItem[]>([]);

  // Requirement #1: Per-machine Recent Activity Logs (Strictly isolated to this device)
  const [machineActivityLogs, setMachineActivityLogs] = useState<ActivityLogItem[]>(() => {
    try {
      const currentDeviceId = getOrCreateClientDeviceId();
      const stored = localStorage.getItem('qs_local_machine_activity_logs_v4') ||
                     localStorage.getItem('qs_local_machine_activity_logs_v3');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          return parsed.filter(item => isStrictCurrentMachineLog(item, 'QISHENG-122', '192.168.7.122', currentDeviceId));
        }
      }
    } catch {}
    return [];
  });

  // 2. Enterprise Apps Collection (Prioritizes Storage over Default Mock Data, honoring deletions)
  const [enterpriseApps, setEnterpriseApps] = useState<EnterpriseApp[]>(() => {
    try {
      const storedDeleted = localStorage.getItem('qs_deleted_app_ids');
      const deletedSet = new Set<string>(storedDeleted ? JSON.parse(storedDeleted) : []);

      const stored = localStorage.getItem('qs_enterprise_apps_v2');
      if (stored !== null) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          const defaultAppMap = new Map(ENTERPRISE_APPS.map(a => [a.id, a]));
          const updatedParsed = parsed
            .filter((a: any) => !deletedSet.has(a.id))
            .map((a: any) => {
              const resolved = resolveAppIcon(a);
              const cleanA = {
                ...a,
                iconName: resolved.iconName,
                customIconUrl: resolved.customIconUrl,
                icon: resolved.icon
              };
              if (!resolved.isCustom) {
                delete cleanA.customIconUrl;
              }
              const def = defaultAppMap.get(a.id);
              if (def) {
                return {
                  ...cleanA,
                  nameTh: cleanA.nameTh || def.nameTh,
                  descriptionTh: cleanA.descriptionTh || def.descriptionTh,
                  description: cleanA.description || def.description
                };
              }
              return cleanA;
            });
          return updatedParsed;
        }
      }
      return ENTERPRISE_APPS.filter(a => !deletedSet.has(a.id));
    } catch {}
    return ENTERPRISE_APPS;
  });

  // App CRUD Modal States
  const [appModalOpen, setAppModalOpen] = useState(false);
  const [editingApp, setEditingApp] = useState<EnterpriseApp | null>(null);
  const [appToDeleteId, setAppToDeleteId] = useState<string | null>(null);

  // Daily Announcement Modal State & Smart Detection
  const [dailyAnnouncementModalOpen, setDailyAnnouncementModalOpen] = useState<boolean>(() => {
    try {
      const todayStr = new Date().toISOString().split('T')[0];
      const lastClosedDate = localStorage.getItem('qs_announcement_last_closed_date');

      // Rule 1: If user closed announcements today, NEVER show on refresh
      if (lastClosedDate === todayStr) {
        return false;
      }

      const rawClosedIds = localStorage.getItem('qs_announcement_closed_ids');
      const closedIds: string[] = rawClosedIds ? JSON.parse(rawClosedIds) : [];

      const rawStored = localStorage.getItem('qs_announcements_v1');
      const anns = rawStored ? JSON.parse(rawStored) : CORPORATE_ANNOUNCEMENTS;
      const latest = anns[0];
      if (!latest || !latest.id) return false;

      // Rule 2: If from a previous day and this announcement ID was already closed, do not show
      if (closedIds.includes(latest.id)) {
        return false;
      }
      return true;
    } catch (err) {
      console.warn('[Qisheng Portal] Announcement init error:', err);
      return false;
    }
  });

  const [isDismissedToday, setIsDismissedToday] = useState<boolean>(() => {
    try {
      const todayStr = new Date().toISOString().split('T')[0];
      const lastClosedDate = localStorage.getItem('qs_announcement_last_closed_date');
      return lastClosedDate === todayStr;
    } catch {
      return false;
    }
  });

  // 5-second delayed notification timer for new announcements
  const newAnnouncementTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Sync tracking to prevent initial fetch or refresh from triggering new announcement alerts
  const isFirstSyncRef = useRef<boolean>(true);
  const knownAnnouncementIdsRef = useRef<Set<string>>(new Set());

  // Clean up any pending timer on component unmount
  useEffect(() => {
    return () => {
      if (newAnnouncementTimerRef.current) {
        clearTimeout(newAnnouncementTimerRef.current);
      }
    };
  }, []);

  // Trigger delayed notification for new announcements (Requirement: Delay 5 seconds, notify only once per day)
  const triggerNewAnnouncementNotificationWithDelay = () => {
    const todayStr = new Date().toISOString().split('T')[0];
    const alreadyNotifiedToday = localStorage.getItem('qs_new_announcement_notified_date') === todayStr;

    // Requirement: แจ้งเตือนแค่ครั้งเดียวของวัน ถึงแม้วันนั้นจะกดปิดไปแล้ว
    if (alreadyNotifiedToday) {
      console.log('[Qisheng Portal] New announcement notification has already fired today -> skip repeated notification');
      return;
    }

    if (newAnnouncementTimerRef.current) {
      clearTimeout(newAnnouncementTimerRef.current);
    }

    console.log('[Qisheng Portal] Scheduling new announcement notification in 5 seconds (only once per day)...');
    newAnnouncementTimerRef.current = setTimeout(() => {
      const currentToday = new Date().toISOString().split('T')[0];
      const checkAgain = localStorage.getItem('qs_new_announcement_notified_date') === currentToday;
      if (!checkAgain) {
        localStorage.setItem('qs_new_announcement_notified_date', currentToday);
        setDailyAnnouncementModalOpen(true);
        setIsDismissedToday(false);
        console.log('[Qisheng Portal] 5s delay elapsed -> Triggered new announcement notification (once per day)');
      }
    }, 5000);
  };

  // Central Dynamic Sync Subscription (Listens for updates across all LAN machines)
  useEffect(() => {
    const unsubscribe = centralSyncService.subscribe((data) => {
      if (data.apps && Array.isArray(data.apps)) {
        const storedDeleted = localStorage.getItem('qs_deleted_app_ids');
        const deletedSet = new Set<string>(storedDeleted ? JSON.parse(storedDeleted) : []);
        if (Array.isArray(data.deletedAppIds)) {
          data.deletedAppIds.forEach((id: string) => deletedSet.add(id));
          try {
            localStorage.setItem('qs_deleted_app_ids', JSON.stringify(Array.from(deletedSet)));
          } catch {}
        }

        const validApps = data.apps.filter((a: any) => !deletedSet.has(a.id)).map((a: any) => {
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
        setEnterpriseApps(validApps);
        try {
          localStorage.setItem('qs_enterprise_apps_v2', JSON.stringify(validApps));
        } catch {}
      }
      if (data.vendorContacts && Array.isArray(data.vendorContacts)) {
        setVendorContacts(data.vendorContacts);
        try {
          localStorage.setItem('qs_vendor_contacts_v1', JSON.stringify(data.vendorContacts));
          localStorage.setItem('qs_vendor_contacts_persisted', 'true');
        } catch {}
      }
      if (data.affiliates && Array.isArray(data.affiliates)) {
        setAffiliates(data.affiliates);
      }
      if (data.airConditioners && Array.isArray(data.airConditioners)) {
        setAirConditioners(data.airConditioners);
      }
      if (data.companyHolidays && Array.isArray(data.companyHolidays)) {
        setCompanyHolidays(data.companyHolidays);
      }
      if (data.activityLogs && Array.isArray(data.activityLogs)) {
        setActivityLogs(data.activityLogs);
        // Requirement #1: Filter central logs to ONLY those strictly belonging to this workstation/machine
        const liveUser = currentUserRef.current;
        const currentHost = liveUser.workstationHostname || 'QISHENG-122';
        const currentIp = liveUser.localIp || '192.168.7.122';
        const deviceId = getOrCreateClientDeviceId();

        const myLogs = data.activityLogs.filter(log => 
          isStrictCurrentMachineLog(log, currentHost, currentIp, deviceId)
        );

        setMachineActivityLogs(prev => {
          const map = new Map<string, ActivityLogItem>();
          // Only preserve entries that strictly match this machine
          prev.filter(item => isStrictCurrentMachineLog(item, currentHost, currentIp, deviceId)).forEach(item => {
            const key = item.appId || item.appUrl || item.appName;
            if (key) map.set(key, item);
          });
          myLogs.forEach(item => {
            const key = item.appId || item.appUrl || item.appName;
            if (!key) return;
            const existing = map.get(key);
            if (!existing || item.timestamp >= existing.timestamp) {
              map.set(key, item);
            }
          });
          const merged = Array.from(map.values())
            .filter(item => isStrictCurrentMachineLog(item, currentHost, currentIp, deviceId))
            .sort((a, b) => b.timestamp - a.timestamp)
            .slice(0, 20);
          try {
            localStorage.setItem('qs_local_machine_activity_logs_v4', JSON.stringify(merged));
          } catch {}
          return merged;
        });
      }
      if (data.announcements && Array.isArray(data.announcements)) {
        console.log('[Qisheng Portal] Synced announcements received:', data.announcements.length, 'action:', data.lastAnnouncementAction);
        setAnnouncements(data.announcements);
        try {
          localStorage.setItem('qs_announcements_v1', JSON.stringify(data.announcements));
        } catch {}

        // When an announcement is DELETED, NEVER trigger popup notification
        if (data.lastAnnouncementAction === 'delete') {
          console.log('[Qisheng Portal] Announcement deleted, keeping modal closed');
          if (newAnnouncementTimerRef.current) {
            clearTimeout(newAnnouncementTimerRef.current);
          }
          setDailyAnnouncementModalOpen(false);
          try {
            const rawClosedIds = localStorage.getItem('qs_announcement_closed_ids');
            const closedIds: string[] = rawClosedIds ? JSON.parse(rawClosedIds) : [];
            const allIds = data.announcements.map(a => a.id).filter(Boolean);
            const combined = Array.from(new Set([...closedIds, ...allIds]));
            localStorage.setItem('qs_announcement_closed_ids', JSON.stringify(combined));
          } catch {}
          return;
        }

        // On first sync after mount/refresh: DO NOT trigger any popup notification
        if (isFirstSyncRef.current) {
          isFirstSyncRef.current = false;
          knownAnnouncementIdsRef.current = new Set(data.announcements.map(a => a.id));
          return;
        }

        // On subsequent syncs: detect if an announcement was newly added remotely
        const hasBrandNewAnnouncement = data.announcements.some(a => a.id && !knownAnnouncementIdsRef.current.has(a.id));
        data.announcements.forEach(a => {
          if (a.id) knownAnnouncementIdsRef.current.add(a.id);
        });

        if (hasBrandNewAnnouncement && data.lastAnnouncementAction === 'create') {
          console.log('[Qisheng Portal] Remote new announcement detected -> triggering 5s delayed notification if not notified today');
          triggerNewAnnouncementNotificationWithDelay();
        }
      }
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const handleDismissAnnouncementToday = () => {
    const todayStr = new Date().toISOString().split('T')[0];
    const nowTs = Date.now();
    console.log('[Qisheng Portal] handleDismissAnnouncementToday executed at:', todayStr, nowTs);
    if (newAnnouncementTimerRef.current) {
      clearTimeout(newAnnouncementTimerRef.current);
    }
    try {
      localStorage.setItem('qs_announcement_last_closed_date', todayStr);
      localStorage.setItem('qs_announcement_last_closed_timestamp', String(nowTs));

      // Append all current announcement IDs to closed IDs
      const rawClosedIds = localStorage.getItem('qs_announcement_closed_ids');
      let closedIds: string[] = [];
      try {
        closedIds = rawClosedIds ? JSON.parse(rawClosedIds) : [];
      } catch {
        closedIds = [];
      }
      const currentIds = announcements.map(a => a.id).filter(Boolean);
      const combined = Array.from(new Set([...closedIds, ...currentIds]));
      localStorage.setItem('qs_announcement_closed_ids', JSON.stringify(combined));
      console.log('[Qisheng Portal] Updated closed announcement IDs in localStorage:', combined);
    } catch (err) {
      console.warn('[Qisheng Portal] Failed to save dismiss info:', err);
    }

    setIsDismissedToday(true);
    setDailyAnnouncementModalOpen(false);
  };

  const handleAddAnnouncement = async (newAnn: CorporateAnnouncement) => {
    console.log('[Qisheng Portal] Adding new announcement:', newAnn.title);
    if (newAnn.id) {
      knownAnnouncementIdsRef.current.add(newAnn.id);
    }

    // 1. Save to LocalStorage immediately
    setAnnouncements((prev) => {
      const updated = [newAnn, ...prev];
      try {
        localStorage.setItem('qs_announcements_v1', JSON.stringify(updated));
        localStorage.setItem('qs_announcements_persisted', 'true');
      } catch {}
      return updated;
    });

    // Requirement: เวลาเพิ่มข่าวใหม่เข้าไปให้ดีเลย์5วิแล้วแจ้งเตือนแค่ครั้งเดียวของวัน ถึงแม้วันนั้นจะกดปิดไปแล้ว
    triggerNewAnnouncementNotificationWithDelay();

    // 2. Save to Central Server/Backend Database immediately
    await centralSyncService.saveAnnouncement(newAnn);
  };

  const handleDeleteAnnouncement = async (annId: string) => {
    console.log('[Qisheng Portal] handleDeleteAnnouncement for:', annId, 'Staying on tab:', currentTab);
    // Requirement: In case of deletion, DO NOT show notification popup
    if (newAnnouncementTimerRef.current) {
      clearTimeout(newAnnouncementTimerRef.current);
    }
    setDailyAnnouncementModalOpen(false);

    // 1. Update State and LocalStorage immediately (prevents mock data overwrite on refresh)
    setAnnouncements((prev) => {
      const updated = prev.filter(a => a.id !== annId);
      try {
        localStorage.setItem('qs_announcements_v1', JSON.stringify(updated));
        localStorage.setItem('qs_announcements_persisted', 'true');
        const rawClosedIds = localStorage.getItem('qs_announcement_closed_ids');
        const closedIds: string[] = rawClosedIds ? JSON.parse(rawClosedIds) : [];
        const remainingIds = updated.map(a => a.id).filter(Boolean);
        const combined = Array.from(new Set([...closedIds, ...remainingIds, annId]));
        localStorage.setItem('qs_announcement_closed_ids', JSON.stringify(combined));
        if (updated[0]) {
          localStorage.setItem('qs_announcement_dismissed_id', updated[0].id);
          localStorage.setItem('qs_announcement_dismissed_updated_at', String(updated[0].updatedAt || Date.now()));
        } else {
          localStorage.removeItem('qs_announcement_dismissed_id');
        }
      } catch {}
      return updated;
    });
    // 2. Delete from Central Server/Backend Database immediately without page redirect
    await centralSyncService.deleteAnnouncement(annId);
  };

  const handleSaveApp = async (app: EnterpriseApp) => {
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

    const isEdit = enterpriseApps.some(a => a.id === cleanApp.id);
    // If restoring or creating an app with this id, remove from deleted list
    try {
      const storedDeleted = localStorage.getItem('qs_deleted_app_ids');
      if (storedDeleted) {
        const deletedList: string[] = JSON.parse(storedDeleted);
        const filtered = deletedList.filter(id => id !== cleanApp.id);
        localStorage.setItem('qs_deleted_app_ids', JSON.stringify(filtered));
      }
    } catch {}

    setEnterpriseApps((prev) => {
      const exists = prev.some(a => a.id === cleanApp.id);
      const updated = exists ? prev.map(a => a.id === cleanApp.id ? cleanApp : a) : [cleanApp, ...prev];
      try {
        localStorage.setItem('qs_enterprise_apps_v2', JSON.stringify(updated));
      } catch (err) {
        console.warn('[Qisheng Portal] LocalStorage save warning:', err);
      }
      return updated;
    });
    await centralSyncService.saveApp(cleanApp, isEdit);
    setAppModalOpen(false);
    setEditingApp(null);
  };

  const handleDeleteApp = async (appId: string) => {
    console.log('[Qisheng Portal] handleDeleteApp for:', appId, 'Keeping current tab:', currentTab, 'category:', selectedCategory);

    // 1. Mark as permanently deleted so it NEVER comes back on sync or refresh
    try {
      const storedDeleted = localStorage.getItem('qs_deleted_app_ids');
      const deletedList: string[] = storedDeleted ? JSON.parse(storedDeleted) : [];
      if (!deletedList.includes(appId)) {
        deletedList.push(appId);
        localStorage.setItem('qs_deleted_app_ids', JSON.stringify(deletedList));
      }
    } catch {}

    // 2. Remove from favorites
    setFavorites((prev) => {
      const updated = prev.filter(id => id !== appId);
      try {
        localStorage.setItem('qs_favorites', JSON.stringify(updated));
      } catch {}
      return updated;
    });

    // 3. Remove from enterpriseApps
    setEnterpriseApps((prev) => {
      const updated = prev.filter(a => a.id !== appId);
      try {
        localStorage.setItem('qs_enterprise_apps_v2', JSON.stringify(updated));
      } catch {}
      return updated;
    });

    setAppToDeleteId(null);
    await centralSyncService.deleteApp(appId);
  };

  // User CRUD Handlers
  const handleAddUser = (newUser: UserProfile) => {
    console.log('[Qisheng Portal] Adding user:', newUser.name);
    setAvailableUsers((prev) => {
      const updated = [newUser, ...prev];
      try {
        localStorage.setItem('qs_user_accounts', JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  const handleUpdateUser = (updatedUser: UserProfile) => {
    console.log('[Qisheng Portal] Updating user:', updatedUser.name);
    setAvailableUsers((prev) => {
      const updated = prev.map(u => u.id === updatedUser.id ? updatedUser : u);
      try {
        localStorage.setItem('qs_user_accounts', JSON.stringify(updated));
      } catch {}
      return updated;
    });
    if (currentUser.id === updatedUser.id) {
      setCurrentUser(updatedUser);
    }
  };

  const handleDeleteUser = (userId: string) => {
    console.log('[Qisheng Portal] handleDeleteUser for:', userId, 'Keeping current tab:', currentTab);
    if (userId === currentUser.id) return;
    setAvailableUsers((prev) => {
      const updated = prev.filter(u => u.id !== userId);
      try {
        localStorage.setItem('qs_user_accounts', JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  // Vendor Contacts Collection with state persistence and central server sync
  const [vendorContacts, setVendorContacts] = useState<VendorContact[]>(() => {
    try {
      const persisted = localStorage.getItem('qs_vendor_contacts_persisted');
      const stored = localStorage.getItem('qs_vendor_contacts_v1');
      if (stored !== null && (persisted === 'true' || stored !== '')) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return INITIAL_VENDOR_CONTACTS;
  });

  const handleAddVendor = async (newVendor: VendorContact) => {
    console.log('[Qisheng Portal] Adding vendor:', newVendor.name);
    setVendorContacts((prev) => {
      const updated = [newVendor, ...prev];
      try {
        localStorage.setItem('qs_vendor_contacts_v1', JSON.stringify(updated));
        localStorage.setItem('qs_vendor_contacts_persisted', 'true');
      } catch {}
      return updated;
    });
    await centralSyncService.saveVendor(newVendor);
  };

  const handleUpdateVendor = async (updatedVendor: VendorContact) => {
    console.log('[Qisheng Portal] Updating vendor:', updatedVendor.name);
    setVendorContacts((prev) => {
      const updated = prev.map(v => v.id === updatedVendor.id ? updatedVendor : v);
      try {
        localStorage.setItem('qs_vendor_contacts_v1', JSON.stringify(updated));
        localStorage.setItem('qs_vendor_contacts_persisted', 'true');
      } catch {}
      return updated;
    });
    await centralSyncService.saveVendor(updatedVendor);
  };

  const handleDeleteVendor = async (vendorId: string) => {
    console.log('[Qisheng Portal] handleDeleteVendor for:', vendorId, 'Keeping current tab:', currentTab);
    // Keep current tab active - never redirect to home or reload
    let remainingLength = 0;
    setVendorContacts((prev) => {
      const updated = prev.filter(v => v.id !== vendorId);
      remainingLength = updated.length;
      try {
        localStorage.setItem('qs_vendor_contacts_v1', JSON.stringify(updated));
        localStorage.setItem('qs_vendor_contacts_persisted', 'true');
      } catch {}
      return updated;
    });

    if (remainingLength === 0) {
      // When 0 items remain, explicitly persist empty array [] to central server so refresh never restores old data
      await centralSyncService.saveAllVendors([]);
    } else {
      await centralSyncService.deleteVendor(vendorId);
    }
  };

  const handleResetVendors = async () => {
    console.log('[Qisheng Portal] Resetting vendors to default');
    setVendorContacts(INITIAL_VENDOR_CONTACTS);
    try {
      localStorage.setItem('qs_vendor_contacts_v1', JSON.stringify(INITIAL_VENDOR_CONTACTS));
      localStorage.setItem('qs_vendor_contacts_persisted', 'true');
    } catch {}
    await centralSyncService.resetVendors();
  };

  const vendorContactsRef = useRef<VendorContact[]>(vendorContacts);
  useEffect(() => {
    vendorContactsRef.current = vendorContacts;
  }, [vendorContacts]);

  const handleSaveVendorQuotation = async (vendorId: string, quotation: VendorQuotation) => {
    console.log('[Qisheng Portal] Saving quotation:', quotation.quotationNo || quotation.fileName, 'for vendor:', vendorId);
    let updatedVendorFromServer: VendorContact | null = null;
    try {
      updatedVendorFromServer = await centralSyncService.saveVendorQuotation(vendorId, quotation);
    } catch (err: any) {
      const msg = String(err?.message || '');
      if (/vendor not found/i.test(msg)) {
        const targetVendor = vendorContactsRef.current.find((v) => v.id === vendorId);
        if (targetVendor) {
          const synced = await centralSyncService.saveVendor(targetVendor);
          if (synced) {
            updatedVendorFromServer = await centralSyncService.saveVendorQuotation(vendorId, quotation);
          } else {
            throw err;
          }
        } else {
          throw err;
        }
      } else {
        throw err;
      }
    }

    setVendorContacts((prev) => {
      const updated = prev.map((v) => {
        if (v.id !== vendorId) return v;
        if (updatedVendorFromServer) return updatedVendorFromServer;
        const current = Array.isArray(v.quotations) ? [...v.quotations] : [];
        const idx = current.findIndex((q) => q.id === quotation.id);
        const normalizedQuotation: VendorQuotation = {
          ...quotation,
          isLocalOnly: quotation.isLocalOnly ?? Boolean(quotation.fileUrl?.startsWith('data:'))
        };
        if (idx >= 0) {
          current[idx] = normalizedQuotation;
        } else {
          current.unshift(normalizedQuotation);
        }
        return { ...v, quotations: current, updatedAt: new Date().toISOString().split('T')[0] };
      });
      try {
        localStorage.setItem('qs_vendor_contacts_v1', JSON.stringify(updated));
        localStorage.setItem('qs_vendor_contacts_persisted', 'true');
      } catch {}
      return updated;
    });
  };

  const handleDeleteVendorQuotation = async (vendorId: string, quotationId: string) => {
    console.log('[Qisheng Portal] Deleting quotation:', quotationId, 'for vendor:', vendorId);
    setVendorContacts((prev) => {
      const updated = prev.map((v) => {
        if (v.id !== vendorId) return v;
        const current = Array.isArray(v.quotations) ? v.quotations : [];
        return { ...v, quotations: current.filter((q) => q.id !== quotationId) };
      });
      try {
        localStorage.setItem('qs_vendor_contacts_v1', JSON.stringify(updated));
        localStorage.setItem('qs_vendor_contacts_persisted', 'true');
      } catch {}
      return updated;
    });
    const updatedVendorFromServer = await centralSyncService.deleteVendorQuotation(vendorId, quotationId);
    if (updatedVendorFromServer) {
      setVendorContacts((prev) => prev.map((v) => (v.id === vendorId ? updatedVendorFromServer : v)));
    }
  };

  // Qisheng Group Affiliates with backend server persistence (data/affiliates.json) and central sync
  const [affiliates, setAffiliates] = useState<AffiliateCompany[]>(INITIAL_AFFILIATES);

  // Initial load of affiliates from backend server
  useEffect(() => {
    centralSyncService.fetchAffiliates().then(items => {
      if (items && Array.isArray(items) && items.length > 0) {
        setAffiliates(items);
      }
    }).catch(err => {
      console.warn('[Qisheng Portal] Error loading initial affiliates:', err);
    });
  }, []);

  const handleAddAffiliate = async (newAffiliate: AffiliateCompany) => {
    console.log('[Qisheng Portal] Adding affiliate:', newAffiliate.nameTh);
    setAffiliates(prev => [newAffiliate, ...prev.filter(a => a.id !== newAffiliate.id)]);
    await centralSyncService.saveAffiliate(newAffiliate);
  };

  const handleUpdateAffiliate = async (updatedAffiliate: AffiliateCompany) => {
    console.log('[Qisheng Portal] Updating affiliate:', updatedAffiliate.nameTh);
    setAffiliates(prev => prev.map(a => a.id === updatedAffiliate.id ? updatedAffiliate : a));
    await centralSyncService.saveAffiliate(updatedAffiliate);
  };

  const handleDeleteAffiliate = async (affiliateId: string) => {
    console.log('[Qisheng Portal] handleDeleteAffiliate for:', affiliateId);
    let remainingLength = 0;
    setAffiliates(prev => {
      const updated = prev.filter(a => a.id !== affiliateId);
      remainingLength = updated.length;
      return updated;
    });

    if (remainingLength === 0) {
      await centralSyncService.saveAllAffiliates([]);
    } else {
      await centralSyncService.deleteAffiliate(affiliateId);
    }
  };

  const handleResetAffiliates = async () => {
    console.log('[Qisheng Portal] Resetting affiliates to default');
    const resetList = await centralSyncService.resetAffiliates();
    if (resetList && resetList.length > 0) {
      setAffiliates(resetList);
    } else {
      setAffiliates(INITIAL_AFFILIATES);
    }
  };

  // Corporate Air Conditioners with backend server persistence & calendar/reminder sync
  const [airConditioners, setAirConditioners] = useState<AirConditionerAsset[]>(AIR_CONDITIONER_ASSETS);
  const [calendarFocusDateIso, setCalendarFocusDateIso] = useState<string | null>(null);
  const [dismissedAcReminderSig, setDismissedAcReminderSig] = useState<string>(() => {
    try {
      return localStorage.getItem('qs_ac_reminder_dismissed_sig') || '';
    } catch {
      return '';
    }
  });

  useEffect(() => {
    centralSyncService.fetchAirConditioners().then((items) => {
      if (items && Array.isArray(items) && items.length > 0) {
        setAirConditioners(items);
      }
    }).catch(() => {});
  }, []);

  const handleSaveAirConditioner = async (asset: AirConditionerAsset) => {
    setAirConditioners((prev) => {
      const exists = prev.some((item) => item.id === asset.id);
      return exists ? prev.map((item) => (item.id === asset.id ? asset : item)) : [...prev, asset];
    });
    const synced = await centralSyncService.saveAirConditioner(asset);
    if (synced && synced.length > 0) {
      setAirConditioners(synced);
    }
  };

  const handleSaveAirConditionersBatch = async (assets: AirConditionerAsset[]) => {
    if (!assets || assets.length === 0) return;
    const byId = new Map(assets.map((a) => [a.id, a]));
    setAirConditioners((prev) => prev.map((item) => byId.get(item.id) || item));
    const synced = await centralSyncService.saveAirConditionersBatch(assets);
    if (synced && synced.length > 0) {
      setAirConditioners(synced);
    }
  };

  const handleResetAirConditioners = async () => {
    const synced = await centralSyncService.resetAirConditioners();
    if (synced && synced.length > 0) {
      setAirConditioners(synced);
    } else {
      setAirConditioners(AIR_CONDITIONER_ASSETS);
    }
  };

  // Corporate Company Holidays with backend server persistence & cross-machine sync
  const [companyHolidays, setCompanyHolidays] = useState<CompanyHoliday[]>(() => getDefaultCompanyHolidays());

  const handleSaveCompanyHoliday = async (holiday: CompanyHoliday): Promise<CompanyHoliday[] | null> => {
    const synced = await centralSyncService.saveCompanyHoliday(holiday);
    if (synced) {
      setCompanyHolidays(synced);
      return synced;
    }
    setCompanyHolidays((prev) => {
      const exists = prev.some((h) => h.id === holiday.id);
      const next = exists ? prev.map((h) => (h.id === holiday.id ? holiday : h)) : [...prev, holiday];
      return next.sort((a, b) => a.year - b.year || a.month - b.month || a.date - b.date);
    });
    return null;
  };

  const handleSaveAllCompanyHolidays = async (holidaysList: CompanyHoliday[]): Promise<CompanyHoliday[] | null> => {
    const synced = await centralSyncService.saveAllCompanyHolidays(holidaysList);
    if (synced) {
      setCompanyHolidays(synced);
      return synced;
    }
    const sorted = [...holidaysList].sort((a, b) => a.year - b.year || a.month - b.month || a.date - b.date);
    setCompanyHolidays(sorted);
    return null;
  };

  const handleDeleteCompanyHoliday = async (holidayId: string): Promise<CompanyHoliday[] | null> => {
    const synced = await centralSyncService.deleteCompanyHoliday(holidayId);
    if (synced) {
      setCompanyHolidays(synced);
      return synced;
    }
    setCompanyHolidays((prev) => prev.filter((h) => h.id !== holidayId));
    return null;
  };

  const handleResetCompanyHolidays = async (): Promise<CompanyHoliday[] | null> => {
    const synced = await centralSyncService.resetCompanyHolidays();
    if (synced) {
      setCompanyHolidays(synced);
      return synced;
    }
    const defaults = getDefaultCompanyHolidays();
    setCompanyHolidays(defaults);
    return null;
  };

  const upcomingAcReminders = useMemo(
    () => getUpcomingAcReminders(airConditioners),
    [airConditioners]
  );

  const acReminderSignature = useMemo(() => {
    if (upcomingAcReminders.length === 0) return '';
    const todayIso = getLocalTodayIso();
    const parts = upcomingAcReminders.map((r) => `${r.asset.id}:${r.dateIso}`).join('|');
    return `${todayIso}::${parts}`;
  }, [upcomingAcReminders]);

  const showAcAdvanceReminderBanner =
    upcomingAcReminders.length > 0 && dismissedAcReminderSig !== acReminderSignature;

  const handleDismissAcReminderToday = () => {
    if (!acReminderSignature) return;
    setDismissedAcReminderSig(acReminderSignature);
    try {
      localStorage.setItem('qs_ac_reminder_dismissed_sig', acReminderSignature);
    } catch {}
  };

  // Launch History tracking
  const [launchHistory, setLaunchHistory] = useState<Record<string, number>>(() => {
    try {
      const stored = localStorage.getItem('qs_launch_history');
      if (stored) return JSON.parse(stored);
    } catch {}
    return {};
  });

  // Layout & Navigation state:
  // Requirement: First time entering web AND closing & reopening web must ALWAYS show 'dashboard' (หน้าหลัก)
  const [currentTab, setCurrentTab] = useState<NavTab>(() => {
    try {
      // Clear legacy localStorage key so old persistent tab never overrides initial load
      localStorage.removeItem('qs_active_tab');
      const saved = sessionStorage.getItem('qs_active_tab');
      if (saved && VALID_NAV_TABS.includes(saved as NavTab)) {
        if (saved === 'announcements' && !isAdminMode) {
          return 'dashboard';
        }
        return saved as NavTab;
      }
    } catch {}
    return 'dashboard';
  });
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [language, setLanguage] = useState<'TH' | 'EN'>('TH');

  // Search & Filtering — always default to 'all' so all applications display directly on main dashboard
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<AppCategory>('all');

  const handleSelectCategory = (cat: AppCategory) => {
    setSelectedCategory(cat);
  };

  // Favorites (Stored in localStorage with sensible defaults, excluding deleted apps)
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const storedDeleted = localStorage.getItem('qs_deleted_app_ids');
      const deletedSet = new Set<string>(storedDeleted ? JSON.parse(storedDeleted) : []);
      const stored = localStorage.getItem('qs_favorites');
      if (stored !== null) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) return parsed.filter((id: string) => !deletedSet.has(id));
      }
      return ['app-express', 'app-boi-sw'].filter(id => !deletedSet.has(id));
    } catch {}
    return ['app-express', 'app-boi-sw'];
  });

  // Modals & Drawers
  const [selectedAppForLaunch, setSelectedAppForLaunch] = useState<EnterpriseApp | null>(null);
  const [quickActionModal, setQuickActionModal] = useState<{
    isOpen: boolean;
    type: 'helpdesk' | 'sspr' | 'access';
  }>({ isOpen: false, type: 'helpdesk' });
  const [systemStatusOpen, setSystemStatusOpen] = useState(false);
  const [googleSearchModalOpen, setGoogleSearchModalOpen] = useState(false);
  const [googleSearchInitialQuery, setGoogleSearchInitialQuery] = useState('');
  const [googleTranslateModalOpen, setGoogleTranslateModalOpen] = useState(false);

  // Centralized Navigation with State Reset & SessionStorage Synchronization
  const handleTabChange = (newTab: NavTab) => {
    const targetTab: NavTab =
      newTab === 'announcements' && !isAdmin
        ? 'dashboard'
        : newTab;
    console.log('[Qisheng Portal] Navigating to tab:', targetTab);
    try {
      sessionStorage.setItem('qs_active_tab', targetTab);
    } catch {}
    setSelectedAppForLaunch(null);
    setQuickActionModal({ isOpen: false, type: 'helpdesk' });
    setSystemStatusOpen(false);
    setGoogleSearchModalOpen(false);
    setGoogleTranslateModalOpen(false);
    setAppModalOpen(false);
    setEditingApp(null);
    setAppToDeleteId(null);
    setMobileSidebarOpen(false);
    setSearchQuery('');
    setCurrentTab(targetTab);
  };

  // App Log Icon Helper
  const getAppLogIcon = (category?: string, name?: string) => {
    const n = (name || '').toLowerCase();
    if (n.includes('express') || n.includes('บัญชี')) return Calculator;
    if (n.includes('tax') || n.includes('สรรพากร') || n.includes('ภาษี') || n.includes('etax')) return Landmark;
    if (n.includes('router') || n.includes('mikrotik') || n.includes('vpn') || n.includes('network')) return Network;
    if (n.includes('boi') || n.includes('visa')) return ReceiptText;
    if (n.includes('protrack') || n.includes('track') || n.includes('task')) return Layers;
    if (n.includes('drive') || n.includes('storage') || n.includes('cloud')) return HardDrive;
    return Activity;
  };

  // Launch App Handler: Records Central Activity Log immediately upon click
  const handleLaunchApp = (app: EnterpriseApp) => {
    if (!app || !app.id) return;
    const now = Date.now();
    const currentHost = currentUser.workstationHostname || 'QISHENG-122';
    const currentIp = currentUser.localIp || '192.168.7.122';
    const deviceId = getOrCreateClientDeviceId();

    // 1. Send event to Central Server Database (isolated per client)
    centralSyncService.recordActivityLog({
      appId: app.id,
      appName: app.name,
      appNameTh: app.nameTh,
      appUrl: app.url,
      category: app.category,
      currentUser,
      deviceId,
      status: 'launched',
      action: app.launchType === 'remote_rdp' ? 'Launched RDP Session' : 'Launched Web Application'
    });

    // 2. Requirement #1: Update per-machine recent activity logs (Strict local machine isolation)
    // "ถ้าเข้าลิงเดิมให้อัพเดทเวลาแทนเพิ่มเข้าไป" -> update timestamp instead of adding duplicate entry!
    setMachineActivityLogs((prev) => {
      const matchIdx = prev.findIndex(item => 
        (app.id && item.appId === app.id) ||
        (app.url && item.appUrl && item.appUrl.trim().toLowerCase() === app.url.trim().toLowerCase()) ||
        (item.appName && item.appName.trim().toLowerCase() === app.name.trim().toLowerCase())
      );

      let updatedList: ActivityLogItem[];
      if (matchIdx >= 0) {
        // App exists in history -> update timestamp and move to front
        const existing = prev[matchIdx];
        const updatedEntry: ActivityLogItem = {
          ...existing,
          appId: app.id,
          appName: app.name,
          appNameTh: app.nameTh || existing.appNameTh,
          appUrl: app.url || existing.appUrl,
          category: app.category || existing.category,
          timestamp: now,
          deviceId,
          workstationHostname: currentHost,
          clientIp: currentIp,
          userName: currentUser.name || 'General User',
          userRole: currentUser.role || 'user',
          status: 'launched',
          action: app.launchType === 'remote_rdp' ? 'Launched RDP Session' : 'Launched Web Application'
        };
        const remaining = prev.filter((_, idx) => idx !== matchIdx);
        updatedList = [updatedEntry, ...remaining].slice(0, 20);
      } else {
        // New app -> insert at front
        const newEntry: ActivityLogItem = {
          id: `log-${now}-${Math.random().toString(36).substring(2, 6)}`,
          appId: app.id,
          appName: app.name,
          appNameTh: app.nameTh,
          appUrl: app.url,
          category: app.category,
          deviceId,
          workstationHostname: currentHost,
          clientIp: currentIp,
          userName: currentUser.name || 'General User',
          userRole: currentUser.role || 'user',
          timestamp: now,
          status: 'launched',
          action: app.launchType === 'remote_rdp' ? 'Launched RDP Session' : 'Launched Web Application'
        };
        updatedList = [newEntry, ...prev].slice(0, 20);
      }

      try {
        localStorage.setItem('qs_local_machine_activity_logs_v4', JSON.stringify(updatedList));
      } catch {}
      return updatedList;
    });

    // For Remote RDP sessions or apps without a web URL, show launch modal (credentials/mstsc instructions)
    if (app.launchType === 'remote_rdp' || !app.url) {
      setSelectedAppForLaunch(app);
    }
    setLaunchHistory((prev) => {
      const updated = { ...prev, [app.id]: (prev[app.id] || 0) + 1 };
      try {
        localStorage.setItem('qs_launch_history', JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  // Theme Mode (Light / Dark) with persistence & <html> class synchronization
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('qs_theme_mode');
      if (saved !== null) {
        return saved === 'dark';
      }
    } catch {}
    return false;
  });

  useEffect(() => {
    try {
      localStorage.setItem('qs_theme_mode', darkMode ? 'dark' : 'light');
      if (darkMode) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
    } catch {}
  }, [darkMode]);

  const toggleDarkMode = () => {
    setDarkMode(prev => !prev);
  };

  // Corporate Calendar Data
  const [roomBookings] = useState<RoomBooking[]>(INITIAL_ROOM_BOOKINGS);

  // Persist favorites
  const toggleFavorite = (appId: string) => {
    setFavorites((prev) => {
      const updated = prev.includes(appId) ? prev.filter((id) => id !== appId) : [...prev, appId];
      try {
        localStorage.setItem('qs_favorites', JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  // Filter apps based on category and search query
  const filteredApps = useMemo(() => {
    return enterpriseApps.filter((app) => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch = 
        !q || 
        app.name.toLowerCase().includes(q) ||
        app.nameTh.toLowerCase().includes(q) ||
        app.description.toLowerCase().includes(q) ||
        app.descriptionTh.toLowerCase().includes(q) ||
        Boolean(app.badge && app.badge.toLowerCase().includes(q));

      const matchesCategory = selectedCategory === 'all' || selectedCategory === app.category;

      return matchesSearch && matchesCategory;
    });
  }, [enterpriseApps, searchQuery, selectedCategory]);

  // Requirement #2.1: Frequently Used & Favorites Apps Collection
  const frequentAndFavoriteApps = useMemo(() => {
    const favSet = new Set(favorites);
    const favs = enterpriseApps.filter((app) => favSet.has(app.id));

    // Also include frequent apps based on launch history that are not already in favs
    const frequent = enterpriseApps
      .filter((app) => !favSet.has(app.id) && (launchHistory[app.id] || 0) > 0)
      .sort((a, b) => (launchHistory[b.id] || 0) - (launchHistory[a.id] || 0));

    return [...favs, ...frequent];
  }, [enterpriseApps, favorites, launchHistory]);

  const favoriteApps = useMemo(() => {
    return enterpriseApps.filter((app) => favorites.includes(app.id));
  }, [enterpriseApps, favorites]);

  const getTabTitle = () => getNavTabTitle(currentTab, language);

  return (
    <div className={`min-h-screen ${darkMode ? 'dark bg-[#0B0F19] text-slate-100' : 'bg-[#F4F6F9] text-slate-900'} print:bg-white print:text-slate-900 flex font-sans antialiased transition-colors duration-200`}>
      {/* 1. Left Navigation Sidebar */}
      <Sidebar
        currentTab={currentTab}
        onSelectTab={handleTabChange}
        onOpenGoogleSearch={() => {
          setGoogleSearchInitialQuery(searchQuery);
          setGoogleSearchModalOpen(true);
        }}
        onOpenGoogleTranslate={() => setGoogleTranslateModalOpen(true)}
        language={language}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        isAdmin={isAdmin}
      />

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-72 print:pl-0 flex flex-col min-w-0">
        {/* 2. Top App Bar (Only [ชื่อเครื่อง | IP] Badge + Copy + Language Toggle + Admin Mode button + Theme Toggle) */}
        <Header
          machineInfo={machineInfo}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
          language={language}
          onToggleLanguage={() => setLanguage(l => l === 'TH' ? 'EN' : 'TH')}
          currentTabName={getTabTitle()}
          isAdmin={isAdmin}
          onOpenAdminPinModal={() => setAdminPinModalOpen(true)}
          onExitAdminMode={handleExitAdminMode}
          darkMode={darkMode}
          onToggleTheme={toggleDarkMode}
        />

        {/* Viewport Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 print:p-0 print:max-w-none max-w-[1440px] w-full mx-auto">
          {/* Advance 1-2 Day Corporate AC Cleaning Reminder Banner */}
          {showAcAdvanceReminderBanner && (
            <div className="mb-5 max-w-7xl mx-auto p-4 rounded-2xl bg-amber-50/95 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3 print:hidden">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/70 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                  <BellRing className="w-5 h-5" />
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="text-sm font-bold text-amber-950 dark:text-amber-100">
                    {language === 'TH'
                      ? 'แจ้งเตือนล่วงหน้า: มีกำหนดการล้างแอร์องค์กรในอีก 1–2 วัน'
                      : 'Advance Notice: Upcoming Corporate AC Cleaning (1–2 Days)'}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {upcomingAcReminders.map(({ asset, daysUntil, displayDate }) => {
                      const countdownText =
                        daysUntil === 0
                          ? language === 'TH'
                            ? 'วันนี้'
                            : 'Today'
                          : daysUntil === 1
                          ? language === 'TH'
                            ? 'พรุ่งนี้ (อีก 1 วัน)'
                            : 'Tomorrow (1 day)'
                          : language === 'TH'
                          ? 'อีก 2 วัน'
                          : 'In 2 days';
                      return (
                        <span
                          key={asset.id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/90 dark:bg-slate-900/80 border border-amber-200 dark:border-amber-800 text-xs font-semibold text-amber-900 dark:text-amber-200"
                        >
                          <AirVent className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                          <span>
                            {language === 'TH' ? asset.roomTh : asset.roomEn} ({asset.floor} · {asset.company})
                          </span>
                          <span className="font-mono tabular-nums text-amber-700 dark:text-amber-300">
                            {displayDate} · {countdownText}
                          </span>
                        </span>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    setCalendarFocusDateIso(upcomingAcReminders[0]?.dateIso || null);
                    handleTabChange('calendar');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  <CalendarIcon className="w-3.5 h-3.5" />
                  <span>{language === 'TH' ? 'ดูในปฏิทิน' : 'Open Calendar'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleTabChange('air-conditioners')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 hover:bg-amber-100/70 dark:hover:bg-amber-900/40 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <AirVent className="w-3.5 h-3.5" />
                  <span>{language === 'TH' ? 'หน้าแอร์องค์กร' : 'AC Schedule'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDismissAcReminderToday}
                  className="p-1.5 rounded-lg text-amber-700 dark:text-amber-300 hover:bg-amber-200/60 dark:hover:bg-amber-900/50 transition-colors cursor-pointer"
                  title={language === 'TH' ? 'รับทราบและซ่อนวันนี้' : 'Dismiss for today'}
                  aria-label="Dismiss reminder"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* 3. HOME VIEW: DASHBOARD */}
          {currentTab === 'dashboard' && (
            <div className="space-y-7 max-w-7xl mx-auto">
              {/* 1) Clean Welcome Banner (No 'สวัสดี, คุณ Corporate', Navigator Welcome description) */}
              <HeroClientInfo
                language={language}
                onOpenAnnouncements={() => setDailyAnnouncementModalOpen(true)}
                hasUnreadAnnouncements={!isDismissedToday}
              />


              {/* 2) Favorites Section (Requirement #2: Only favorites, no frequent apps, no count badge): HIDE completely when empty */}
              {favoriteApps.length > 0 && (
                <section className="space-y-3.5">
                  <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-500 dark:text-amber-400 flex items-center justify-center font-bold">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                      </div>
                      <h2 className="text-base font-bold text-slate-900 dark:text-white">
                        {language === 'TH' ? 'รายการโปรด' : 'Favorites'}
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        handleSelectCategory('all');
                        setSearchQuery('');
                        document.getElementById('dashboard-all-apps')?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="text-xs text-[#1E60D5] dark:text-blue-400 font-bold hover:underline cursor-pointer"
                    >
                      {language === 'TH' ? 'ดูระบบทั้งหมด →' : 'View all apps →'}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    {favoriteApps.map((app) => (
                      <AppCard
                        key={app.id}
                        app={app}
                        currentUserRole={currentUser.role}
                        isFavorite={favorites.includes(app.id)}
                        onToggleFavorite={toggleFavorite}
                        onLaunchApp={handleLaunchApp}
                        language={language}
                      />
                    ))}
                  </div>
                </section>
              )}

              {/* 3) Recent Activity (Isolated per machine, dedup with updated time, icons linked from all apps) */}
              <section className="space-y-3.5">
                <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-2xs space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
                    <div className="flex items-center gap-2">
                      <Activity className="w-4 h-4 text-[#1E60D5] dark:text-blue-400" />
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        {language === 'TH' ? 'ประวัติการเข้าใช้งานล่าสุด' : 'Recent App Activity'}
                      </h3>
                    </div>
                    <span className="text-[11px] text-slate-400 dark:text-slate-500 font-mono">
                      {currentUser.workstationHostname || currentUser.localIp || 'This Workstation'}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {machineActivityLogs && machineActivityLogs.length > 0 ? (
                      machineActivityLogs.slice(0, 5).map((log) => {
                        // Link icon & details from All Apps (enterpriseApps)
                        const matchedApp = enterpriseApps.find(a => 
                          (log.appId && a.id === log.appId) ||
                          (log.appUrl && a.url && a.url.toLowerCase() === log.appUrl.toLowerCase()) ||
                          (log.appName && a.name.toLowerCase() === log.appName.toLowerCase()) ||
                          (log.appNameTh && a.nameTh && a.nameTh.toLowerCase() === log.appNameTh.toLowerCase())
                        );

                        const resolvedIcon = resolveAppIcon(matchedApp);
                        const imgUrl = resolvedIcon.isCustom ? resolvedIcon.customIconUrl : null;
                        const AppIcon = (!resolvedIcon.isCustom && resolvedIcon.iconName && ICON_MAP[resolvedIcon.iconName]) || 
                          getAppLogIcon(log.category || matchedApp?.category, log.appName);

                        const displayName = language === 'TH' 
                          ? (matchedApp?.nameTh || log.appNameTh || log.appName) 
                          : (matchedApp?.name || log.appName);

                        const appUrl = matchedApp?.url || log.appUrl || '';
                        const isRdp = matchedApp?.launchType === 'remote_rdp' || appUrl.startsWith('rdp://');

                        const targetAppToLaunch: EnterpriseApp = matchedApp || {
                          id: log.appId || `app-${log.id}`,
                          name: log.appName,
                          nameTh: log.appNameTh || log.appName,
                          category: ((log.category && log.category !== 'all' ? log.category : 'accounting') as Exclude<AppCategory, 'all'>),
                          description: log.action || 'Application',
                          descriptionTh: log.action || 'แอปพลิเคชัน',
                          url: appUrl,
                          iconName: 'Activity',
                          launchType: isRdp ? 'remote_rdp' : 'web',
                          status: 'online',
                          allowedRoles: ['admin', 'user']
                        };

                        // Event Handler: Prevents event bubbling or form resets that could redirect back to home page
                        const handleOpenAppItem = (e: React.MouseEvent) => {
                          e.preventDefault();
                          e.stopPropagation();
                          if (isRdp || targetAppToLaunch.launchType === 'remote_rdp' || !appUrl) {
                            setSelectedAppForLaunch(targetAppToLaunch);
                            handleLaunchApp(targetAppToLaunch);
                            return;
                          }

                          // Open application URL in a new tab immediately
                          try {
                            const newWin = window.open(appUrl, '_blank', 'noopener,noreferrer');
                            if (newWin) newWin.focus();
                          } catch (err) {
                            console.error('Failed to open app URL:', err);
                          }
                          handleLaunchApp(targetAppToLaunch);
                        };

                        return (
                          <div 
                            key={log.id} 
                            onClick={handleOpenAppItem}
                            className="flex items-center justify-between p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer group"
                            title={appUrl ? `เปิด ${displayName}` : displayName}
                          >
                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                              {/* Clickable App Icon */}
                              <button
                                type="button"
                                onClick={handleOpenAppItem}
                                className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 bg-blue-50 dark:bg-blue-950/60 text-[#1E60D5] dark:text-blue-400 border border-blue-100 dark:border-blue-900/40 group-hover:bg-[#1E60D5] group-hover:text-white transition-all shadow-2xs overflow-hidden cursor-pointer"
                                title={displayName}
                              >
                                {imgUrl ? (
                                  <img 
                                    src={imgUrl} 
                                    alt={displayName} 
                                    className="w-5 h-5 object-contain rounded bg-white/90 p-0.5" 
                                    onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                                  />
                                ) : (
                                  <AppIcon className="w-4 h-4" />
                                )}
                              </button>

                              {/* Title and Clickable App / URL Links */}
                              <div className="min-w-0 flex-1">
                                {appUrl && !isRdp ? (
                                  <a
                                    href={appUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleLaunchApp(targetAppToLaunch);
                                    }}
                                    className="text-xs font-bold text-slate-800 dark:text-slate-200 hover:text-[#1E60D5] dark:hover:text-blue-400 group-hover:text-[#1E60D5] dark:group-hover:text-blue-400 transition-colors truncate block cursor-pointer"
                                    title={appUrl ? `เปิด ${displayName} (${appUrl})` : displayName}
                                  >
                                    {displayName}
                                  </a>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={handleOpenAppItem}
                                    className="text-xs font-bold text-left text-slate-800 dark:text-slate-200 hover:text-[#1E60D5] dark:hover:text-blue-400 group-hover:text-[#1E60D5] dark:group-hover:text-blue-400 transition-colors truncate block cursor-pointer"
                                  >
                                    {displayName}
                                  </button>
                                )}
                                <div className="text-[10px] text-slate-400 dark:text-slate-500 flex items-center gap-1.5 truncate mt-0.5">
                                  <span>{log.userName || 'User'}</span>
                                  <span>•</span>
                                  <span className="font-mono text-slate-500 dark:text-slate-400">{log.workstationHostname || log.clientIp}</span>
                                  {appUrl && !isRdp && (
                                    <>
                                      <span>•</span>
                                      <a
                                        href={appUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleLaunchApp(targetAppToLaunch);
                                        }}
                                        className="text-[#1E60D5] dark:text-blue-400 hover:underline font-mono truncate max-w-[130px] sm:max-w-[200px] inline-flex items-center gap-0.5 cursor-pointer"
                                        title={`เปิด URL: ${appUrl}`}
                                      >
                                        <span>{appUrl.replace(/^https?:\/\//, '')}</span>
                                        <ArrowUpRight className="w-2.5 h-2.5 shrink-0" />
                                      </a>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>
                            <div className="text-right shrink-0 ml-2 flex items-center gap-2">
                              <div>
                                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono block">
                                  {centralSyncService.formatRelativeTime(log.timestamp, language)}
                                </span>
                                <span className="text-[9px] px-1.5 py-0.2 rounded font-bold uppercase tracking-wider bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/60">
                                  {log.status || 'Active'}
                                </span>
                              </div>
                              {appUrl && !isRdp && (
                                <a
                                  href={appUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleLaunchApp(targetAppToLaunch);
                                  }}
                                  className="p-1 rounded-lg text-slate-400 hover:text-[#1E60D5] dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center justify-center cursor-pointer"
                                  title={language === 'TH' ? `เปิดลิงก์: ${appUrl}` : `Open link: ${appUrl}`}
                                >
                                  <ArrowUpRight className="w-3.5 h-3.5" />
                                </a>
                              )}
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <div className="text-center py-5 text-xs text-slate-400 dark:text-slate-500 space-y-1">
                        <Activity className="w-6 h-6 mx-auto text-slate-300 dark:text-slate-600" />
                        <p>{language === 'TH' ? 'ยังไม่มีประวัติการเข้าใช้งานล่าสุด' : 'No recent activity recorded yet'}</p>
                        <p className="text-[11px] text-slate-400">{language === 'TH' ? 'คลิกเปิดแอปพลิเคชันเพื่อบันทึกประวัติเข้าสู่ระบบเครื่องนี้' : 'Click any app to record activity on this machine'}</p>
                      </div>
                    )}
                  </div>
                </div>
              </section>

              {/* 4) Complete List of All Applications on Main Dashboard */}
              <section id="dashboard-all-apps" className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold">
                      <Grid className="w-3.5 h-3.5" />
                    </div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      {language === 'TH' ? 'แอปพลิเคชันทั้งหมด' : 'All Applications'}
                    </h2>
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/40 text-[#1E60D5] dark:text-blue-300">
                      {filteredApps.length} {language === 'TH' ? 'ระบบ' : 'apps'}
                    </span>
                  </div>
                </div>

                {/* Category Tabs & Search Bar / Add App Button */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  {/* 5 Tabs: 1) ทั้งหมด (All) 2) บัญชี (Accounting) 3) BOI 4) IT 5) ระบบราชการ & ธนาคาร */}
                  <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-2xs overflow-x-auto">
                    {APP_CATEGORY_TABS.map((tab) => {
                      const Icon = tab.icon;
                      const isActive = selectedCategory === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => {
                            handleSelectCategory(tab.id);
                            setSearchQuery('');
                          }}
                          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                            isActive
                              ? 'bg-[#1E60D5] text-white shadow-xs'
                              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          <span>{language === 'TH' ? tab.labelTh : tab.labelEn}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Right: Search Input & Admin "+ Add App" Button */}
                  <div className="flex items-center gap-2">
                    <div className="relative min-w-[180px] sm:w-60 shrink-0">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={language === 'TH' ? 'ค้นหาระบบงาน, เว็บไซต์...' : 'Search apps...'}
                        className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-[#1E60D5] dark:focus:border-blue-500 transition-colors shadow-2xs"
                      />
                    </div>

                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingApp(null);
                          setAppModalOpen(true);
                        }}
                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1E60D5] hover:bg-blue-700 text-white text-xs font-bold transition-all shadow-xs shrink-0 cursor-pointer"
                        title={language === 'TH' ? 'เพิ่มแอปพลิเคชันองค์กรใหม่' : 'Add new enterprise app'}
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{language === 'TH' ? '+ เพิ่มแอป' : '+ Add App'}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Unified Apps Grid using AppCard for all categories including Government & Banking */}
                <div>
                  {filteredApps.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                      {filteredApps.map((app) => (
                        <AppCard
                          key={app.id}
                          app={app}
                          currentUserRole={currentUser.role}
                          isFavorite={favorites.includes(app.id)}
                          onToggleFavorite={toggleFavorite}
                          onLaunchApp={handleLaunchApp}
                          language={language}
                          isAdmin={isAdmin}
                          onEditApp={(appToEdit) => {
                            setEditingApp(appToEdit);
                            setAppModalOpen(true);
                          }}
                          onDeleteApp={(appIdToDelete) => {
                            setAppToDeleteId(appIdToDelete);
                          }}
                        />
                      ))}
                    </div>
                  ) : (
                    /* Clean empty state prepared for real apps */
                    <div className="py-16 px-6 text-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-2xs space-y-4 max-w-xl mx-auto my-4">
                      <div className="w-14 h-14 mx-auto rounded-2xl bg-blue-50 dark:bg-blue-950/60 border border-blue-100 dark:border-blue-900/60 flex items-center justify-center text-[#1E60D5] dark:text-blue-400">
                        {selectedCategory === 'accounting' ? (
                          <Calculator className="w-7 h-7" />
                        ) : selectedCategory === 'boi' ? (
                          <ReceiptText className="w-7 h-7" />
                        ) : selectedCategory === 'it' ? (
                          <Network className="w-7 h-7" />
                        ) : selectedCategory === 'external' ? (
                          <Landmark className="w-7 h-7" />
                        ) : (
                          <Grid className="w-7 h-7" />
                        )}
                      </div>
                      <div className="space-y-1">
                        <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">
                          {language === 'TH' 
                            ? `ยังไม่มีระบบงาน${selectedCategory === 'all' ? '' : `ในหมวด ${selectedCategory === 'accounting' ? 'บัญชี (Accounting)' : selectedCategory === 'boi' ? 'BOI' : selectedCategory === 'it' ? 'IT' : 'ระบบราชการ & ธนาคาร'}`}`
                            : `No applications found`}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                          {language === 'TH'
                            ? 'เว้นพื้นที่ว่างเตรียมรับลิงก์ระบบงานจริงขององค์กร ผู้ดูแลระบบสามารถกดปุ่ม "+ เพิ่มแอป" เพื่อเพิ่มลิงก์ใช้งาน'
                            : 'Clean empty space reserved for real corporate application links. Administrators can use "+ Add App" to add links.'}
                        </p>
                      </div>
                      {isAdmin && (
                        <div className="pt-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingApp(null);
                              setAppModalOpen(true);
                            }}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1E60D5] hover:bg-blue-700 text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
                          >
                            <Plus className="w-4 h-4" />
                            <span>
                              {language === 'TH' 
                                ? `+ เพิ่มแอป${selectedCategory === 'all' ? '' : `ในหมวด ${selectedCategory === 'accounting' ? 'บัญชี' : selectedCategory === 'boi' ? 'BOI' : selectedCategory === 'it' ? 'IT' : 'ราชการ & ธนาคาร'}`}` 
                                : `+ Add App`}
                            </span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </section>
            </div>
          )}

          {/* 4. QISHENG GROUP AFFILIATES VIEW */}
          {currentTab === 'affiliates' && (
            <AffiliatesView
              affiliates={affiliates}
              onAddAffiliate={handleAddAffiliate}
              onUpdateAffiliate={handleUpdateAffiliate}
              onDeleteAffiliate={handleDeleteAffiliate}
              onResetAffiliates={handleResetAffiliates}
              language={language}
              isAdmin={isAdmin}
              onOpenAdminPinModal={() => setAdminPinModalOpen(true)}
            />
          )}

          {/* 5. VENDOR CONTACT VIEW */}
          {currentTab === 'vendor-contact' && (
            <VendorContactView
              vendors={vendorContacts}
              onAddVendor={handleAddVendor}
              onUpdateVendor={handleUpdateVendor}
              onDeleteVendor={handleDeleteVendor}
              onResetDefaultVendors={handleResetVendors}
              onSaveQuotation={handleSaveVendorQuotation}
              onDeleteQuotation={handleDeleteVendorQuotation}
              isAdmin={isAdmin}
              language={language}
              onOpenAdminPinModal={() => setAdminPinModalOpen(true)}
            />
          )}

          {/* 6. CALENDAR VIEW */}
          {currentTab === 'calendar' && (
            <CalendarView
              key="calendar"
              roomBookings={roomBookings}
              airConditionerBookings={airConditioners}
              companyHolidays={companyHolidays}
              onSaveCompanyHoliday={handleSaveCompanyHoliday}
              onSaveAllCompanyHolidays={handleSaveAllCompanyHolidays}
              onDeleteCompanyHoliday={handleDeleteCompanyHoliday}
              onResetCompanyHolidays={handleResetCompanyHolidays}
              focusDateIso={calendarFocusDateIso}
              onOpenAirConditioners={() => handleTabChange('air-conditioners')}
              language={language}
              isAdmin={isAdmin}
            />
          )}

          {/* 6.5. AIR CONDITIONER ASSET VIEW */}
          {currentTab === 'air-conditioners' && (
            <AirConditionerView
              language={language}
              assets={airConditioners}
              isAdmin={isAdmin}
              onSaveAsset={handleSaveAirConditioner}
              onSaveAssetsBatch={handleSaveAirConditionersBatch}
              onResetAssets={handleResetAirConditioners}
              onOpenAdminPinModal={() => setAdminPinModalOpen(true)}
              onNavigateToCalendar={(dateIso) => {
                setCalendarFocusDateIso(dateIso || null);
                handleTabChange('calendar');
              }}
            />
          )}

          {/* 7. MANAGE ANNOUNCEMENTS VIEW (Requirement #4.2: Admin Announcements Management) */}
          {currentTab === 'announcements' && (
            <AnnouncementsView
              announcements={announcements}
              language={language}
              isAdmin={isAdmin}
              onAddAnnouncement={handleAddAnnouncement}
              onDeleteAnnouncement={handleDeleteAnnouncement}
            />
          )}
        </main>
      </div>

      {/* App Launch Modal */}
      <AppLaunchModal
        app={selectedAppForLaunch}
        currentUser={currentUser}
        onClose={() => setSelectedAppForLaunch(null)}
        language={language}
      />

      {/* Admin App Manage Modal (Requirement #4: Create / Edit App) */}
      <AppManageModal
        isOpen={appModalOpen}
        editingApp={editingApp}
        defaultCategory={selectedCategory === 'all' ? 'accounting' : selectedCategory}
        onClose={() => {
          setAppModalOpen(false);
          setEditingApp(null);
        }}
        onSaveApp={handleSaveApp}
        language={language}
      />

      {/* Admin Delete App Confirmation Modal */}
      {appToDeleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="relative w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <div className="text-center">
              <h3 className="font-bold text-base text-slate-900 dark:text-white">
                {language === 'TH' ? 'ยืนยันการลบแอปพลิเคชัน' : 'Confirm Application Deletion'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {language === 'TH' 
                  ? `คุณต้องการลบแอปพลิเคชัน "${enterpriseApps.find(a => a.id === appToDeleteId)?.name || 'นี้'}" ออกจากพอร์ทัลใช่หรือไม่?` 
                  : `Are you sure you want to remove "${enterpriseApps.find(a => a.id === appToDeleteId)?.name || 'this app'}" from the digital portal?`}
              </p>
            </div>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setAppToDeleteId(null);
                }}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
              >
                {language === 'TH' ? 'ยกเลิก' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  handleDeleteApp(appToDeleteId);
                }}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-all shadow-md cursor-pointer"
              >
                {language === 'TH' ? 'ยืนยันลบ' : 'Delete App'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Actions Modal */}
      <QuickActionsModal
        isOpen={quickActionModal.isOpen}
        initialType={quickActionModal.type}
        currentUser={currentUser}
        machineInfo={machineInfo}
        apps={enterpriseApps}
        onClose={() => setQuickActionModal({ isOpen: false, type: 'helpdesk' })}
        language={language}
      />

      {/* System Status Drawer */}
      <SystemStatusDrawer
        isOpen={systemStatusOpen}
        onClose={() => setSystemStatusOpen(false)}
        language={language}
      />

      {/* Google Search Modal */}
      <GoogleSearchModal
        isOpen={googleSearchModalOpen}
        onClose={() => setGoogleSearchModalOpen(false)}
        initialQuery={googleSearchInitialQuery}
        language={language}
      />

      {/* Google Translate Modal */}
      <GoogleTranslateModal
        isOpen={googleTranslateModalOpen}
        onClose={() => setGoogleTranslateModalOpen(false)}
        language={language}
      />

      {/* Admin PIN Unlock Modal (PIN 1111 Mode) */}
      <AdminPinModal
        isOpen={adminPinModalOpen}
        onClose={() => setAdminPinModalOpen(false)}
        onSuccess={handleAdminPinSuccess}
        language={language}
      />

      {/* Daily Announcement Modal (Daily Auto-popup / Dismissed by Date in LocalStorage) */}
      <DailyAnnouncementModal
        isOpen={dailyAnnouncementModalOpen}
        onClose={handleDismissAnnouncementToday}
        onDismissToday={handleDismissAnnouncementToday}
        announcements={announcements}
        language={language}
      />
    </div>
  );
}

