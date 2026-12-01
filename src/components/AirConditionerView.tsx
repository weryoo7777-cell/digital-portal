import React, { useState, useMemo } from 'react';
import {
  AirVent,
  Search,
  CheckCircle2,
  Hourglass,
  Clock,
  CheckSquare,
  RotateCcw,
  Wrench,
  CalendarPlus,
  Calendar as CalendarIcon,
  BellRing,
  X,
  ShieldCheck
} from 'lucide-react';
import { AirConditionerAsset, AirConditionerStatus } from '../types';
import {
  AIR_CONDITIONER_ASSETS,
  AIR_CONDITIONER_CHECKLIST,
  AIR_CONDITIONER_METADATA,
  formatIsoToDisplayDate,
  getDaysUntilDate,
  getUpcomingAcReminders
} from '../data/airConditionerData';

interface AirConditionerViewProps {
  language: 'TH' | 'EN';
  assets?: AirConditionerAsset[];
  isAdmin?: boolean;
  onSaveAsset?: (asset: AirConditionerAsset) => Promise<void> | void;
  onSaveAssetsBatch?: (assets: AirConditionerAsset[]) => Promise<void> | void;
  onResetAssets?: () => Promise<void> | void;
  onOpenAdminPinModal?: () => void;
  onNavigateToCalendar?: (dateIso?: string) => void;
}

export const AirConditionerView: React.FC<AirConditionerViewProps> = ({
  language,
  assets,
  isAdmin = false,
  onSaveAsset,
  onSaveAssetsBatch,
  onResetAssets,
  onOpenAdminPinModal,
  onNavigateToCalendar
}) => {
  const assetList = useMemo(
    () => (Array.isArray(assets) && assets.length > 0 ? assets : AIR_CONDITIONER_ASSETS),
    [assets]
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | AirConditionerStatus>('all');
  const [floorFilter, setFloorFilter] = useState<string>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Booking Modal State (Single or Bulk Admin)
  const [bookingTargets, setBookingTargets] = useState<AirConditionerAsset[]>([]);
  const [bookingStatus, setBookingStatus] = useState<AirConditionerStatus>('scheduled');
  const [bookingDateIso, setBookingDateIso] = useState<string>('');
  const [bookingQuotationRef, setBookingQuotationRef] = useState<string>('');
  const [bookingNotes, setBookingNotes] = useState<string>('');
  const [bookingError, setBookingError] = useState<string>('');
  const [isSavingBooking, setIsSavingBooking] = useState(false);

  const upcomingReminders = useMemo(() => getUpcomingAcReminders(assetList), [assetList]);

  const kpiStats = useMemo(() => {
    let total = 0;
    let completed = 0;
    let scheduled = 0;
    let upcoming = 0;
    for (const item of assetList) {
      total += item.unitCount;
      if (item.status === 'completed') completed += item.unitCount;
      else if (item.status === 'scheduled') scheduled += item.unitCount;
      else upcoming += item.unitCount;
    }
    return { total, completed, scheduled, upcoming };
  }, [assetList]);

  const floorOptions = useMemo(() => {
    return Array.from(new Set(assetList.map((item) => item.floor)));
  }, [assetList]);

  const filteredAssets = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return assetList.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (floorFilter !== 'all' && item.floor !== floorFilter) return false;
      if (!q) return true;
      return (
        item.floor.toLowerCase().includes(q) ||
        item.floorEn.toLowerCase().includes(q) ||
        item.company.toLowerCase().includes(q) ||
        item.roomTh.toLowerCase().includes(q) ||
        item.roomEn.toLowerCase().includes(q) ||
        item.typeAndBtuTh.toLowerCase().includes(q) ||
        item.typeAndBtuEn.toLowerCase().includes(q) ||
        item.statusLabelTh.toLowerCase().includes(q) ||
        item.statusLabelEn.toLowerCase().includes(q) ||
        item.serviceDateTh.toLowerCase().includes(q) ||
        (item.quotationRef && item.quotationRef.toLowerCase().includes(q))
      );
    });
  }, [assetList, searchQuery, statusFilter, floorFilter]);

  const filteredUnitSum = useMemo(
    () => filteredAssets.reduce((sum, item) => sum + item.unitCount, 0),
    [filteredAssets]
  );

  const resetFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setFloorFilter('all');
  };

  const selectedAssets = useMemo(() => {
    const idSet = new Set(selectedIds);
    return assetList.filter((item) => idSet.has(item.id));
  }, [assetList, selectedIds]);

  const selectedUnitSum = useMemo(
    () => selectedAssets.reduce((sum, item) => sum + item.unitCount, 0),
    [selectedAssets]
  );

  const allFilteredSelected = useMemo(
    () =>
      filteredAssets.length > 0 &&
      filteredAssets.every((item) => selectedIds.includes(item.id)),
    [filteredAssets, selectedIds]
  );

  const toggleSelectRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAllFiltered = () => {
    if (allFilteredSelected) {
      const filteredSet = new Set(filteredAssets.map((a) => a.id));
      setSelectedIds((prev) => prev.filter((id) => !filteredSet.has(id)));
    } else {
      setSelectedIds((prev) => {
        const merged = new Set(prev);
        filteredAssets.forEach((a) => merged.add(a.id));
        return Array.from(merged);
      });
    }
  };

  const openBookingModal = (item: AirConditionerAsset) => {
    setBookingTargets([item]);
    setBookingStatus(item.status === 'upcoming' ? 'scheduled' : item.status);
    setBookingDateIso(item.scheduledDateIso || new Date().toISOString().split('T')[0]);
    setBookingQuotationRef(item.quotationRef || '');
    setBookingNotes(item.notes || '');
    setBookingError('');
  };

  const openBulkBookingModal = () => {
    if (selectedAssets.length === 0) return;
    if (!isAdmin) {
      onOpenAdminPinModal?.();
      return;
    }
    const firstScheduled = selectedAssets.find((a) => a.scheduledDateIso);
    setBookingTargets(selectedAssets);
    setBookingStatus('scheduled');
    setBookingDateIso(firstScheduled?.scheduledDateIso || new Date().toISOString().split('T')[0]);
    setBookingQuotationRef(firstScheduled?.quotationRef || '');
    setBookingNotes('');
    setBookingError('');
  };

  const handleSaveBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (bookingTargets.length === 0) return;

    if ((bookingStatus === 'scheduled' || bookingStatus === 'completed') && !bookingDateIso) {
      setBookingError(
        language === 'TH'
          ? 'กรุณาเลือกวันที่นัดหมาย / วันที่ให้บริการ'
          : 'Please select a service or scheduled date'
      );
      return;
    }

    setIsSavingBooking(true);
    setBookingError('');

    try {
      const displayDate = bookingDateIso ? formatIsoToDisplayDate(bookingDateIso) : '';
      const qRef = bookingQuotationRef.trim();
      const trimmedNotes = bookingNotes.trim();
      const isBulk = bookingTargets.length > 1;

      const updatedList: AirConditionerAsset[] = bookingTargets.map((target) => {
        let statusLabelTh = target.statusLabelTh;
        let statusLabelEn = target.statusLabelEn;
        let serviceDateTh = target.serviceDateTh;
        let serviceDateEn = target.serviceDateEn;

        if (bookingStatus === 'scheduled') {
          statusLabelTh = qRef
            ? `กำหนดการนัดหมายช่าง (ใบเสนอราคา ${qRef})`
            : 'บุคกำหนดการนัดหมายล้างแอร์แล้ว';
          statusLabelEn = qRef
            ? `Technician Scheduled (Quotation ${qRef})`
            : 'Cleaning Appointment Scheduled';
          serviceDateTh = displayDate || serviceDateTh;
          serviceDateEn = displayDate || serviceDateEn;
        } else if (bookingStatus === 'completed') {
          statusLabelTh = 'ล้างเรียบร้อยแล้ว (มาตรฐาน 8 ข้อ)';
          statusLabelEn = 'Cleaned (8-Step Standard)';
          serviceDateTh = displayDate || serviceDateTh;
          serviceDateEn = displayDate || serviceDateEn;
        } else {
          statusLabelTh = 'รอบบริการถัดไป (รอถึงกำหนด)';
          statusLabelEn = 'Next Service Cycle';
          serviceDateTh = 'รอถึงรอบบริการ';
          serviceDateEn = 'Pending Next Cycle';
        }

        return {
          ...target,
          status: bookingStatus,
          statusLabelTh,
          statusLabelEn,
          serviceDateTh,
          serviceDateEn,
          scheduledDateIso: bookingStatus === 'upcoming' ? '' : bookingDateIso,
          quotationRef: qRef || (isBulk ? target.quotationRef : undefined),
          notes: trimmedNotes || (isBulk ? target.notes : undefined)
        };
      });

      if (updatedList.length > 1 && onSaveAssetsBatch) {
        await onSaveAssetsBatch(updatedList);
      } else if (onSaveAsset) {
        for (const item of updatedList) {
          await onSaveAsset(item);
        }
      }

      if (isBulk) {
        const savedIds = new Set(updatedList.map((u) => u.id));
        setSelectedIds((prev) => prev.filter((id) => !savedIds.has(id)));
      }
      setBookingTargets([]);
    } catch {
      setBookingError(
        language === 'TH'
          ? 'ไม่สามารถบันทึกกำหนดการได้ กรุณาลองใหม่อีกครั้ง'
          : 'Failed to save booking schedule.'
      );
    } finally {
      setIsSavingBooking(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header Banner */}
      <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-blue-50 dark:bg-blue-950/60 border border-blue-100 dark:border-blue-900/60 text-[#1E60D5] dark:text-blue-400 flex items-center justify-center shrink-0">
            <AirVent className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white leading-snug">
              {language === 'TH'
                ? AIR_CONDITIONER_METADATA.titleTh
                : AIR_CONDITIONER_METADATA.titleEn}
            </h2>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400 mt-1">
              <span>
                {language === 'TH'
                  ? AIR_CONDITIONER_METADATA.subtitleTh
                  : AIR_CONDITIONER_METADATA.subtitleEn}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {language === 'TH'
                  ? AIR_CONDITIONER_METADATA.lastUpdatedTh
                  : AIR_CONDITIONER_METADATA.lastUpdatedEn}
              </span>
            </div>
          </div>
        </div>

        {/* Document & Calendar Actions */}
        <div className="flex items-center gap-2 flex-wrap shrink-0">
          {!isAdmin && onOpenAdminPinModal && (
            <button
              type="button"
              onClick={onOpenAdminPinModal}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#1E60D5] dark:text-blue-400" />
              <span>{language === 'TH' ? 'โหมดผู้ดูแล (บุควันล้าง)' : 'Admin (Book Date)'}</span>
            </button>
          )}

          {isAdmin && onResetAssets && (
            <button
              type="button"
              onClick={() => onResetAssets()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title={language === 'TH' ? 'รีเซ็ตข้อมูลตามเอกสาร PDF ต้นฉบับ' : 'Reset to PDF Defaults'}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{language === 'TH' ? 'รีเซ็ตข้อมูล' : 'Reset'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Upcoming 1-2 Day Advance Reminder Callout */}
      {upcomingReminders.length > 0 && (
        <div className="p-4 sm:p-5 rounded-2xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800/80 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/70 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
              <BellRing className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <div className="text-sm font-bold text-amber-950 dark:text-amber-100">
                {language === 'TH'
                  ? 'แจ้งเตือนนัดหมายล้างแอร์องค์กรที่กำลังจะถึง (ล่วงหน้า 1–2 วัน)'
                  : 'Upcoming AC Cleaning Appointment Reminder (1–2 Days Notice)'}
              </div>
              <div className="flex flex-wrap gap-2">
                {upcomingReminders.map(({ asset, daysUntil, displayDate }) => {
                  const countdownLabel =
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
                        {language === 'TH' ? asset.roomTh : asset.roomEn} ({asset.company})
                      </span>
                      <span className="font-mono tabular-nums text-amber-700 dark:text-amber-300">
                        · {displayDate} · {countdownLabel}
                      </span>
                    </span>
                  );
                })}
              </div>
            </div>
          </div>

          {onNavigateToCalendar && (
            <button
              type="button"
              onClick={() => onNavigateToCalendar(upcomingReminders[0]?.dateIso)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <CalendarIcon className="w-3.5 h-3.5" />
              <span>{language === 'TH' ? 'ดูในปฏิทินองค์กร' : 'View in Calendar'}</span>
            </button>
          )}
        </div>
      )}

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* 1. Total */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-2">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {language === 'TH' ? 'เครื่อง (ทั้งหมด)' : 'Total Units'}
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums text-[#1E60D5] dark:text-blue-400">
            {kpiStats.total}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {language === 'TH' ? 'แอร์ทุกชั้นทุกห้อง' : 'All floors & rooms'}
          </div>
        </div>

        {/* 2. Cleaned */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-2">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {language === 'TH' ? 'เครื่อง (ล้างแล้ว)' : 'Units Cleaned'}
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
            {kpiStats.completed}
          </div>
          <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {language === 'TH'
              ? AIR_CONDITIONER_METADATA.completedNoteTh
              : AIR_CONDITIONER_METADATA.completedNoteEn}
          </div>
        </div>

        {/* 3. Scheduled */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-2">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {language === 'TH' ? 'เครื่อง (นัดหมาย)' : 'Scheduled Units'}
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums text-amber-600 dark:text-amber-400">
            {kpiStats.scheduled}
          </div>
          <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {language === 'TH'
              ? 'ซิงค์ลงปฏิทินองค์กรอัตโนมัติ'
              : 'Synced to Org Calendar'}
          </div>
        </div>

        {/* 4. Next Cycle */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-2">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {language === 'TH' ? 'เครื่อง (รอบถัดไป)' : 'Next Service Cycle'}
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums text-slate-700 dark:text-slate-200">
            {kpiStats.upcoming}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {language === 'TH'
              ? AIR_CONDITIONER_METADATA.upcomingNoteTh
              : AIR_CONDITIONER_METADATA.upcomingNoteEn}
          </div>
        </div>
      </div>

      {/* Section 1: Latest Maintenance Status by Location */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xs">
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {language === 'TH'
                  ? '1. ตารางสรุปภาพรวมและสถานะการล้างแอร์ล่าสุด'
                  : '1. Latest Maintenance Status by Location'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {language === 'TH'
                  ? `แสดง ${filteredAssets.length} รายการ (${filteredUnitSum} เครื่อง) · รายการที่บุควันล้างจะแสดงในปฏิทินองค์กรอัตโนมัติ`
                  : `Showing ${filteredAssets.length} locations (${filteredUnitSum} units) · Scheduled bookings sync to Org Calendar`}
              </p>
            </div>

            {/* Search Input */}
            <div className="relative w-full md:w-72">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  language === 'TH'
                    ? 'ค้นหาห้อง, บริษัท, ประเภทแอร์...'
                    : 'Search room, company, BTU...'
                }
                className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl pl-8 pr-3 py-2 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-[#1E60D5] dark:focus:border-blue-500 transition-colors"
              />
            </div>
          </div>

          {/* Filter Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Status Filter Segmented Buttons */}
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl flex-wrap">
              {[
                { id: 'all', labelTh: 'ทั้งหมด', labelEn: 'All Statuses' },
                { id: 'completed', labelTh: 'ล้างเรียบร้อยแล้ว', labelEn: 'Cleaned' },
                { id: 'scheduled', labelTh: 'นัดหมายช่าง', labelEn: 'Scheduled' },
                { id: 'upcoming', labelTh: 'รอบบริการถัดไป', labelEn: 'Next Cycle' }
              ].map((tab) => {
                const isActive = statusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id as 'all' | AirConditionerStatus)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {language === 'TH' ? tab.labelTh : tab.labelEn}
                  </button>
                );
              })}
            </div>

            {/* Floor Filter Buttons */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => setFloorFilter('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  floorFilter === 'all'
                    ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-800 text-[#1E60D5] dark:text-blue-300'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {language === 'TH' ? 'ทุกชั้น' : 'All Floors'}
              </button>
              {floorOptions.map((floor) => (
                <button
                  key={floor}
                  type="button"
                  onClick={() => setFloorFilter(floor)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    floorFilter === floor
                      ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-800 text-[#1E60D5] dark:text-blue-300'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {floor}
                </button>
              ))}
            </div>
          </div>
          {/* Bulk Selection Action Bar (Admin Only) */}
          {isAdmin && selectedAssets.length > 0 && (
            <div className="p-3 rounded-xl bg-blue-50/90 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <CheckSquare className="w-4 h-4 text-[#1E60D5] dark:text-blue-400 shrink-0" />
                <span>
                  {language === 'TH'
                    ? `เลือกแล้ว ${selectedAssets.length} รายการ (รวม ${selectedUnitSum} เครื่อง)`
                    : `Selected ${selectedAssets.length} locations (${selectedUnitSum} units)`}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                >
                  {language === 'TH' ? 'ล้างที่เลือก' : 'Clear'}
                </button>
                <button
                  type="button"
                  onClick={openBulkBookingModal}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#1E60D5] hover:bg-blue-700 text-white text-xs font-bold shadow-2xs transition-colors cursor-pointer"
                >
                  <CalendarPlus className="w-3.5 h-3.5" />
                  <span>
                    {language === 'TH'
                      ? `บุควันล้างพร้อมกัน (${selectedAssets.length})`
                      : `Book Same Date (${selectedAssets.length})`}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Table */}
        {filteredAssets.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                  {isAdmin && (
                    <th className="py-3 pl-4 pr-2 w-10 text-center">
                      <input
                        type="checkbox"
                        checked={allFilteredSelected}
                        onChange={toggleSelectAllFiltered}
                        aria-label={language === 'TH' ? 'เลือกทั้งหมด' : 'Select all'}
                        title={language === 'TH' ? 'เลือกทั้งหมดเพื่อบุควันล้างพร้อมกัน' : 'Select all for bulk booking'}
                        className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-[#1E60D5] focus:ring-[#1E60D5] cursor-pointer align-middle"
                      />
                    </th>
                  )}
                  <th className="py-3 px-4 whitespace-nowrap">
                    {language === 'TH' ? 'ชั้น (Floor)' : 'Floor'}
                  </th>
                  <th className="py-3 px-4 whitespace-nowrap">
                    {language === 'TH' ? 'สังกัด / บริษัท' : 'Company'}
                  </th>
                  <th className="py-3 px-4 whitespace-nowrap">
                    {language === 'TH' ? 'ห้อง / ตำแหน่งติดตั้ง' : 'Room / Location'}
                  </th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">
                    {language === 'TH' ? 'จำนวนแอร์' : 'Units'}
                  </th>
                  <th className="py-3 px-4 whitespace-nowrap">
                    {language === 'TH' ? 'ประเภทแอร์ & ขนาด BTU' : 'AC Type & BTU'}
                  </th>
                  <th className="py-3 px-4 whitespace-nowrap">
                    {language === 'TH' ? 'สถานะการล้างแอร์ล่าสุด' : 'Latest Maintenance Status'}
                  </th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">
                    {language === 'TH' ? 'วันที่บริการ / นัดหมาย' : 'Service / Schedule'}
                  </th>
                  <th className="py-3 px-4 text-center whitespace-nowrap">
                    {language === 'TH' ? 'ปฏิทิน / บุค' : 'Calendar'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {filteredAssets.map((item) => {
                  const statusConfig =
                    item.status === 'completed'
                      ? {
                          icon: CheckCircle2,
                          textClass: 'text-emerald-700 dark:text-emerald-400',
                          iconClass: 'text-emerald-600 dark:text-emerald-400'
                        }
                      : item.status === 'scheduled'
                      ? {
                          icon: Hourglass,
                          textClass: 'text-amber-700 dark:text-amber-400',
                          iconClass: 'text-amber-600 dark:text-amber-400'
                        }
                      : {
                          icon: Clock,
                          textClass: 'text-slate-700 dark:text-slate-300',
                          iconClass: 'text-slate-500 dark:text-slate-400'
                        };

                  const StatusIcon = statusConfig.icon;
                  const daysUntil =
                    item.status === 'scheduled' ? getDaysUntilDate(item.scheduledDateIso) : null;
                  const isDueSoon = daysUntil !== null && daysUntil >= 0 && daysUntil <= 2;
                  const isRowSelected = isAdmin && selectedIds.includes(item.id);

                  return (
                    <tr
                      key={item.id}
                      className={`transition-colors ${
                        isRowSelected
                          ? 'bg-blue-50/70 dark:bg-blue-950/30 hover:bg-blue-50 dark:hover:bg-blue-950/40'
                          : isDueSoon
                          ? 'bg-amber-50/40 dark:bg-amber-950/20 hover:bg-amber-50/70 dark:hover:bg-amber-950/30'
                          : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      {isAdmin && (
                        <td className="py-3 pl-4 pr-2 text-center">
                          <input
                            type="checkbox"
                            checked={isRowSelected}
                            onChange={() => toggleSelectRow(item.id)}
                            aria-label={language === 'TH' ? `เลือก ${item.roomTh}` : `Select ${item.roomEn}`}
                            className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-[#1E60D5] focus:ring-[#1E60D5] cursor-pointer align-middle"
                          />
                        </td>
                      )}
                      <td className="py-3 px-4 font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {language === 'TH' ? item.floor : item.floorEn}
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                        {item.company}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-800 dark:text-slate-200">
                        <div>{language === 'TH' ? item.roomTh : item.roomEn}</div>
                        {item.notes && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {item.notes}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-white whitespace-nowrap">
                        {item.unitCount}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                        {language === 'TH' ? item.typeAndBtuTh : item.typeAndBtuEn}
                      </td>
                      <td className="py-3 px-4">
                        <div className={`inline-flex items-center gap-1.5 font-semibold ${statusConfig.textClass}`}>
                          <StatusIcon className={`w-3.5 h-3.5 shrink-0 ${statusConfig.iconClass}`} />
                          <span>
                            {language === 'TH' ? item.statusLabelTh : item.statusLabelEn}
                          </span>
                        </div>
                        {isDueSoon && (
                          <div className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 text-[10px] font-bold ml-0 sm:ml-2">
                            <BellRing className="w-3 h-3 shrink-0" />
                            <span>
                              {daysUntil === 0
                                ? language === 'TH'
                                  ? 'ถึงกำหนดวันนี้'
                                  : 'Due Today'
                                : daysUntil === 1
                                ? language === 'TH'
                                  ? 'พรุ่งนี้ (อีก 1 วัน)'
                                  : 'Tomorrow'
                                : language === 'TH'
                                ? 'อีก 2 วัน'
                                : 'In 2 Days'}
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {language === 'TH' ? item.serviceDateTh : item.serviceDateEn}
                      </td>
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {item.status === 'scheduled' && item.scheduledDateIso && onNavigateToCalendar && (
                            <button
                              type="button"
                              onClick={() => onNavigateToCalendar(item.scheduledDateIso)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-50 dark:bg-cyan-950/60 border border-cyan-200 dark:border-cyan-800/70 text-cyan-700 dark:text-cyan-300 hover:bg-cyan-100 dark:hover:bg-cyan-900/60 text-[11px] font-semibold transition-colors cursor-pointer"
                              title={language === 'TH' ? 'เปิดดูในปฏิทินองค์กร' : 'View in Org Calendar'}
                            >
                              <CalendarIcon className="w-3 h-3 shrink-0" />
                              <span>{language === 'TH' ? 'ลงปฏิทินแล้ว' : 'In Calendar'}</span>
                            </button>
                          )}

                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => openBookingModal(item)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800/70 text-[#1E60D5] dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-[11px] font-semibold transition-colors cursor-pointer"
                            >
                              <CalendarPlus className="w-3 h-3 shrink-0" />
                              <span>
                                {item.status === 'scheduled'
                                  ? language === 'TH'
                                    ? 'แก้ไขนัด'
                                    : 'Edit Date'
                                  : language === 'TH'
                                  ? 'บุควันล้าง'
                                  : 'Book Date'}
                              </span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-12 px-6 text-center space-y-3">
            <AirVent className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" />
            <div className="text-sm font-bold text-slate-800 dark:text-slate-200">
              {language === 'TH'
                ? 'ไม่พบข้อมูลเครื่องปรับอากาศที่ตรงกับเงื่อนไข'
                : 'No matching air conditioner records found'}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {language === 'TH'
                ? 'ลองเปลี่ยนคำค้นหาหรือล้างตัวกรองเพื่อดูข้อมูลทั้งหมด'
                : 'Try adjusting your search keyword or reset the filters.'}
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{language === 'TH' ? 'แสดงรายการทั้งหมด' : 'Reset Filters'}</span>
            </button>
          </div>
        )}
      </section>

      {/* Section 2: 8-Step Service Quality Standard Checklist */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Wrench className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {language === 'TH'
                  ? '2. ข้อกำหนดและขั้นตอนมาตรฐานการล้างแอร์ 8 ขั้นตอน'
                  : '2. 8-Step Air Conditioner Cleaning Quality Standard Checklist'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {language === 'TH'
                  ? 'Service Quality Standard Checklist สำหรับงานบริการล้างบำรุงรักษาเครื่องปรับอากาศองค์กร'
                  : 'Service Quality Standard Checklist enforced for corporate AC preventive maintenance'}
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {AIR_CONDITIONER_CHECKLIST.map((step) => (
            <div
              key={step.step}
              className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800"
            >
              <CheckSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div className="min-w-0 space-y-0.5">
                <div className="text-xs font-bold text-slate-900 dark:text-white font-mono tabular-nums">
                  {language === 'TH' ? step.titleTh : step.titleEn}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {language === 'TH' ? step.descriptionTh : step.descriptionEn}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Admin AC Cleaning Booking Modal (Single or Bulk Same-Day) */}
      {bookingTargets.length > 0 && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in"
          onClick={() => setBookingTargets([])}
        >
          <div
            className="relative w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#1E60D5] dark:text-blue-400 flex items-center justify-center shrink-0">
                  <CalendarPlus className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {bookingTargets.length > 1
                      ? language === 'TH'
                        ? `บุควันล้างแอร์พร้อมกัน (${bookingTargets.length} รายการ)`
                        : `Bulk Book AC Cleaning (${bookingTargets.length} locations)`
                      : language === 'TH'
                      ? 'บุควันล้างแอร์องค์กร'
                      : 'Book AC Cleaning Date'}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {bookingTargets.length > 1
                      ? language === 'TH'
                        ? `รวม ${bookingTargets.reduce((s, t) => s + t.unitCount, 0)} เครื่อง · นัดวันเดียวกันทั้งหมด`
                        : `${bookingTargets.reduce((s, t) => s + t.unitCount, 0)} total units · Same-day schedule`
                      : `${language === 'TH' ? bookingTargets[0].roomTh : bookingTargets[0].roomEn} · ${bookingTargets[0].company}`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setBookingTargets([])}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveBooking} className="p-5 space-y-4">
              {bookingError && (
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-300 text-xs">
                  {bookingError}
                </div>
              )}

              {bookingTargets.length > 1 && (
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1.5 max-h-32 overflow-y-auto">
                  <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                    {language === 'TH' ? 'รายการแอร์ที่เลือก:' : 'Selected AC locations:'}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {bookingTargets.map((t) => (
                      <span
                        key={t.id}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200"
                      >
                        <span>{language === 'TH' ? t.roomTh : t.roomEn}</span>
                        <span className="font-mono text-slate-400">({t.unitCount})</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {language === 'TH' ? 'สถานะการบำรุงรักษา' : 'Maintenance Status'}
                </label>
                <select
                  value={bookingStatus}
                  onChange={(e) => setBookingStatus(e.target.value as AirConditionerStatus)}
                  className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2.5 text-slate-900 dark:text-white focus:outline-none focus:border-[#1E60D5]"
                >
                  <option value="scheduled">
                    {language === 'TH'
                      ? 'นัดหมายช่าง (ลงปฏิทินองค์กร + แจ้งเตือนล่วงหน้า 1-2 วัน)'
                      : 'Scheduled (Sync to Calendar + 1-2 Day Reminder)'}
                  </option>
                  <option value="completed">
                    {language === 'TH' ? 'ล้างเรียบร้อยแล้ว' : 'Cleaned (Completed)'}
                  </option>
                  <option value="upcoming">
                    {language === 'TH' ? 'รอบบริการถัดไป (ยังไม่ระบุวันนัด)' : 'Next Service Cycle (Unscheduled)'}
                  </option>
                </select>
              </div>

              {bookingStatus !== 'upcoming' && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {language === 'TH' ? 'วันที่นัดหมาย / วันที่ล้างแอร์' : 'Scheduled / Service Date'}
                  </label>
                  <input
                    type="date"
                    value={bookingDateIso}
                    onChange={(e) => setBookingDateIso(e.target.value)}
                    className="w-full text-xs font-mono rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2.5 text-slate-900 dark:text-white focus:outline-none focus:border-[#1E60D5]"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {language === 'TH' ? 'อ้างอิงเลขที่ใบเสนอราคา (ถ้ามี)' : 'Quotation Ref (Optional)'}
                </label>
                <input
                  type="text"
                  value={bookingQuotationRef}
                  onChange={(e) => setBookingQuotationRef(e.target.value)}
                  placeholder={language === 'TH' ? 'เช่น เลขที่เอกสารอ้างอิง (ถ้ามี)' : 'e.g. Reference No. (Optional)'}
                  className="w-full text-xs font-mono rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2.5 text-slate-900 dark:text-white focus:outline-none focus:border-[#1E60D5]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {language === 'TH' ? 'หมายเหตุเพิ่มเติม' : 'Notes'}
                </label>
                <input
                  type="text"
                  value={bookingNotes}
                  onChange={(e) => setBookingNotes(e.target.value)}
                  placeholder={language === 'TH' ? 'เช่น ช่างเข้าเวลา 09:00 น.' : 'e.g. Technician arrives at 09:00'}
                  className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2.5 text-slate-900 dark:text-white focus:outline-none focus:border-[#1E60D5]"
                />
              </div>

              {bookingStatus === 'scheduled' && (
                <div className="p-3 rounded-xl bg-cyan-50/80 dark:bg-cyan-950/40 border border-cyan-200 dark:border-cyan-800/70 text-[11px] text-cyan-800 dark:text-cyan-200 flex items-start gap-2">
                  <CalendarIcon className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>
                    {language === 'TH'
                      ? 'ระบบจะลงวันนัดหมายนี้ในหน้า "ปฏิทินองค์กร" โดยอัตโนมัติ และแจ้งเตือนล่วงหน้าก่อนถึงวันนัด 1–2 วัน'
                      : 'This booking will automatically appear on the Organization Calendar and trigger a 1–2 day advance reminder.'}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  disabled={isSavingBooking}
                  onClick={() => setBookingTargets([])}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {language === 'TH' ? 'ยกเลิก' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={isSavingBooking}
                  className="px-4 py-2 rounded-xl bg-[#1E60D5] hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-bold shadow-xs cursor-pointer"
                >
                  {isSavingBooking
                    ? language === 'TH'
                      ? 'กำลังบันทึก...'
                      : 'Saving...'
                    : bookingTargets.length > 1
                    ? language === 'TH'
                      ? `บันทึกพร้อมกัน (${bookingTargets.length} รายการ)`
                      : `Save All (${bookingTargets.length})`
                    : language === 'TH'
                    ? 'บันทึกนัดหมาย'
                    : 'Save Booking'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
