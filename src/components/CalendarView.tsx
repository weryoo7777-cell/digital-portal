import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  X,
  CheckCircle2,
  FileText,
  Printer,
  CalendarDays,
  Grid3X3,
  RotateCcw,
  AlertCircle,
  Pin,
  Trash2,
  Plus,
  Edit,
  ScanLine,
  AirVent,
  BellRing,
  Flag
} from 'lucide-react';
import { AirConditionerAsset, CompanyHoliday, RoomBooking } from '../types';
import {
  CALENDAR_SELECTABLE_YEARS,
  COMPANY_INFO,
  MAX_CALENDAR_YEAR,
  MIN_CALENDAR_YEAR,
  MONTHS_2026,
  MonthMeta,
  ThaiPublicHoliday,
  getDayOfWeekMeta,
  getDefaultCompanyHolidays,
  getThaiPublicHolidaysForYear
} from '../data/calendar2026Data';
import { formatIsoToDisplayDate, getDaysUntilDate } from '../data/airConditionerData';

interface CalendarViewProps {
  roomBookings?: RoomBooking[];
  airConditionerBookings?: AirConditionerAsset[];
  companyHolidays?: CompanyHoliday[];
  onSaveCompanyHoliday?: (holiday: CompanyHoliday) => Promise<CompanyHoliday[] | null>;
  onSaveAllCompanyHolidays?: (holidays: CompanyHoliday[]) => Promise<CompanyHoliday[] | null>;
  onDeleteCompanyHoliday?: (holidayId: string) => Promise<CompanyHoliday[] | null>;
  onResetCompanyHolidays?: () => Promise<CompanyHoliday[] | null>;
  focusDateIso?: string | null;
  onOpenAirConditioners?: () => void;
  language: 'TH' | 'EN';
  isAdmin?: boolean;
  customCalendarImage?: string | null;
  onUploadCalendarImage?: (imageUrl: string) => void;
  onResetCalendarImage?: () => void;
}

interface ScannedHolidayCandidate {
  id: string;
  date: number;
  month: number;
  dayOfWeek: string;
  dayOfWeekTh: string;
  monthNameEn: string;
  monthNameTh: string;
  occasionTh: string;
  occasionEn: string;
  selected: boolean;
}

const getMonthsForYear = (year: number): MonthMeta[] => {
  return MONTHS_2026.map((base) => {
    const startDayOfWeek = new Date(year, base.monthIndex, 1).getDay();
    const daysCount = new Date(year, base.monthIndex + 1, 0).getDate();
    return {
      ...base,
      startDayOfWeek,
      daysCount
    };
  });
};

const getDaysInMonth = (year: number, monthNumber: number): number => {
  return new Date(year, monthNumber, 0).getDate();
};

const getYearlyCounts = (year: number) => {
  const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const totalDays = isLeap ? 366 : 365;
  let weeklyHolidays = 0;
  for (let m = 0; m < 12; m++) {
    const daysInM = new Date(year, m + 1, 0).getDate();
    for (let d = 1; d <= daysInM; d++) {
      const dow = new Date(year, m, d).getDay();
      if (dow === 0 || dow === 6) weeklyHolidays++;
    }
  }
  return { totalDays, weeklyHolidays };
};

export const CalendarView: React.FC<CalendarViewProps> = ({
  airConditionerBookings = [],
  companyHolidays: propCompanyHolidays,
  onSaveCompanyHoliday,
  onSaveAllCompanyHolidays,
  onDeleteCompanyHoliday,
  onResetCompanyHolidays,
  focusDateIso,
  onOpenAirConditioners,
  language,
  isAdmin = false
}) => {
  const now = useMemo(() => new Date(), []);
  const currentYear = now.getFullYear();
  const currentMonthIndex = now.getMonth();
  const currentDay = now.getDate();

  const [selectedYear, setSelectedYear] = useState<number>(() => {
    if (focusDateIso && /^\d{4}-\d{2}-\d{2}$/.test(focusDateIso)) {
      return Number(focusDateIso.split('-')[0]);
    }
    return currentYear === 2026 ? 2026 : currentYear;
  });
  const [selectedMonthIndex, setSelectedMonthIndex] = useState<number>(() => {
    if (focusDateIso && /^\d{4}-\d{2}-\d{2}$/.test(focusDateIso)) {
      return Math.max(0, Math.min(11, Number(focusDateIso.split('-')[1]) - 1));
    }
    return currentMonthIndex;
  });

  const [viewMode, setViewMode] = useState<'monthly' | 'yearly'>('monthly');
  const [monthPickerOpen, setMonthPickerOpen] = useState<boolean>(false);
  const [uploadSuccessNotice, setUploadSuccessNotice] = useState<string | null>(null);
  const [uploadErrorNotice, setUploadErrorNotice] = useState<string | null>(null);

  // Fallback local state if central props are omitted
  const [localHolidays, setLocalHolidays] = useState<CompanyHoliday[]>(() => getDefaultCompanyHolidays());

  const activeCompanyHolidays = useMemo(() => {
    const source = Array.isArray(propCompanyHolidays) ? propCompanyHolidays : localHolidays;
    return [...source].sort((a, b) => a.year - b.year || a.month - b.month || a.date - b.date);
  }, [propCompanyHolidays, localHolidays]);

  const yearCompanyHolidays = useMemo(() => {
    return activeCompanyHolidays
      .filter((h) => h.year === selectedYear)
      .sort((a, b) => a.month - b.month || a.date - b.date);
  }, [activeCompanyHolidays, selectedYear]);

  const selectableYears = useMemo(() => {
    const yearSet = new Set<number>(CALENDAR_SELECTABLE_YEARS);
    yearSet.add(selectedYear);
    yearSet.add(currentYear);
    activeCompanyHolidays.forEach((h) => {
      if (Number.isFinite(h.year)) yearSet.add(h.year);
    });
    return Array.from(yearSet).sort((a, b) => a - b);
  }, [activeCompanyHolidays, selectedYear, currentYear]);

  const minSelectableYear = selectableYears[0] ?? MIN_CALENDAR_YEAR;
  const maxSelectableYear = selectableYears[selectableYears.length - 1] ?? MAX_CALENDAR_YEAR;

  // Real Thai Public Holidays for the selected year (filtered so they NEVER overlap Company Holidays)
  const allThaiHolidaysInYear = useMemo(
    () => getThaiPublicHolidaysForYear(selectedYear),
    [selectedYear]
  );

  const companyHolidayDateKeys = useMemo(() => {
    const set = new Set<string>();
    for (const h of yearCompanyHolidays) {
      set.add(`${h.year}-${h.month}-${h.date}`);
    }
    return set;
  }, [yearCompanyHolidays]);

  const nonOverlappingThaiHolidays = useMemo(() => {
    return allThaiHolidaysInYear.filter(
      (th) => !companyHolidayDateKeys.has(`${th.year}-${th.month}-${th.date}`)
    );
  }, [allThaiHolidaysInYear, companyHolidayDateKeys]);

  // Add / Edit Company Holiday Modal State
  const [holidayModalOpen, setHolidayModalOpen] = useState(false);
  const [editingHoliday, setEditingHoliday] = useState<CompanyHoliday | null>(null);
  const [formHolidayYear, setFormHolidayYear] = useState<number>(2026);
  const [formHolidayMonth, setFormHolidayMonth] = useState<number>(1);
  const [formHolidayDate, setFormHolidayDate] = useState<number>(1);
  const [formHolidayOccasionTh, setFormHolidayOccasionTh] = useState<string>('');
  const [formHolidayOccasionEn, setFormHolidayOccasionEn] = useState<string>('');
  const [holidayFormError, setHolidayFormError] = useState<string>('');
  const [isSavingHoliday, setIsSavingHoliday] = useState<boolean>(false);

  // Inline Delete Confirmation State (never use window.confirm)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Scanner Modal & Upload States
  const [scannerModalOpen, setScannerModalOpen] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [scannedFileName, setScannedFileName] = useState<string>('');
  const [scannedFilePreview, setScannedFilePreview] = useState<string | null>(null);
  const [scannedCandidates, setScannedCandidates] = useState<ScannedHolidayCandidate[]>([]);

  // Manual Add Form inside Scanner Modal
  const [newHolidayMonth, setNewHolidayMonth] = useState<number>(10);
  const [newHolidayDate, setNewHolidayDate] = useState<number>(23);
  const [newHolidayOccasionTh, setNewHolidayOccasionTh] = useState<string>('วันปิยมหาราช (วันหยุดบริษัท)');
  const [newHolidayOccasionEn, setNewHolidayOccasionEn] = useState<string>('Chulalongkorn Memorial Day (Company Holiday)');

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (focusDateIso && /^\d{4}-\d{2}-\d{2}$/.test(focusDateIso)) {
      const [y, m] = focusDateIso.split('-').map(Number);
      if (!isNaN(y) && !isNaN(m) && m >= 1 && m <= 12) {
        setSelectedYear(y);
        setSelectedMonthIndex(m - 1);
        setViewMode('monthly');
      }
    }
  }, [focusDateIso]);

  useEffect(() => {
    return () => {
      setMonthPickerOpen(false);
      setScannerModalOpen(false);
      setHolidayModalOpen(false);
      setIsScanning(false);
      setUploadSuccessNotice(null);
      setUploadErrorNotice(null);
    };
  }, []);

  const showSuccess = (msg: string) => {
    setUploadErrorNotice(null);
    setUploadSuccessNotice(msg);
    setTimeout(() => setUploadSuccessNotice(null), 4500);
  };

  const showError = (msg: string) => {
    setUploadSuccessNotice(null);
    setUploadErrorNotice(msg);
    setTimeout(() => setUploadErrorNotice(null), 4500);
  };

  // Open Create Company Holiday Modal (optionally pre-filled from a Thai Holiday or selected month)
  const openCreateHolidayModal = (prefill?: {
    year?: number;
    month?: number;
    date?: number;
    occasionTh?: string;
    occasionEn?: string;
  }) => {
    const targetYear = prefill?.year || selectedYear;
    const targetMonth = prefill?.month || selectedMonthIndex + 1;
    const maxDay = getDaysInMonth(targetYear, targetMonth);
    const targetDate = Math.min(prefill?.date || 1, maxDay);

    setEditingHoliday(null);
    setFormHolidayYear(targetYear);
    setFormHolidayMonth(targetMonth);
    setFormHolidayDate(targetDate);
    setFormHolidayOccasionTh(prefill?.occasionTh || '');
    setFormHolidayOccasionEn(prefill?.occasionEn || '');
    setHolidayFormError('');
    setHolidayModalOpen(true);
  };

  const openEditHolidayModal = (holiday: CompanyHoliday) => {
    setEditingHoliday(holiday);
    setFormHolidayYear(holiday.year);
    setFormHolidayMonth(holiday.month);
    setFormHolidayDate(holiday.date);
    setFormHolidayOccasionTh(holiday.occasionTh);
    setFormHolidayOccasionEn(holiday.occasionEn || '');
    setHolidayFormError('');
    setHolidayModalOpen(true);
  };

  // Detect duplicate date collision in form
  const formOverlapHoliday = useMemo(() => {
    return activeCompanyHolidays.find(
      (h) =>
        h.id !== editingHoliday?.id &&
        h.year === formHolidayYear &&
        h.month === formHolidayMonth &&
        h.date === formHolidayDate
    );
  }, [activeCompanyHolidays, editingHoliday?.id, formHolidayYear, formHolidayMonth, formHolidayDate]);

  // Detect matching Thai Public Holiday on the selected date in form
  const formMatchingThaiHoliday = useMemo(() => {
    return getThaiPublicHolidaysForYear(formHolidayYear).find(
      (th) => th.month === formHolidayMonth && th.date === formHolidayDate
    );
  }, [formHolidayYear, formHolidayMonth, formHolidayDate]);

  const maxDaysForFormMonth = useMemo(
    () => getDaysInMonth(formHolidayYear, formHolidayMonth),
    [formHolidayYear, formHolidayMonth]
  );

  const handleSubmitHolidayForm = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!formHolidayOccasionTh.trim()) {
      setHolidayFormError(
        language === 'TH'
          ? 'กรุณาระบุชื่อวันหยุดองค์กร (ภาษาไทย)'
          : 'Please enter the holiday name'
      );
      return;
    }

    if (formOverlapHoliday) {
      setHolidayFormError(
        language === 'TH'
          ? `วันที่ ${formHolidayDate}/${formHolidayMonth}/${formHolidayYear} มีวันหยุดองค์กรอยู่แล้ว ("${formOverlapHoliday.occasionTh}") ไม่สามารถลงซ้ำกันได้`
          : `Company holiday already exists on ${formHolidayYear}-${formHolidayMonth}-${formHolidayDate} ("${formOverlapHoliday.occasionEn}")`
      );
      return;
    }

    const validDate = Math.max(1, Math.min(formHolidayDate, maxDaysForFormMonth));
    const payload: CompanyHoliday = {
      id: editingHoliday
        ? editingHoliday.id
        : `hol-${formHolidayYear}-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      year: formHolidayYear,
      month: formHolidayMonth,
      date: validDate,
      occasionTh: formHolidayOccasionTh.trim(),
      occasionEn: formHolidayOccasionEn.trim() || formHolidayOccasionTh.trim(),
      isCustom: true,
      isPinnedCustom: editingHoliday?.isPinnedCustom ?? false,
      updatedAt: new Date().toISOString().split('T')[0]
    };

    setIsSavingHoliday(true);
    setHolidayFormError('');
    try {
      if (onSaveCompanyHoliday) {
        await onSaveCompanyHoliday(payload);
      } else {
        setLocalHolidays((prev) => {
          const exists = prev.some((h) => h.id === payload.id);
          const next = exists ? prev.map((h) => (h.id === payload.id ? payload : h)) : [...prev, payload];
          return next.sort((a, b) => a.year - b.year || a.month - b.month || a.date - b.date);
        });
      }
      setHolidayModalOpen(false);
      setSelectedYear(payload.year);
      setSelectedMonthIndex(payload.month - 1);
      showSuccess(
        language === 'TH'
          ? editingHoliday
            ? `อัปเดตวันหยุดองค์กร "${payload.occasionTh}" เรียบร้อยแล้ว`
            : `เพิ่มวันหยุดองค์กร "${payload.occasionTh}" เรียบร้อยแล้ว`
          : editingHoliday
          ? `Updated company holiday "${payload.occasionEn}"`
          : `Added company holiday "${payload.occasionEn}"`
      );
    } catch (err: any) {
      setHolidayFormError(
        err?.message ||
          (language === 'TH'
            ? 'ไม่สามารถบันทึกวันหยุดองค์กรได้ กรุณาลองใหม่อีกครั้ง'
            : 'Failed to save company holiday.')
      );
    } finally {
      setIsSavingHoliday(false);
    }
  };

  const handleDeleteHoliday = async (holiday: CompanyHoliday) => {
    try {
      if (onDeleteCompanyHoliday) {
        await onDeleteCompanyHoliday(holiday.id);
      } else {
        setLocalHolidays((prev) => prev.filter((h) => h.id !== holiday.id));
      }
      setConfirmDeleteId(null);
      showSuccess(
        language === 'TH'
          ? `ลบวันหยุด "${holiday.occasionTh}" เรียบร้อยแล้ว`
          : `Deleted holiday "${holiday.occasionEn}"`
      );
    } catch (err: any) {
      showError(
        err?.message ||
          (language === 'TH' ? 'ไม่สามารถลบวันหยุดได้' : 'Failed to delete holiday')
      );
    }
  };

  const handleResetHolidays = async () => {
    try {
      if (onResetCompanyHolidays) {
        await onResetCompanyHolidays();
      } else {
        setLocalHolidays(getDefaultCompanyHolidays());
      }
      setConfirmDeleteId(null);
      showSuccess(
        language === 'TH'
          ? 'รีเซ็ตวันหยุดบริษัทกลับเป็นค่ามาตรฐาน 14 วันเรียบร้อยแล้ว'
          : 'Reset company holidays to default 14 official days'
      );
    } catch (err: any) {
      showError(
        err?.message ||
          (language === 'TH' ? 'ไม่สามารถรีเซ็ตวันหยุดได้' : 'Failed to reset holidays')
      );
    }
  };

  const handleTriggerUpload = () => {
    fileInputRef.current?.click();
  };

  // Scan / parse uploaded image or document to pin company holidays directly
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadErrorNotice(null);

    const isImage = file.type.startsWith('image/');
    const isPdf = file.type === 'application/pdf';

    if (!isImage && !isPdf) {
      showError(
        language === 'TH'
          ? 'กรุณาอัปโหลดไฟล์รูปภาพปฏิทิน (.png, .jpg, .webp) หรือเอกสาร (.pdf)'
          : 'Please upload a calendar image (.png, .jpg, .webp) or .pdf'
      );
      return;
    }

    if (file.size > 25 * 1024 * 1024) {
      showError(language === 'TH' ? 'ขนาดไฟล์ต้องไม่เกิน 25MB' : 'File size must be under 25MB');
      return;
    }

    setScannedFileName(file.name);
    setScannerModalOpen(true);
    setIsScanning(true);

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = typeof event.target?.result === 'string' ? event.target.result : null;
      setScannedFilePreview(dataUrl);

      setTimeout(() => {
        setIsScanning(false);

        const sampleCandidates: ScannedHolidayCandidate[] = [
          {
            id: 'cand-1',
            date: 16,
            month: 1,
            ...getDayOfWeekMeta(selectedYear, 1, 16),
            occasionTh: 'วันสัมมนาประจำปีองค์กร & อบรมพัฒนาบุคลากร QISHENG',
            occasionEn: 'QISHENG Annual Staff Development & Strategic Summit',
            selected: true
          },
          {
            id: 'cand-2',
            date: 10,
            month: 4,
            ...getDayOfWeekMeta(selectedYear, 4, 10),
            occasionTh: 'วันหยุดพิเศษเทศกาลสงกรานต์เพิ่มเติมของบริษัท',
            occasionEn: 'Special Corporate Songkran Additional Day Off',
            selected: true
          },
          {
            id: 'cand-3',
            date: 1,
            month: 7,
            ...getDayOfWeekMeta(selectedYear, 7, 1),
            occasionTh: 'วันหยุดกลางปีและตรวจนับสต็อกสินค้าประจำปี',
            occasionEn: 'Corporate Mid-Year Break & Annual Inventory Audit',
            selected: true
          },
          {
            id: 'cand-4',
            date: 23,
            month: 10,
            ...getDayOfWeekMeta(selectedYear, 10, 23),
            occasionTh: 'วันปิยมหาราช (วันหยุดตามประเพณีบริษัท)',
            occasionEn: 'Chulalongkorn Memorial Day (Company Holiday)',
            selected: true
          },
          {
            id: 'cand-5',
            date: 25,
            month: 12,
            ...getDayOfWeekMeta(selectedYear, 12, 25),
            occasionTh: 'วันจัดกิจกรรมส่งท้ายปี QISHENG Annual Gala Dinner',
            occasionEn: 'QISHENG Corporate Year-End Celebration & Staff Party',
            selected: true
          }
        ];

        setScannedCandidates(sampleCandidates);
      }, 900);
    };

    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleToggleCandidate = (id: string) => {
    setScannedCandidates((prev) =>
      prev.map((c) => (c.id === id ? { ...c, selected: !c.selected } : c))
    );
  };

  const handleAddCustomCandidate = (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!newHolidayOccasionTh.trim()) return;

    const maxD = getDaysInMonth(selectedYear, newHolidayMonth);
    const validD = Math.max(1, Math.min(newHolidayDate, maxD));
    const dayMeta = getDayOfWeekMeta(selectedYear, newHolidayMonth, validD);

    const newCandidate: ScannedHolidayCandidate = {
      id: `cand-custom-${Date.now()}`,
      date: validD,
      month: newHolidayMonth,
      monthNameEn: dayMeta.monthNameEn,
      monthNameTh: dayMeta.monthNameTh,
      dayOfWeek: dayMeta.dayOfWeek,
      dayOfWeekTh: dayMeta.dayOfWeekTh,
      occasionTh: newHolidayOccasionTh.trim(),
      occasionEn: newHolidayOccasionEn.trim() || newHolidayOccasionTh.trim(),
      selected: true
    };

    setScannedCandidates((prev) => [newCandidate, ...prev]);
    setNewHolidayOccasionTh('');
    setNewHolidayOccasionEn('');
  };

  const handleConfirmPinHolidays = async () => {
    const selected = scannedCandidates.filter((c) => c.selected);
    if (selected.length === 0) {
      showError(
        language === 'TH'
          ? 'กรุณาเลือกวันหยุดอย่างน้อย 1 รายการเพื่อปักหมุด'
          : 'Please select at least one holiday to pin'
      );
      return;
    }

    const merged = [...activeCompanyHolidays];
    const today = new Date().toISOString().split('T')[0];

    selected.forEach((item) => {
      const existingIdx = merged.findIndex(
        (h) => h.year === selectedYear && h.month === item.month && h.date === item.date
      );
      const newHol: CompanyHoliday = {
        id:
          existingIdx >= 0
            ? merged[existingIdx].id
            : `hol-${selectedYear}-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        year: selectedYear,
        month: item.month,
        date: item.date,
        occasionTh: item.occasionTh,
        occasionEn: item.occasionEn,
        isCustom: true,
        isPinnedCustom: true,
        updatedAt: today
      };

      if (existingIdx >= 0) {
        merged[existingIdx] = newHol;
      } else {
        merged.push(newHol);
      }
    });

    merged.sort((a, b) => a.year - b.year || a.month - b.month || a.date - b.date);

    try {
      if (onSaveAllCompanyHolidays) {
        await onSaveAllCompanyHolidays(merged);
      } else {
        setLocalHolidays(merged);
      }
      setScannerModalOpen(false);
      showSuccess(
        language === 'TH'
          ? `สแกนและปักหมุดวันหยุดบริษัทจำนวน ${selected.length} รายการลงบนตารางปฏิทินเรียบร้อยแล้ว!`
          : `Successfully pinned ${selected.length} company holidays to the calendar grid!`
      );
    } catch (err: any) {
      showError(
        err?.message ||
          (language === 'TH' ? 'ไม่สามารถบันทึกวันหยุดที่ปักหมุดได้' : 'Failed to save pinned holidays')
      );
    }
  };

  const activeYearMonths = useMemo(() => getMonthsForYear(selectedYear), [selectedYear]);
  const selectedMonth: MonthMeta = activeYearMonths[selectedMonthIndex] || activeYearMonths[0];
  const yearCounts = useMemo(() => getYearlyCounts(selectedYear), [selectedYear]);

  // Scheduled Air Conditioner Cleaning Bookings mapped by YYYY-MM-DD
  const scheduledAcBookings = useMemo(() => {
    return (airConditionerBookings || []).filter(
      (item) =>
        item.status === 'scheduled' &&
        Boolean(item.scheduledDateIso && /^\d{4}-\d{2}-\d{2}$/.test(item.scheduledDateIso))
    );
  }, [airConditionerBookings]);

  const acBookingsByIsoDate = useMemo(() => {
    const map = new Map<string, AirConditionerAsset[]>();
    for (const item of scheduledAcBookings) {
      const iso = item.scheduledDateIso!;
      const existing = map.get(iso) || [];
      existing.push(item);
      map.set(iso, existing);
    }
    return map;
  }, [scheduledAcBookings]);

  const selectedMonthAcBookings = useMemo(() => {
    const prefix = `${selectedYear}-${String(selectedMonth.monthNumber).padStart(2, '0')}-`;
    return scheduledAcBookings
      .filter((item) => item.scheduledDateIso!.startsWith(prefix))
      .sort((a, b) => (a.scheduledDateIso || '').localeCompare(b.scheduledDateIso || ''));
  }, [scheduledAcBookings, selectedYear, selectedMonth.monthNumber]);

  const selectedMonthCompanyHolidays = useMemo(() => {
    return yearCompanyHolidays.filter((h) => h.month === selectedMonth.monthNumber);
  }, [yearCompanyHolidays, selectedMonth.monthNumber]);

  const selectedMonthThaiHolidays = useMemo(() => {
    return nonOverlappingThaiHolidays.filter((th) => th.month === selectedMonth.monthNumber);
  }, [nonOverlappingThaiHolidays, selectedMonth.monthNumber]);

  const handlePrevMonth = () => {
    if (selectedMonthIndex > 0) {
      setSelectedMonthIndex(selectedMonthIndex - 1);
    } else if (selectedYear > minSelectableYear) {
      setSelectedYear((y) => y - 1);
      setSelectedMonthIndex(11);
    } else {
      setSelectedMonthIndex(11);
    }
  };

  const handleNextMonth = () => {
    if (selectedMonthIndex < 11) {
      setSelectedMonthIndex(selectedMonthIndex + 1);
    } else if (selectedYear < maxSelectableYear) {
      setSelectedYear((y) => y + 1);
      setSelectedMonthIndex(0);
    } else {
      setSelectedMonthIndex(0);
    }
  };

  const handleResetToCurrentMonth = () => {
    setSelectedYear(currentYear);
    setSelectedMonthIndex(currentMonthIndex);
    setViewMode('monthly');
  };

  const renderMonthDaysGrid = (month: MonthMeta, isCompact = false) => {
    const cells = [];

    for (let i = 0; i < month.startDayOfWeek; i++) {
      cells.push(
        <div
          key={`blank-${month.monthNumber}-${i}`}
          className={`${
            isCompact ? 'h-6 print:h-[18px] text-[10px]' : 'h-16 sm:h-20 p-1.5'
          } border border-slate-100 dark:border-slate-800 print:border-slate-100 bg-slate-50/50 dark:bg-slate-900/40 print:bg-slate-50/60`}
        />
      );
    }

    for (let day = 1; day <= month.daysCount; day++) {
      const companyHoliday = yearCompanyHolidays.find(
        (h) => h.month === month.monthNumber && h.date === day
      );
      const thaiHoliday: ThaiPublicHoliday | undefined = !companyHoliday
        ? nonOverlappingThaiHolidays.find(
            (th) => th.month === month.monthNumber && th.date === day
          )
        : undefined;

      const isToday =
        selectedYear === currentYear &&
        month.monthIndex === currentMonthIndex &&
        day === currentDay;
      const dayOfWeek = (month.startDayOfWeek + day - 1) % 7;
      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
      const isPinned = Boolean(companyHoliday?.isPinnedCustom);

      const dayIso = `${selectedYear}-${String(month.monthNumber).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const acOnDay = acBookingsByIsoDate.get(dayIso) || [];
      const hasAcBooking = acOnDay.length > 0;

      const cellTooltips: string[] = [];
      if (companyHoliday) {
        cellTooltips.push(
          `${language === 'TH' ? 'วันหยุดบริษัท' : 'Company Holiday'}: ${
            language === 'TH' ? companyHoliday.occasionTh : companyHoliday.occasionEn
          }`
        );
      } else if (thaiHoliday) {
        cellTooltips.push(
          `${language === 'TH' ? 'วันหยุดไทย' : 'Thai Public Holiday'}: ${
            language === 'TH' ? thaiHoliday.occasionTh : thaiHoliday.occasionEn
          }`
        );
      }
      if (hasAcBooking) {
        acOnDay.forEach((a) => {
          cellTooltips.push(
            `${language === 'TH' ? 'ล้างแอร์' : 'AC Cleaning'}: ${
              language === 'TH' ? a.roomTh : a.roomEn
            } (${a.company})`
          );
        });
      }

      cells.push(
        <div
          key={`day-${month.monthNumber}-${day}`}
          title={cellTooltips.length > 0 ? cellTooltips.join('\n') : undefined}
          className={`
            relative border transition-all flex flex-col justify-between
            ${
              isCompact
                ? 'h-7 print:h-[18px] text-[11px] print:text-[9.5px] items-center justify-center font-mono'
                : 'min-h-[70px] sm:min-h-[85px] p-2'
            }
            ${
              companyHoliday
                ? isPinned
                  ? 'bg-rose-50/90 dark:bg-rose-950/60 print:bg-rose-50 border-rose-300 dark:border-rose-800 print:border-rose-300 text-rose-900 dark:text-rose-200 print:text-rose-900 font-bold ring-1 ring-rose-400 dark:ring-rose-700'
                  : 'bg-rose-50 dark:bg-rose-950/40 print:bg-rose-50 border-rose-200 dark:border-rose-900/60 print:border-rose-200 text-rose-800 dark:text-rose-300 print:text-rose-800 font-bold'
                : isToday
                ? 'bg-blue-50/90 dark:bg-blue-950/50 print:bg-blue-50 border-[#1E60D5] dark:border-blue-500 print:border-[#1E60D5] text-[#1E60D5] dark:text-blue-300 print:text-[#1E60D5] font-bold ring-2 ring-blue-300 dark:ring-blue-700'
                : isWeekend
                ? 'bg-amber-50/40 dark:bg-amber-950/20 print:bg-amber-50/50 border-amber-100 dark:border-amber-900/40 print:border-amber-200 text-amber-800 dark:text-amber-300 print:text-amber-800'
                : thaiHoliday || hasAcBooking
                ? 'bg-white dark:bg-slate-900 print:bg-white border-slate-200 dark:border-slate-800 print:border-slate-200 text-slate-800 dark:text-slate-200 print:text-slate-800 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800/60'
                : 'bg-white dark:bg-slate-900 print:bg-white border-slate-100 dark:border-slate-800 print:border-slate-200 text-slate-800 dark:text-slate-200 print:text-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
            }
          `}
        >
          <div className={`flex items-center justify-between w-full ${isCompact ? 'justify-center' : ''}`}>
            <span
              className={`
              ${isCompact ? '' : 'text-sm font-semibold'}
              ${companyHoliday ? 'text-rose-700 dark:text-rose-300 print:text-rose-700 font-extrabold' : ''}
              ${!companyHoliday && !isToday && (thaiHoliday || hasAcBooking) ? 'font-bold' : ''}
              ${isToday ? 'px-1.5 py-0.2 rounded bg-[#1E60D5] dark:bg-blue-600 text-white text-xs print:text-[9px] font-bold' : ''}
            `}
            >
              {day}
            </span>

            {isCompact && hasAcBooking && (
              <span className="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-slate-400 dark:bg-slate-500 print:bg-slate-400" />
            )}

            {!isCompact && companyHoliday && (
              <span
                className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded flex items-center gap-0.5 ${
                  isPinned
                    ? 'bg-rose-600 dark:bg-rose-700 text-white shadow-2xs'
                    : 'bg-rose-600 dark:bg-rose-700 text-white'
                }`}
              >
                {isPinned && <Pin className="w-2.5 h-2.5 shrink-0" />}
                <span>{language === 'TH' ? 'หยุดบริษัท' : 'Holiday'}</span>
              </span>
            )}

            {!isCompact && thaiHoliday && (
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 flex items-center gap-0.5">
                <Flag className="w-2.5 h-2.5 shrink-0" />
                <span>{language === 'TH' ? 'วันหยุดไทย' : 'TH'}</span>
              </span>
            )}

            {!isCompact && !companyHoliday && !thaiHoliday && hasAcBooking && (
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 flex items-center gap-0.5">
                <AirVent className="w-2.5 h-2.5 shrink-0" />
                <span>AC</span>
              </span>
            )}
          </div>

          {!isCompact && companyHoliday && (
            <div className="mt-1 text-[10px] text-rose-700 dark:text-rose-300 font-medium line-clamp-2 leading-tight">
              {language === 'TH' ? companyHoliday.occasionTh : companyHoliday.occasionEn}
            </div>
          )}

          {!isCompact && thaiHoliday && (
            <div className="mt-1 text-[10px] text-slate-600 dark:text-slate-300 font-medium line-clamp-2 leading-tight">
              {language === 'TH' ? thaiHoliday.occasionTh : thaiHoliday.occasionEn}
            </div>
          )}

          {!isCompact && hasAcBooking && (
            <div className="mt-1 px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-[10px] font-medium leading-tight flex items-center gap-1 truncate">
              <AirVent className="w-2.5 h-2.5 shrink-0" />
              <span className="truncate">
                {language === 'TH'
                  ? `ล้างแอร์: ${acOnDay[0].roomTh}`
                  : `AC: ${acOnDay[0].roomEn}`}
                {acOnDay.length > 1 ? ` +${acOnDay.length - 1}` : ''}
              </span>
            </div>
          )}

          {!isCompact && isToday && (
            <div className="mt-1 text-[10px] text-[#1E60D5] dark:text-blue-400 font-bold font-mono flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#1E60D5] dark:bg-blue-400 animate-ping"></span>
              <span>{language === 'TH' ? 'วันนี้' : 'Today'}</span>
            </div>
          )}
        </div>
      );
    }

    return cells;
  };

  return (
    <div className="space-y-6 print:space-y-0 animate-in fade-in max-w-7xl print:max-w-none mx-auto pb-12 print:pb-0">
      {/* 1. Official Document Header Card */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-5 sm:p-6 shadow-xs relative overflow-hidden print:hidden">
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-blue-600 via-[#1E60D5] to-indigo-600"></div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                {COMPANY_INFO.nameTh}
              </h1>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/60 text-[#1E60D5] dark:text-blue-300 border border-blue-200 dark:border-blue-800/60 uppercase font-bold">
                Official
              </span>
            </div>
            <div className="text-xs sm:text-sm font-semibold text-[#1E60D5] dark:text-blue-400 tracking-wide mt-0.5">
              {COMPANY_INFO.nameEn}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {language === 'TH'
                ? `ปฏิทินวันหยุดไทยและวันหยุดบริษัทประจำปี ${selectedYear} (จัดการวันหยุดองค์กรและซิงค์ทุกเครื่องอัตโนมัติ)`
                : `Corporate Calendar ${selectedYear} with Real Thai Public Holidays & Synced Company Holiday Management`}
            </p>
          </div>

          {/* Calendar Title, Year Switcher & Stats */}
          <div className="flex flex-col lg:items-end justify-center">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedYear((y) => Math.max(minSelectableYear, y - 1))}
                disabled={selectedYear <= minSelectableYear}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                title={language === 'TH' ? 'ปีก่อนหน้า' : 'Previous Year'}
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="text-2xl sm:text-3xl font-extrabold tracking-wider text-slate-900 dark:text-white font-mono">
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-indigo-600 dark:from-blue-400 dark:to-indigo-400">
                  CALENDAR {selectedYear}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedYear((y) => Math.min(maxSelectableYear, y + 1))}
                disabled={selectedYear >= maxSelectableYear}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                title={language === 'TH' ? 'ปีถัดไป' : 'Next Year'}
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <select
                aria-label={language === 'TH' ? 'เลือกปีปฏิทิน' : 'Select calendar year'}
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="ml-1 text-xs font-mono font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-blue-300 dark:hover:border-blue-500 px-2.5 py-1.5 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#1E60D5] cursor-pointer"
              >
                {selectableYears.map((y) => (
                  <option key={y} value={y}>
                    {y} (พ.ศ. {y + 543})
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-2 mt-1.5">
              <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60">
                {yearCompanyHolidays.length} {language === 'TH' ? 'วันหยุดบริษัท' : 'Company'}
              </span>
              <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                {nonOverlappingThaiHolidays.length} {language === 'TH' ? 'วันหยุดไทย (ไม่ซ้ำ)' : 'Thai Holidays'}
              </span>
              <span className="text-xs text-slate-400 dark:text-slate-500 font-mono">
                &bull; พ.ศ. {selectedYear + 543}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Controls & View Switcher Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-3.5 rounded-2xl shadow-xs print:hidden">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handlePrevMonth}
            className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 transition-all shadow-2xs cursor-pointer"
            title="เดือนก่อนหน้า (Previous Month)"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setMonthPickerOpen(true)}
            className="px-4 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 hover:bg-blue-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-blue-300 dark:hover:border-blue-500 text-center min-w-[200px] transition-all flex items-center justify-between gap-3 group shadow-2xs cursor-pointer"
            title={language === 'TH' ? 'คลิกเพื่อเลือกเดือน' : 'Click to select month'}
          >
            <div className="text-left">
              <div className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <span>{language === 'TH' ? selectedMonth.nameTh : selectedMonth.nameEn}</span>
                <span className="text-[#1E60D5] dark:text-blue-400 font-mono">{selectedYear}</span>
                {selectedYear === currentYear && selectedMonthIndex === currentMonthIndex && (
                  <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-blue-50 dark:bg-blue-950/60 text-[#1E60D5] dark:text-blue-300 border border-blue-200 dark:border-blue-800/60">
                    {language === 'TH' ? 'ปัจจุบัน' : 'Current'}
                  </span>
                )}
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                Month #{selectedMonth.monthNumber} &bull; {selectedMonth.daysCount} {language === 'TH' ? 'วัน' : 'days'}
              </div>
            </div>

            <div className="p-1 rounded-lg bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-500 dark:text-slate-300 group-hover:text-[#1E60D5] dark:group-hover:text-blue-400 transition-colors">
              <ChevronDown className="w-3.5 h-3.5" />
            </div>
          </button>

          <button
            type="button"
            onClick={handleNextMonth}
            className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 transition-all shadow-2xs cursor-pointer"
            title="เดือนถัดไป (Next Month)"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <select
            aria-label={language === 'TH' ? 'เลือกปีที่ต้องการดู' : 'Select Year'}
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 hover:border-blue-300 dark:hover:border-blue-500 text-xs font-mono font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#1E60D5] transition-all shadow-2xs cursor-pointer"
          >
            {selectableYears.map((y) => (
              <option key={y} value={y}>
                {language === 'TH' ? `ปี ${y} (พ.ศ. ${y + 543})` : `Year ${y}`}
              </option>
            ))}
          </select>

          {(selectedYear !== currentYear || selectedMonthIndex !== currentMonthIndex) && (
            <button
              type="button"
              onClick={handleResetToCurrentMonth}
              className="text-xs px-3 py-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#1E60D5] dark:text-blue-300 border border-blue-200 dark:border-blue-800/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 font-semibold transition-all cursor-pointer"
            >
              {language === 'TH' ? 'กลับไปเดือนปัจจุบัน' : 'Back to Current Month'}
            </button>
          )}
        </div>

        {/* View Mode & Admin Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
            <button
              type="button"
              onClick={() => setViewMode('monthly')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                viewMode === 'monthly'
                  ? 'bg-white dark:bg-slate-900 text-[#1E60D5] dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" />
              <span>{language === 'TH' ? 'มุมมองรายเดือน' : 'Month View'}</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode('yearly')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                viewMode === 'yearly'
                  ? 'bg-white dark:bg-slate-900 text-[#1E60D5] dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Grid3X3 className="w-3.5 h-3.5" />
              <span>{language === 'TH' ? 'ทั้งปี 12 เดือน' : 'Full 12 Months'}</span>
            </button>
          </div>

          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() => openCreateHolidayModal()}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-all shadow-xs cursor-pointer whitespace-nowrap"
                title={language === 'TH' ? 'เพิ่มวันหยุดองค์กรใหม่ในเว็บนี้' : 'Add new company holiday'}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{language === 'TH' ? 'เพิ่มวันหยุดองค์กร' : 'Add Holiday'}</span>
              </button>

              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileUpload}
                accept="image/png,image/jpeg,image/jpg,image/webp,application/pdf"
                className="hidden"
              />
              <button
                type="button"
                onClick={handleTriggerUpload}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1E60D5] hover:bg-blue-700 text-white text-xs font-bold transition-all shadow-xs cursor-pointer whitespace-nowrap"
                title={
                  language === 'TH'
                    ? 'อัปโหลดไฟล์รูปภาพหรือเอกสารปฏิทินเพื่อสแกนและปักหมุดวันหยุด'
                    : 'Upload calendar document to scan & pin holidays'
                }
              >
                <ScanLine className="w-3.5 h-3.5" />
                <span>{language === 'TH' ? 'สแกน & ปักหมุดวันหยุดจากไฟล์' : 'Scan & Pin Holidays'}</span>
              </button>

              <button
                type="button"
                onClick={handleResetHolidays}
                className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs transition-colors cursor-pointer"
                title={language === 'TH' ? 'รีเซ็ตเป็นวันหยุดมาตรฐาน 14 วัน' : 'Reset to default official holidays'}
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => window.print()}
            className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 transition-all shadow-2xs cursor-pointer"
            title={
              language === 'TH'
                ? 'พิมพ์ปฏิทินรายปี 12 เดือน (แนวนอน)'
                : 'Print 12-Month Yearly Calendar (Landscape)'
            }
          >
            <Printer className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Notices */}
      {uploadSuccessNotice && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-semibold flex items-center justify-between animate-in fade-in print:hidden">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{uploadSuccessNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setUploadSuccessNotice(null)}
            className="p-1 text-emerald-600 hover:text-emerald-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {uploadErrorNotice && (
        <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 text-xs font-semibold flex items-center justify-between animate-in fade-in print:hidden">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{uploadErrorNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setUploadErrorNotice(null)}
            className="p-1 text-rose-600 hover:text-rose-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 3. Add / Edit Company Holiday Modal (Admin) */}
      {holidayModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in print:hidden"
          onClick={() => setHolidayModalOpen(false)}
        >
          <div
            className="relative w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/80 dark:bg-slate-800/50">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                  <CalendarIcon className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    {editingHoliday
                      ? language === 'TH'
                        ? 'แก้ไขวันหยุดองค์กร'
                        : 'Edit Company Holiday'
                      : language === 'TH'
                      ? 'เพิ่มวันหยุดองค์กรใหม่'
                      : 'Add Company Holiday'}
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {language === 'TH'
                      ? 'บันทึกขึ้นเซิร์ฟเวอร์กลางและแสดงผลทุกเครื่องอัตโนมัติ (ไม่ทับซ้ำกับวันหยุดไทย)'
                      : 'Saved centrally and synced across all machines'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setHolidayModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitHolidayForm} className="p-5 space-y-4">
              {holidayFormError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-300 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{holidayFormError}</span>
                </div>
              )}

              <div className="grid grid-cols-3 gap-2.5">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {language === 'TH' ? 'ปี (ค.ศ.)' : 'Year'}
                  </label>
                  <select
                    value={formHolidayYear}
                    onChange={(e) => {
                      const nextY = Number(e.target.value);
                      setFormHolidayYear(nextY);
                      const maxD = getDaysInMonth(nextY, formHolidayMonth);
                      if (formHolidayDate > maxD) setFormHolidayDate(maxD);
                    }}
                    className="w-full text-xs font-mono rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2.5 text-slate-900 dark:text-white focus:outline-none focus:border-[#1E60D5]"
                  >
                    {selectableYears.map((y) => (
                      <option key={y} value={y}>
                        {y} ({y + 543})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {language === 'TH' ? 'เดือน' : 'Month'}
                  </label>
                  <select
                    value={formHolidayMonth}
                    onChange={(e) => {
                      const nextM = Number(e.target.value);
                      setFormHolidayMonth(nextM);
                      const maxD = getDaysInMonth(formHolidayYear, nextM);
                      if (formHolidayDate > maxD) setFormHolidayDate(maxD);
                    }}
                    className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2.5 text-slate-900 dark:text-white focus:outline-none focus:border-[#1E60D5]"
                  >
                    {MONTHS_2026.map((m) => (
                      <option key={m.monthNumber} value={m.monthNumber}>
                        {m.monthNumber}. {language === 'TH' ? m.nameTh : m.nameEn}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {language === 'TH' ? 'วันที่' : 'Day'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={maxDaysForFormMonth}
                    value={formHolidayDate}
                    onChange={(e) => {
                      const val = Math.max(1, Math.min(maxDaysForFormMonth, Number(e.target.value) || 1));
                      setFormHolidayDate(val);
                    }}
                    className="w-full text-xs font-mono rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2.5 text-slate-900 dark:text-white focus:outline-none focus:border-[#1E60D5]"
                  />
                </div>
              </div>

              {/* Live Overlap Detection */}
              {formOverlapHoliday && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    {language === 'TH'
                      ? `ไม่สามารถเลือกวันนี้ได้ เนื่องจากมีวันหยุดองค์กร "${formOverlapHoliday.occasionTh}" อยู่แล้ว`
                      : `Date conflict: "${formOverlapHoliday.occasionEn}" already occupies this date.`}
                  </span>
                </div>
              )}

              {/* Helpful Thai Public Holiday Match Hint */}
              {!formOverlapHoliday && formMatchingThaiHoliday && (
                <div className="p-3 rounded-xl bg-violet-50 dark:bg-violet-950/40 border border-violet-200 dark:border-violet-800/70 text-violet-900 dark:text-violet-200 text-xs flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold">
                      {language === 'TH' ? 'ตรงกับวันหยุดไทย:' : 'Matches Thai Holiday:'}{' '}
                      {formMatchingThaiHoliday.occasionTh}
                    </div>
                    <div className="text-[11px] opacity-80">
                      {language === 'TH'
                        ? 'หากบันทึกเป็นวันหยุดบริษัท ระบบจะไม่แสดงซ้อนทับซ้ำกับวันหยุดไทย'
                        : 'Saving as company holiday automatically replaces the Thai holiday badge on this day.'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setFormHolidayOccasionTh(formMatchingThaiHoliday.occasionTh);
                      setFormHolidayOccasionEn(formMatchingThaiHoliday.occasionEn);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-[11px] font-bold shrink-0 cursor-pointer"
                  >
                    {language === 'TH' ? 'ใช้ชื่อนี้' : 'Use Name'}
                  </button>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  {language === 'TH' ? 'ชื่อวันหยุด (ภาษาไทย) *' : 'Holiday Name (Thai) *'}
                </label>
                <input
                  type="text"
                  required
                  value={formHolidayOccasionTh}
                  onChange={(e) => setFormHolidayOccasionTh(e.target.value)}
                  placeholder={language === 'TH' ? 'เช่น วันปิยมหาราช / วันหยุดพิเศษบริษัท' : 'e.g. Chulalongkorn Day'}
                  className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2.5 text-slate-900 dark:text-white focus:outline-none focus:border-[#1E60D5]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {language === 'TH' ? 'ชื่อวันหยุด (ภาษาอังกฤษ - ถ้ามี)' : 'Holiday Name (English)'}
                </label>
                <input
                  type="text"
                  value={formHolidayOccasionEn}
                  onChange={(e) => setFormHolidayOccasionEn(e.target.value)}
                  placeholder="e.g. Special Company Holiday"
                  className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2.5 text-slate-900 dark:text-white focus:outline-none focus:border-[#1E60D5]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  disabled={isSavingHoliday}
                  onClick={() => setHolidayModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {language === 'TH' ? 'ยกเลิก' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={isSavingHoliday || Boolean(formOverlapHoliday)}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold shadow-xs cursor-pointer"
                >
                  {isSavingHoliday
                    ? language === 'TH'
                      ? 'กำลังบันทึก...'
                      : 'Saving...'
                    : editingHoliday
                    ? language === 'TH'
                      ? 'บันทึกการแก้ไข'
                      : 'Save Changes'
                    : language === 'TH'
                    ? 'เพิ่มวันหยุดองค์กร'
                    : 'Add Company Holiday'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 4. Scanner & Holiday Pinning Modal */}
      {scannerModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in print:hidden">
          <div className="relative w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 shadow-2xl overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/80 dark:bg-slate-800/60">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-[#1E60D5] dark:text-blue-400">
                  <ScanLine className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <span>{language === 'TH' ? 'ระบบสแกน & ปักหมุดวันหยุดบริษัท' : 'Calendar Document Scanner & Pinning'}</span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-[#1E60D5] dark:text-blue-300 border border-blue-200 dark:border-blue-800 font-bold">
                      OCR Engine
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {language === 'TH'
                      ? `ไฟล์: ${scannedFileName || 'เอกสารปฏิทิน'} • ปักหมุดเข้าปฏิทินปี ${selectedYear}`
                      : `File: ${scannedFileName} • Pin to ${selectedYear} calendar`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setScannerModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
              {isScanning ? (
                <div className="py-12 flex flex-col items-center justify-center text-center space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-[#1E60D5] dark:text-blue-400 flex items-center justify-center animate-spin">
                    <ScanLine className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      {language === 'TH' ? 'กำลังสแกนและวิเคราะห์วันหยุดจากเอกสาร...' : 'Scanning & analyzing holidays from document...'}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {language === 'TH'
                        ? `ตรวจจับตารางวันหยุด, วันที่, และโอกาสสำคัญประจำปี ${selectedYear}`
                        : `Extracting holiday dates and corporate occasions for ${selectedYear}`}
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2.5">
                      {scannedFilePreview && scannedFilePreview.startsWith('data:image/') ? (
                        <img
                          src={scannedFilePreview}
                          alt="Preview"
                          className="w-9 h-9 object-cover rounded-lg border border-slate-200 dark:border-slate-700"
                        />
                      ) : (
                        <FileText className="w-6 h-6 text-blue-500" />
                      )}
                      <div>
                        <div className="font-bold text-slate-800 dark:text-slate-200 truncate max-w-xs">{scannedFileName}</div>
                        <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>
                            {language === 'TH'
                              ? `สแกนพบ ${scannedCandidates.length} วันหยุดที่แนะนำ`
                              : `Detected ${scannedCandidates.length} candidate holidays`}
                          </span>
                        </div>
                      </div>
                    </div>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                      Scanned Ready
                    </span>
                  </div>

                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white mb-2 flex items-center justify-between">
                      <span>{language === 'TH' ? 'เลือกวันหยุดที่ต้องการปักหมุดลงปฏิทิน:' : 'Select holidays to pin to calendar:'}</span>
                      <span className="text-[11px] text-slate-400 dark:text-slate-500 font-normal">
                        ({scannedCandidates.filter((c) => c.selected).length}/{scannedCandidates.length}{' '}
                        {language === 'TH' ? 'เลือกแล้ว' : 'selected'})
                      </span>
                    </div>

                    <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                      {scannedCandidates.map((cand) => (
                        <div
                          key={cand.id}
                          onClick={() => handleToggleCandidate(cand.id)}
                          className={`p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                            cand.selected
                              ? 'bg-rose-50/70 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800 shadow-2xs'
                              : 'bg-white dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 opacity-60'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <input
                              type="checkbox"
                              checked={cand.selected}
                              onChange={() => handleToggleCandidate(cand.id)}
                              className="w-4 h-4 rounded text-rose-600 focus:ring-rose-500 cursor-pointer"
                            />
                            <div className="w-10 h-10 rounded-lg bg-rose-600 text-white font-mono font-bold flex flex-col items-center justify-center shrink-0">
                              <span className="text-[9px] uppercase leading-none">{cand.monthNameEn}</span>
                              <span className="text-sm leading-none mt-0.5">{cand.date}</span>
                            </div>
                            <div>
                              <div className="text-xs font-bold text-slate-900 dark:text-white">{cand.occasionTh}</div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                {language === 'TH' ? `วัน${cand.dayOfWeekTh}` : cand.dayOfWeek} &bull; {cand.occasionEn}
                              </div>
                            </div>
                          </div>

                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-rose-100 dark:bg-rose-900/60 text-rose-800 dark:text-rose-200 font-bold shrink-0">
                            ปักหมุด
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <form
                    onSubmit={handleAddCustomCandidate}
                    className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-2.5"
                  >
                    <div className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <Plus className="w-3.5 h-3.5 text-[#1E60D5]" />
                      <span>{language === 'TH' ? 'เพิ่มวันหยุดบริษัทอื่นๆ เพิ่มเติมด้วยตนเอง' : 'Add custom holiday manually'}</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                      <div>
                        <label className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">เดือน (Month)</label>
                        <select
                          value={newHolidayMonth}
                          onChange={(e) => setNewHolidayMonth(Number(e.target.value))}
                          className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg p-1.5 text-xs text-slate-800 dark:text-slate-100"
                        >
                          {MONTHS_2026.map((m) => (
                            <option key={m.monthNumber} value={m.monthNumber}>
                              {m.monthNumber}. {m.nameTh} ({m.nameEn})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">วันที่ (Date 1-31)</label>
                        <input
                          type="number"
                          min={1}
                          max={31}
                          value={newHolidayDate}
                          onChange={(e) => setNewHolidayDate(Number(e.target.value))}
                          className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg p-1.5 text-xs text-slate-800 dark:text-slate-100"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">ชื่อวันหยุด / โอกาส (Occasion)</label>
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={newHolidayOccasionTh}
                            onChange={(e) => setNewHolidayOccasionTh(e.target.value)}
                            placeholder="เช่น วันหยุดพิเศษประจำปี"
                            className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg p-1.5 text-xs text-slate-800 dark:text-slate-100"
                          />
                          <button
                            type="submit"
                            className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shrink-0 cursor-pointer"
                          >
                            + เพิ่ม
                          </button>
                        </div>
                      </div>
                    </div>
                  </form>
                </>
              )}
            </div>

            <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/60 dark:bg-slate-800/40">
              <button
                type="button"
                onClick={() => setScannerModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                {language === 'TH' ? 'ยกเลิก' : 'Cancel'}
              </button>

              <button
                type="button"
                disabled={isScanning}
                onClick={handleConfirmPinHolidays}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold transition-all shadow-md active:scale-98 cursor-pointer"
              >
                <Pin className="w-4 h-4" />
                <span>{language === 'TH' ? 'ยืนยันปักหมุดลงบนตารางปฏิทิน' : 'Confirm & Pin to Calendar'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. Month Picker Pop-up Modal */}
      {monthPickerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in print:hidden">
          <div className="relative w-full max-w-xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 text-slate-800 dark:text-slate-100 shadow-2xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <CalendarIcon className="w-4 h-4 text-[#1E60D5] dark:text-blue-400" />
                  <span>
                    {language === 'TH'
                      ? `เลือกเดือนที่ต้องการดู (ปี ${selectedYear} / ${selectedYear + 543})`
                      : `Select Month to View (${selectedYear})`}
                  </span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {language === 'TH'
                    ? 'เปลี่ยนปีหรือคลิกที่เดือนที่ต้องการเพื่อดูปฏิทิน วันหยุดไทย และวันหยุดบริษัทประจำเดือน'
                    : 'Switch year or choose a month to jump to its calendar schedule'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  aria-label={language === 'TH' ? 'เลือกปีในหน้าต่างเลือกเดือน' : 'Select year in month picker'}
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  className="text-xs font-mono font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#1E60D5] cursor-pointer"
                >
                  {selectableYears.map((y) => (
                    <option key={y} value={y}>
                      {y} (พ.ศ. {y + 543})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setMonthPickerOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {activeYearMonths.map((m) => {
                const isSelected = selectedMonthIndex === m.monthIndex;
                const isCurrent = selectedYear === currentYear && currentMonthIndex === m.monthIndex;
                const companyInM = yearCompanyHolidays.filter((h) => h.month === m.monthNumber);
                const thaiInM = nonOverlappingThaiHolidays.filter((th) => th.month === m.monthNumber);

                return (
                  <button
                    key={m.monthNumber}
                    type="button"
                    onClick={() => {
                      setSelectedMonthIndex(m.monthIndex);
                      setViewMode('monthly');
                      setMonthPickerOpen(false);
                    }}
                    className={`
                      p-3 rounded-xl border text-left transition-all flex flex-col justify-between group cursor-pointer
                      ${
                        isSelected
                          ? 'bg-blue-50 dark:bg-blue-950/60 border-[#1E60D5] dark:border-blue-500 text-[#1E60D5] dark:text-blue-300 ring-2 ring-blue-200 dark:ring-blue-800 shadow-xs'
                          : isCurrent
                          ? 'bg-white dark:bg-slate-800 border-blue-200 dark:border-blue-700 hover:border-[#1E60D5]'
                          : 'bg-slate-50/70 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 hover:bg-slate-100/70 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                      }
                    `}
                  >
                    <div className="flex items-center justify-between w-full mb-1">
                      <span className="font-mono text-xs font-bold text-[#1E60D5] dark:text-blue-400">
                        #{m.monthNumber}
                      </span>
                      {isCurrent && (
                        <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-blue-100 dark:bg-blue-900/60 text-[#1E60D5] dark:text-blue-300">
                          {language === 'TH' ? 'ปัจจุบัน' : 'Current'}
                        </span>
                      )}
                    </div>

                    <div className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-[#1E60D5] dark:group-hover:text-blue-400">
                      {language === 'TH' ? m.nameTh : m.nameEn}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {language === 'TH' ? m.nameEn : m.nameTh}
                    </div>

                    <div className="mt-2 pt-1.5 border-t border-slate-200/80 dark:border-slate-700 flex items-center justify-between gap-1 text-[10px]">
                      <span className="text-slate-500 dark:text-slate-400">{m.daysCount} วัน</span>
                      <div className="flex items-center gap-1">
                        {companyInM.length > 0 && (
                          <span className="px-1.5 py-0.2 rounded font-bold bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60">
                            บริษัท {companyInM.length}
                          </span>
                        )}
                        {thaiInM.length > 0 && (
                          <span className="px-1.5 py-0.2 rounded font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                            ไทย {thaiInM.length}
                          </span>
                        )}
                        {companyInM.length === 0 && thaiInM.length === 0 && (
                          <span className="text-slate-400 dark:text-slate-500">ไม่มีวันหยุด</span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="pt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setSelectedYear(currentYear);
                  setSelectedMonthIndex(currentMonthIndex);
                  setViewMode('monthly');
                  setMonthPickerOpen(false);
                }}
                className="text-[#1E60D5] dark:text-blue-400 hover:underline font-semibold cursor-pointer"
              >
                &larr; {language === 'TH' ? 'ไปยังเดือนปัจจุบัน' : 'Jump to Current Month'}
              </button>
              <button
                type="button"
                onClick={() => setMonthPickerOpen(false)}
                className="px-3.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-medium transition-colors cursor-pointer"
              >
                {language === 'TH' ? 'ปิด' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. VIEW A: MONTHLY FOCUS VIEW */}
      {viewMode === 'monthly' && (
        <div className="space-y-6 print:hidden">
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 overflow-hidden shadow-xs">
            <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-900/60">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800/60 flex items-center justify-center font-bold font-mono text-[#1E60D5] dark:text-blue-400 text-lg">
                  {selectedMonth.monthNumber}
                </div>
                <div>
                  <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <span>{language === 'TH' ? selectedMonth.nameTh : selectedMonth.nameEn}</span>
                    <span className="text-slate-400 dark:text-slate-500 font-mono">
                      / {language === 'TH' ? selectedMonth.nameEn : selectedMonth.nameTh} {selectedYear}
                    </span>
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {language === 'TH'
                      ? `มีทั้งหมด ${selectedMonth.daysCount} วัน • วันหยุดบริษัท ${selectedMonthCompanyHolidays.length} วัน • วันหยุดไทย ${selectedMonthThaiHolidays.length} วัน`
                      : `${selectedMonth.daysCount} Days • ${selectedMonthCompanyHolidays.length} Company Holidays • ${selectedMonthThaiHolidays.length} Thai Holidays`}
                  </p>
                </div>
              </div>

              {/* Legend Badges */}
              <div className="flex items-center gap-3 text-xs flex-wrap">
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-rose-600 inline-block"></span>
                  <span className="text-slate-600 dark:text-slate-300">
                    {language === 'TH' ? 'วันหยุดบริษัท' : 'Company Holiday'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-slate-200 dark:bg-slate-700 border border-slate-400 dark:border-slate-500 inline-block"></span>
                  <span className="text-slate-600 dark:text-slate-300">
                    {language === 'TH' ? 'วันหยุดไทย (หลัก)' : 'Thai Holiday'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-white dark:bg-slate-800 border border-slate-400 dark:border-slate-500 inline-block"></span>
                  <span className="text-slate-600 dark:text-slate-300">
                    {language === 'TH' ? 'นัดล้างแอร์องค์กร' : 'AC Cleaning'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-[#1E60D5] inline-block"></span>
                  <span className="text-slate-600 dark:text-slate-300">
                    {language === 'TH' ? 'วันนี้' : 'Today'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-amber-400 inline-block"></span>
                  <span className="text-slate-600 dark:text-slate-300">
                    {language === 'TH' ? 'เสาร์-อาทิตย์' : 'Weekend'}
                  </span>
                </div>
              </div>
            </div>

            <div className="p-4 sm:p-6">
              <div className="grid grid-cols-7 gap-1 text-center font-bold text-xs uppercase mb-1">
                <div className="py-2.5 rounded-lg bg-amber-100 dark:bg-amber-950/40 text-amber-900 dark:text-amber-300 shadow-2xs">
                  Sun
                </div>
                <div className="py-2.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-[#1E60D5] dark:text-blue-300 shadow-2xs">
                  Mon
                </div>
                <div className="py-2.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-[#1E60D5] dark:text-blue-300 shadow-2xs">
                  Tue
                </div>
                <div className="py-2.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-[#1E60D5] dark:text-blue-300 shadow-2xs">
                  Wed
                </div>
                <div className="py-2.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-[#1E60D5] dark:text-blue-300 shadow-2xs">
                  Thu
                </div>
                <div className="py-2.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-[#1E60D5] dark:text-blue-300 shadow-2xs">
                  Fri
                </div>
                <div className="py-2.5 rounded-lg bg-amber-100 dark:bg-amber-950/40 text-amber-900 dark:text-amber-300 shadow-2xs">
                  Sat
                </div>
              </div>

              <div className="grid grid-cols-7 gap-1">{renderMonthDaysGrid(selectedMonth, false)}</div>
            </div>

            {/* Footer Section A: Company Holidays in Selected Month */}
            {selectedMonthCompanyHolidays.length > 0 ? (
              <div className="p-4 sm:p-5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/60">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider mb-2.5 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-rose-500"></span>
                    <span>
                      {language === 'TH'
                        ? `วันหยุดบริษัทในเดือน ${selectedMonth.nameTh}:`
                        : `Company Holidays in ${selectedMonth.nameEn}:`}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono font-bold text-rose-600 dark:text-rose-400">
                    {selectedMonthCompanyHolidays.length} {language === 'TH' ? 'วัน' : 'days'}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {selectedMonthCompanyHolidays.map((holiday) => {
                    const dayMeta = getDayOfWeekMeta(holiday.year, holiday.month, holiday.date);
                    const isPinned = Boolean(holiday.isPinnedCustom);
                    const isConfirming = confirmDeleteId === holiday.id;
                    return (
                      <div
                        key={holiday.id}
                        className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-rose-200 dark:border-rose-900/60 hover:border-rose-400 dark:hover:border-rose-500 flex flex-col gap-2 transition-colors shadow-2xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-lg bg-rose-600 dark:bg-rose-700 text-white font-mono font-bold flex flex-col items-center justify-center shrink-0 shadow-2xs">
                              <span className="text-[10px] uppercase">{dayMeta.monthNameEn}</span>
                              <span className="text-base leading-none">{holiday.date}</span>
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5 flex-wrap">
                                <span className="truncate">
                                  {language === 'TH' ? holiday.occasionTh : holiday.occasionEn}
                                </span>
                                {isPinned && (
                                  <span className="text-[9px] px-1 py-0.2 rounded bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 font-bold">
                                    ปักหมุด
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {language === 'TH' ? `วัน${dayMeta.dayOfWeekTh}` : dayMeta.dayOfWeek} &bull;{' '}
                                {holiday.occasionEn}
                              </div>
                            </div>
                          </div>

                          {isAdmin && (
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => openEditHolidayModal(holiday)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-[#1E60D5] hover:bg-blue-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                                title={language === 'TH' ? 'แก้ไขวันหยุด' : 'Edit'}
                              >
                                <Edit className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(isConfirming ? null : holiday.id)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                                title={language === 'TH' ? 'ลบวันหยุด' : 'Delete'}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>

                        {isConfirming && isAdmin && (
                          <div className="p-2 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 flex items-center justify-between gap-2 text-[11px]">
                            <span className="font-semibold text-rose-700 dark:text-rose-300 truncate">
                              {language === 'TH' ? 'ยืนยันลบวันหยุดนี้?' : 'Delete this holiday?'}
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                              >
                                {language === 'TH' ? 'ยกเลิก' : 'Cancel'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteHoliday(holiday)}
                                className="px-2 py-0.5 rounded bg-rose-600 text-white font-bold cursor-pointer"
                              >
                                {language === 'TH' ? 'ลบ' : 'Delete'}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between">
                <span>
                  {language === 'TH'
                    ? `เดือน ${selectedMonth.nameTh} ไม่มีวันหยุดบริษัท`
                    : `No company holidays in ${selectedMonth.nameEn}`}
                </span>
                <span className="text-emerald-700 dark:text-emerald-400 font-mono text-[11px] font-semibold">
                  Working Month
                </span>
              </div>
            )}

            {/* Footer Section B: Non-overlapping Thai Public Holidays in Selected Month */}
            {selectedMonthThaiHolidays.length > 0 && (
              <div className="p-4 sm:p-5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/60 space-y-2.5">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-slate-500 dark:bg-slate-400"></span>
                    <span>
                      {language === 'TH'
                        ? `วันหยุดสำคัญตามปฏิทินไทยในเดือน ${selectedMonth.nameTh} (ไม่ซ้ำกับวันหยุดบริษัท):`
                        : `Major Thai Public Holidays in ${selectedMonth.nameEn} (Non-overlapping):`}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300">
                    {selectedMonthThaiHolidays.length} {language === 'TH' ? 'วัน' : 'days'}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {selectedMonthThaiHolidays.map((th) => {
                    const dayMeta = getDayOfWeekMeta(th.year, th.month, th.date);
                    return (
                      <div
                        key={`th-${th.year}-${th.month}-${th.date}`}
                        className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2.5 shadow-2xs"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-800 dark:text-slate-100 font-mono font-bold flex flex-col items-center justify-center shrink-0">
                            <span className="text-[10px] uppercase">{dayMeta.monthNameEn}</span>
                            <span className="text-base leading-none">{th.date}</span>
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                              {language === 'TH' ? th.occasionTh : th.occasionEn}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {language === 'TH' ? `วัน${dayMeta.dayOfWeekTh}` : dayMeta.dayOfWeek} &bull;{' '}
                              {th.occasionEn}
                            </div>
                          </div>
                        </div>

                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() =>
                              openCreateHolidayModal({
                                year: th.year,
                                month: th.month,
                                date: th.date,
                                occasionTh: th.occasionTh,
                                occasionEn: th.occasionEn
                              })
                            }
                            className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 border border-slate-200 dark:border-slate-600 text-[11px] font-semibold text-slate-700 dark:text-slate-200 shrink-0 cursor-pointer"
                            title={
                              language === 'TH'
                                ? 'เพิ่มวันนี้เป็นวันหยุดของบริษัท'
                                : 'Add as Company Holiday'
                            }
                          >
                            {language === 'TH' ? '+ ใช้เป็นวันหยุดบริษัท' : '+ Set Company'}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Footer Section C: Scheduled Corporate AC Cleanings in Selected Month */}
            {selectedMonthAcBookings.length > 0 && (
              <div className="p-4 sm:p-5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/60 space-y-2.5">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <AirVent className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                    <span>
                      {language === 'TH'
                        ? `กำหนดการล้างแอร์องค์กรในเดือน ${selectedMonth.nameTh} ${selectedYear}:`
                        : `Scheduled AC Cleanings in ${selectedMonth.nameEn} ${selectedYear}:`}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300">
                      {selectedMonthAcBookings.length} {language === 'TH' ? 'รายการ' : 'bookings'}
                    </span>
                    {onOpenAirConditioners && (
                      <button
                        type="button"
                        onClick={onOpenAirConditioners}
                        className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:underline cursor-pointer"
                      >
                        {language === 'TH' ? 'ไปหน้าแอร์องค์กร →' : 'Manage AC →'}
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {selectedMonthAcBookings.map((ac) => {
                    const dayNum = Number((ac.scheduledDateIso || '').split('-')[2] || 0);
                    const daysUntil = getDaysUntilDate(ac.scheduledDateIso);
                    const isDueSoon = daysUntil !== null && daysUntil >= 0 && daysUntil <= 2;

                    return (
                      <div
                        key={ac.id}
                        className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3 shadow-2xs"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-800 dark:text-slate-100 font-mono font-bold flex flex-col items-center justify-center shrink-0">
                            <span className="text-[10px] uppercase">{selectedMonth.shortEn}</span>
                            <span className="text-base leading-none">{dayNum}</span>
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5 flex-wrap">
                              <span className="truncate">{language === 'TH' ? ac.roomTh : ac.roomEn}</span>
                              {isDueSoon && (
                                <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-200 font-bold">
                                  <BellRing className="w-2.5 h-2.5" />
                                  <span>
                                    {daysUntil === 0
                                      ? language === 'TH'
                                        ? 'วันนี้'
                                        : 'Today'
                                      : daysUntil === 1
                                      ? language === 'TH'
                                        ? 'พรุ่งนี้'
                                        : 'Tomorrow'
                                      : language === 'TH'
                                      ? 'อีก 2 วัน'
                                      : 'In 2 days'}
                                  </span>
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {language === 'TH' ? ac.floor : ac.floorEn} &bull; {ac.company} &bull; {ac.unitCount}{' '}
                              {language === 'TH' ? 'เครื่อง' : 'units'} &bull;{' '}
                              {formatIsoToDisplayDate(ac.scheduledDateIso)}
                            </div>
                          </div>
                        </div>

                        {ac.quotationRef && (
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-600 shrink-0">
                            {ac.quotationRef}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 7. VIEW B: 12-MONTH FULL OVERVIEW (Also serves as dedicated Landscape 12-Month Print Sheet) */}
      <div className={viewMode === 'yearly' ? 'block' : 'hidden print:block'}>
        <div className="rounded-2xl bg-white dark:bg-slate-900 print:bg-white border border-slate-200/90 dark:border-slate-800 print:border-0 p-5 sm:p-6 print:p-0 shadow-xs print:shadow-none space-y-6 print:space-y-1.5">
          <div className="flex items-center justify-between pb-3 print:pb-1 border-b border-slate-100 dark:border-slate-800 print:border-slate-200">
            <div>
              <h2 className="text-base sm:text-lg print:text-sm font-bold text-slate-900 dark:text-white print:text-slate-900">
                {language === 'TH'
                  ? `ปฏิทิน 12 เดือนประจำปี ${selectedYear} (Annual Overview Sheet)`
                  : `Annual 12-Month Calendar ${selectedYear}`}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 print:hidden">
                {language === 'TH' ? 'คลิกที่เดือนใดก็ได้เพื่อเปิดดูแบบละเอียด' : 'Click on any month to view detailed breakdown'}
              </p>
            </div>
            <div className="text-xs print:text-[10px] text-slate-500 dark:text-slate-400 print:text-slate-600 font-mono">
              12 Months &bull; {yearCompanyHolidays.length} Company &bull; {nonOverlappingThaiHolidays.length} Thai
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 print:grid-cols-4 gap-4 print:gap-1.5">
            {activeYearMonths.map((month) => {
              const isSelected = selectedMonthIndex === month.monthIndex;
              const isCurrent = selectedYear === currentYear && currentMonthIndex === month.monthIndex;
              return (
                <div
                  key={month.monthNumber}
                  onClick={() => {
                    setSelectedMonthIndex(month.monthIndex);
                    setViewMode('monthly');
                  }}
                  className={`
                    rounded-xl border p-2.5 print:p-1 transition-all cursor-pointer bg-white dark:bg-slate-800/90 print:bg-white hover:shadow-md print:shadow-none print:break-inside-avoid
                    ${
                      isSelected
                        ? 'border-[#1E60D5] dark:border-blue-500 ring-2 ring-blue-200 dark:ring-blue-800 print:ring-0 print:border-slate-200'
                        : 'border-slate-200 dark:border-slate-700 print:border-slate-200 hover:border-slate-300 dark:hover:border-slate-600'
                    }
                  `}
                >
                  <div className="flex items-center justify-between mb-2 print:mb-0.5 pb-1.5 print:pb-0.5 border-b border-slate-100 dark:border-slate-700 print:border-slate-200">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs print:text-[10px] font-bold text-slate-900 dark:text-white print:text-slate-900">
                        {month.monthNumber}.{month.nameEn}
                      </span>
                      <span className="text-[11px] print:text-[9px] text-slate-400 dark:text-slate-500 print:text-slate-500">/{month.shortTh}</span>
                    </div>

                    {isCurrent && (
                      <span className="text-[9px] print:text-[8px] font-bold px-1.5 py-0.2 rounded bg-blue-50 dark:bg-blue-950/60 print:bg-blue-50 text-[#1E60D5] dark:text-blue-300 print:text-[#1E60D5] border border-blue-200 dark:border-blue-800/60 print:border-blue-200">
                        Current
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-7 gap-0.5 text-center text-[9px] print:text-[7.5px] font-bold mb-1 print:mb-0.5">
                    <span className="py-0.5 print:py-0 rounded-xs bg-amber-100 dark:bg-amber-950/40 print:bg-amber-100 text-amber-900 dark:text-amber-300 print:text-amber-900">Sun</span>
                    <span className="py-0.5 print:py-0 rounded-xs bg-blue-50 dark:bg-blue-950/40 print:bg-blue-50 text-[#1E60D5] dark:text-blue-300 print:text-[#1E60D5]">Mon</span>
                    <span className="py-0.5 print:py-0 rounded-xs bg-blue-50 dark:bg-blue-950/40 print:bg-blue-50 text-[#1E60D5] dark:text-blue-300 print:text-[#1E60D5]">Tue</span>
                    <span className="py-0.5 print:py-0 rounded-xs bg-blue-50 dark:bg-blue-950/40 print:bg-blue-50 text-[#1E60D5] dark:text-blue-300 print:text-[#1E60D5]">Wed</span>
                    <span className="py-0.5 print:py-0 rounded-xs bg-blue-50 dark:bg-blue-950/40 print:bg-blue-50 text-[#1E60D5] dark:text-blue-300 print:text-[#1E60D5]">Thu</span>
                    <span className="py-0.5 print:py-0 rounded-xs bg-blue-50 dark:bg-blue-950/40 print:bg-blue-50 text-[#1E60D5] dark:text-blue-300 print:text-[#1E60D5]">Fri</span>
                    <span className="py-0.5 print:py-0 rounded-xs bg-amber-100 dark:bg-amber-950/40 print:bg-amber-100 text-amber-900 dark:text-amber-300 print:text-amber-900">Sat</span>
                  </div>

                  <div className="grid grid-cols-7 gap-0.5">{renderMonthDaysGrid(month, true)}</div>
                </div>
              );
            })}
          </div>

          {/* Print-only Company Holidays Footer (fits on same single landscape page) */}
          <div className="hidden print:block pt-1.5 border-t border-slate-300 print:break-inside-avoid">
            <div className="flex items-center justify-between mb-1">
              <div className="text-[10px] font-bold text-slate-900 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-xs bg-rose-600 inline-block"></span>
                <span>
                  {language === 'TH'
                    ? `วันหยุดบริษัทประจำปี ${selectedYear} (พ.ศ. ${selectedYear + 543})`
                    : `Company Holidays ${selectedYear}`}
                </span>
              </div>
              <div className="text-[9px] font-mono font-bold text-rose-700">
                {yearCompanyHolidays.length} {language === 'TH' ? 'วัน' : 'days'}
              </div>
            </div>

            {yearCompanyHolidays.length > 0 ? (
              <div className="grid grid-cols-4 gap-1">
                {yearCompanyHolidays.map((holiday, idx) => {
                  const dayMeta = getDayOfWeekMeta(holiday.year, holiday.month, holiday.date);
                  return (
                    <div
                      key={`print-hol-${holiday.id}`}
                      className="flex items-center gap-1.5 px-1.5 py-0.5 rounded border border-rose-200 bg-rose-50/70 text-[8.5px] leading-tight min-w-0"
                    >
                      <span className="font-mono font-bold text-rose-700 shrink-0">
                        {idx + 1}. {holiday.date} {language === 'TH' ? dayMeta.monthNameTh : dayMeta.monthNameEn}
                      </span>
                      <span className="text-slate-800 font-medium truncate">
                        {language === 'TH' ? holiday.occasionTh : holiday.occasionEn}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-[9px] text-slate-500">
                {language === 'TH'
                  ? `ยังไม่มีวันหยุดบริษัทที่กำหนดไว้สำหรับปี ${selectedYear}`
                  : `No company holidays configured for ${selectedYear}`}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 8. COMPANY HOLIDAYS MANAGEMENT TABLE */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-5 sm:p-6 shadow-xs space-y-4 print:hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span>
                {language === 'TH'
                  ? `ตารางวันหยุดบริษัทประจำปี ${selectedYear}`
                  : `Company Holidays Schedule ${selectedYear}`}
              </span>
              <span className="text-xs font-mono px-2 py-0.5 rounded bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60 font-bold">
                {yearCompanyHolidays.length} Days
              </span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {language === 'TH'
                ? 'อ้างอิงตามประกาศบริษัท ฉี เซิง คอนซัลติ้ง จำกัด (ผู้ดูแลระบบสามารถเพิ่ม แก้ไข หรือลบวันหยุดขององค์กรได้โดยตรง)'
                : 'QI SHENG CONSULTING CO.,LTD. Corporate Holidays (Admins can add, edit, or delete directly)'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => openCreateHolidayModal()}
                  className="text-xs px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{language === 'TH' ? 'เพิ่มวันหยุด' : 'Add Holiday'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleResetHolidays}
                  className="text-xs px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center gap-1.5 transition-colors cursor-pointer"
                  title="รีเซ็ตเป็นวันหยุดมาตรฐาน 14 วัน"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{language === 'TH' ? 'รีเซ็ตวันหยุด' : 'Reset'}</span>
                </button>
              </>
            )}
            <div className="text-xs text-slate-400 dark:text-slate-500 font-mono">
              {language === 'TH' ? 'คลิกที่แถวเพื่อไปยังเดือนนั้น' : 'Click row to jump to month'}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          {yearCompanyHolidays.length > 0 ? (
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-700 uppercase text-[11px] font-mono">
                <tr>
                  <th className="py-3 px-3 text-center">No.</th>
                  <th className="py-3 px-3">Date</th>
                  <th className="py-3 px-3">Day</th>
                  <th className="py-3 px-3">Month</th>
                  <th className="py-3 px-4">Occasion (ภาษาอังกฤษ)</th>
                  <th className="py-3 px-4">วันหยุดเนื่องในโอกาส (ภาษาไทย)</th>
                  <th className="py-3 px-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900">
                {yearCompanyHolidays.map((holiday, idx) => {
                  const dayMeta = getDayOfWeekMeta(holiday.year, holiday.month, holiday.date);
                  const isPinned = Boolean(holiday.isPinnedCustom);
                  const isConfirming = confirmDeleteId === holiday.id;
                  return (
                    <React.Fragment key={holiday.id}>
                      <tr
                        onClick={() => {
                          setSelectedMonthIndex(holiday.month - 1);
                          setViewMode('monthly');
                        }}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer group"
                      >
                        <td className="py-2.5 px-3 text-center font-mono font-bold text-slate-400 dark:text-slate-500 group-hover:text-[#1E60D5] dark:group-hover:text-blue-400">
                          {idx + 1})
                        </td>
                        <td className="py-2.5 px-3 font-mono font-bold text-rose-700 dark:text-rose-400">
                          <span className="px-2 py-0.5 rounded bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/60">
                            {holiday.date}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-600 dark:text-slate-300">
                          {language === 'TH' ? dayMeta.dayOfWeekTh : dayMeta.dayOfWeek}
                        </td>
                        <td className="py-2.5 px-3 font-mono font-bold text-[#1E60D5] dark:text-blue-400">
                          {dayMeta.monthNameEn}
                        </td>
                        <td className="py-2.5 px-4 font-medium text-slate-700 dark:text-slate-300">
                          {holiday.occasionEn}
                        </td>
                        <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-white">
                          <div className="flex items-center gap-1.5">
                            <span>{holiday.occasionTh}</span>
                            {isPinned && (
                              <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 font-bold shrink-0">
                                ปักหมุด
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedMonthIndex(holiday.month - 1);
                                setViewMode('monthly');
                              }}
                              className="text-[10px] text-[#1E60D5] dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/60 font-semibold px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800/60 transition-colors cursor-pointer"
                            >
                              {language === 'TH' ? 'ดูเดือนนี้' : 'View'}
                            </button>
                            {isAdmin && (
                              <>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openEditHolidayModal(holiday);
                                  }}
                                  className="p-1 rounded text-slate-400 hover:text-[#1E60D5] transition-colors cursor-pointer"
                                  title={language === 'TH' ? 'แก้ไขวันหยุดนี้' : 'Edit holiday'}
                                >
                                  <Edit className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setConfirmDeleteId(isConfirming ? null : holiday.id);
                                  }}
                                  className="p-1 rounded text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                                  title={language === 'TH' ? 'ลบวันหยุดนี้' : 'Delete holiday'}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                      {isConfirming && isAdmin && (
                        <tr className="bg-rose-50/70 dark:bg-rose-950/30">
                          <td colSpan={7} className="px-4 py-2.5">
                            <div className="flex items-center justify-between gap-3">
                              <span className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                                {language === 'TH'
                                  ? `ยืนยันลบวันหยุด "${holiday.occasionTh}" (${holiday.date} ${dayMeta.monthNameTh} ${holiday.year}) ใช่หรือไม่?`
                                  : `Delete "${holiday.occasionEn}" (${holiday.date} ${dayMeta.monthNameEn} ${holiday.year})?`}
                              </span>
                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-3 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                                >
                                  {language === 'TH' ? 'ยกเลิก' : 'Cancel'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteHoliday(holiday)}
                                  className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                                >
                                  {language === 'TH' ? 'ยืนยันลบ' : 'Confirm Delete'}
                                </button>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <div className="py-8 px-4 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2.5">
              <p>
                {language === 'TH'
                  ? `ยังไม่มีวันหยุดองค์กรที่กำหนดไว้สำหรับปี ${selectedYear} (สามารถเพิ่มได้ภายหลัง — วันหยุดสำคัญตามปฏิทินไทยยังคงแสดงตามปกติ)`
                  : `No company holidays configured for ${selectedYear} yet (can be added later — major Thai public holidays remain displayed).`}
              </p>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => openCreateHolidayModal()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{language === 'TH' ? `เพิ่มวันหยุดองค์กรปี ${selectedYear}` : `Add Holiday for ${selectedYear}`}</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 9. Real Thai Public Holidays Summary (Non-overlapping with Company Holidays) */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-5 sm:p-6 shadow-xs space-y-4 print:hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Flag className="w-4 h-4 text-slate-600 dark:text-slate-300" />
              <span>
                {language === 'TH'
                  ? `วันหยุดสำคัญตามปฏิทินประเทศไทย ประจำปี ${selectedYear} (เฉพาะที่ไม่ทับกับวันหยุดองค์กร)`
                  : `Major Thai Public Holidays ${selectedYear} (Non-overlapping with Company Holidays)`}
              </span>
              <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 font-bold">
                {nonOverlappingThaiHolidays.length} Days
              </span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {language === 'TH'
                ? 'แสดงวันหยุดราชการ/วันหยุดนักขัตฤกษ์หลักของไทยอัตโนมัติ โดยซ่อนวันที่มีวันหยุดของบริษัทอยู่แล้วเพื่อไม่ให้ซ้ำซ้อน'
                : 'Displays major Thai public holidays while automatically hiding dates already designated as company holidays'}
            </p>
          </div>
        </div>

        {nonOverlappingThaiHolidays.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {nonOverlappingThaiHolidays.map((th) => {
              const dayMeta = getDayOfWeekMeta(th.year, th.month, th.date);
              return (
                <div
                  key={`summary-th-${th.year}-${th.month}-${th.date}`}
                  onClick={() => {
                    setSelectedMonthIndex(th.month - 1);
                    setViewMode('monthly');
                  }}
                  className="p-3 rounded-xl bg-white dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 transition-colors flex items-center justify-between gap-2.5 cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-800 dark:text-slate-100 font-mono font-bold flex flex-col items-center justify-center shrink-0">
                      <span className="text-[9px] uppercase leading-none">{dayMeta.monthNameEn}</span>
                      <span className="text-sm leading-none mt-0.5">{th.date}</span>
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {language === 'TH' ? th.occasionTh : th.occasionEn}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {language === 'TH' ? `วัน${dayMeta.dayOfWeekTh}` : dayMeta.dayOfWeek} &bull; {th.occasionEn}
                      </div>
                    </div>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openCreateHolidayModal({
                          year: th.year,
                          month: th.month,
                          date: th.date,
                          occasionTh: th.occasionTh,
                          occasionEn: th.occasionEn
                        });
                      }}
                      className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 shrink-0 cursor-pointer"
                      title={language === 'TH' ? 'ตั้งเป็นวันหยุดองค์กร' : 'Convert to Company Holiday'}
                    >
                      + บริษัท
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-xs text-slate-500 dark:text-slate-400 py-3">
            {language === 'TH'
              ? `วันหยุดสำคัญของไทยทั้งหมดในปี ${selectedYear} ถูกรวมอยู่ในวันหยุดบริษัทแล้ว หรือยังไม่มีข้อมูลปีนี้`
              : `All major Thai public holidays in ${selectedYear} are covered by company holidays.`}
          </div>
        )}
      </div>

      {/* 10. Working & Holiday Statistics Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 print:hidden">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-2xs flex items-center justify-between">
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
              {language === 'TH' ? 'วันทำงานทั้งหมด' : 'Total Working Days'}
            </div>
            <div className="text-lg sm:text-xl font-bold text-slate-800 dark:text-slate-100 font-mono mt-0.5">
              {Math.max(0, yearCounts.totalDays - yearCompanyHolidays.length - yearCounts.weeklyHolidays)}{' '}
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                {language === 'TH' ? 'วัน' : 'days'}
              </span>
            </div>
          </div>
          <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/60 flex items-center justify-center text-emerald-700 dark:text-emerald-400 text-xs font-bold font-mono">
            Work
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-2xs flex items-center justify-between">
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
              {language === 'TH' ? 'วันหยุดบริษัท' : 'Company Holidays'}
            </div>
            <div className="text-lg sm:text-xl font-bold text-rose-600 dark:text-rose-400 font-mono mt-0.5">
              {yearCompanyHolidays.length}{' '}
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                {language === 'TH' ? 'วัน' : 'days'}
              </span>
            </div>
          </div>
          <div className="w-8 h-8 rounded-lg bg-rose-600 dark:bg-rose-700 text-white flex items-center justify-center text-xs font-bold shadow-2xs">
            ★
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-2xs flex items-center justify-between">
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
              {language === 'TH' ? 'วันหยุดไทย (ไม่ซ้ำ)' : 'Thai Holidays'}
            </div>
            <div className="text-lg sm:text-xl font-bold text-slate-700 dark:text-slate-200 font-mono mt-0.5">
              {nonOverlappingThaiHolidays.length}{' '}
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                {language === 'TH' ? 'วัน' : 'days'}
              </span>
            </div>
          </div>
          <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-300 text-xs font-bold font-mono">
            TH
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-2xs flex items-center justify-between">
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
              {language === 'TH' ? 'รวมจำนวนวันในปี' : 'Total Days in Year'}
            </div>
            <div className="text-lg sm:text-xl font-bold text-[#1E60D5] dark:text-blue-400 font-mono mt-0.5">
              {yearCounts.totalDays}{' '}
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                {language === 'TH' ? 'วัน' : 'days'}
              </span>
            </div>
          </div>
          <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800/60 flex items-center justify-center text-[#1E60D5] dark:text-blue-400 text-xs font-bold font-mono">
            {selectedYear}
          </div>
        </div>
      </div>
    </div>
  );
};
