import React, { useState, useMemo } from 'react';
import {
  AirVent,
  Search,
  CheckCircle2,
  Hourglass,
  Clock,
  FileText,
  ExternalLink,
  Eye,
  EyeOff,
  CheckSquare,
  RotateCcw,
  Wrench
} from 'lucide-react';
import { AirConditionerStatus } from '../types';
import {
  AIR_CONDITIONER_ASSETS,
  AIR_CONDITIONER_CHECKLIST,
  AIR_CONDITIONER_METADATA,
  AIR_CONDITIONER_PDF_PATH
} from '../data/airConditionerData';

interface AirConditionerViewProps {
  language: 'TH' | 'EN';
}

export const AirConditionerView: React.FC<AirConditionerViewProps> = ({ language }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | AirConditionerStatus>('all');
  const [floorFilter, setFloorFilter] = useState<string>('all');
  const [showPdfPreview, setShowPdfPreview] = useState(false);

  const floorOptions = useMemo(() => {
    const uniqueFloors = Array.from(new Set(AIR_CONDITIONER_ASSETS.map((item) => item.floor)));
    return uniqueFloors;
  }, []);

  const filteredAssets = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return AIR_CONDITIONER_ASSETS.filter((item) => {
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
        item.serviceDateTh.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, statusFilter, floorFilter]);

  const filteredUnitSum = useMemo(
    () => filteredAssets.reduce((sum, item) => sum + item.unitCount, 0),
    [filteredAssets]
  );

  const resetFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setFloorFilter('all');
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

        {/* Document Actions */}
        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <button
            type="button"
            onClick={() => setShowPdfPreview((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {showPdfPreview ? (
              <>
                <EyeOff className="w-3.5 h-3.5" />
                <span>{language === 'TH' ? 'ซ่อนไฟล์ PDF' : 'Hide PDF'}</span>
              </>
            ) : (
              <>
                <Eye className="w-3.5 h-3.5 text-[#1E60D5] dark:text-blue-400" />
                <span>{language === 'TH' ? 'แสดงเอกสาร PDF ต้นฉบับ' : 'Preview Source PDF'}</span>
              </>
            )}
          </button>

          <a
            href={AIR_CONDITIONER_PDF_PATH}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1E60D5] hover:bg-blue-700 text-white text-xs font-semibold transition-colors shadow-2xs whitespace-nowrap shrink-0"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{language === 'TH' ? 'เปิดไฟล์ PDF' : 'Open PDF'}</span>
            <ExternalLink className="w-3 h-3 opacity-80" />
          </a>
        </div>
      </div>

      {/* Collapsible Embedded Original PDF Preview */}
      {showPdfPreview && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xs">
          <div className="px-5 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-800/40">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
              <FileText className="w-4 h-4 text-[#1E60D5] dark:text-blue-400" />
              <span>
                {language === 'TH'
                  ? 'เอกสารต้นฉบับ: Air Conditioner Asset & Maintenance Report'
                  : 'Source Document: Air Conditioner Asset & Maintenance Report'}
              </span>
            </div>
            <a
              href={AIR_CONDITIONER_PDF_PATH}
              download="Air_Conditioner_Asset_Qisheng.pdf"
              className="text-xs font-semibold text-[#1E60D5] dark:text-blue-400 hover:underline whitespace-nowrap"
            >
              {language === 'TH' ? 'ดาวน์โหลด PDF' : 'Download PDF'}
            </a>
          </div>
          <div className="w-full h-[540px] bg-slate-100 dark:bg-slate-950">
            <iframe
              src={AIR_CONDITIONER_PDF_PATH}
              title="Air Conditioner Asset Management PDF"
              className="w-full h-full border-0"
            />
          </div>
        </div>
      )}

      {/* KPI Summary Strip (5 metrics matching PDF) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        {/* 1. Total */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-2">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {language === 'TH' ? 'เครื่อง (ทั้งหมด)' : 'Total Units'}
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums text-[#1E60D5] dark:text-blue-400">
            {AIR_CONDITIONER_METADATA.totalUnits}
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
            {AIR_CONDITIONER_METADATA.completedUnits}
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
            {AIR_CONDITIONER_METADATA.scheduledUnits}
          </div>
          <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {language === 'TH'
              ? AIR_CONDITIONER_METADATA.scheduledNoteTh
              : AIR_CONDITIONER_METADATA.scheduledNoteEn}
          </div>
        </div>

        {/* 4. Next Cycle */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-2">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {language === 'TH' ? 'เครื่อง (รอบถัดไป)' : 'Next Service Cycle'}
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums text-slate-700 dark:text-slate-200">
            {AIR_CONDITIONER_METADATA.upcomingUnits}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {language === 'TH'
              ? AIR_CONDITIONER_METADATA.upcomingNoteTh
              : AIR_CONDITIONER_METADATA.upcomingNoteEn}
          </div>
        </div>

        {/* 5. Quotation Total */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-2 sm:col-span-2 lg:col-span-1">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {language === 'TH'
              ? 'บาท (ยอดรวมใบเสนอราคา คูลเซฟ)'
              : 'THB (CoolSafe Quotation)'}
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
            {AIR_CONDITIONER_METADATA.quotationTotalBaht}
          </div>
          <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {language === 'TH'
              ? `เลขที่ ${AIR_CONDITIONER_METADATA.quotationNumber} (รวม ${AIR_CONDITIONER_METADATA.quotationUnitCount} เครื่อง)`
              : `Ref ${AIR_CONDITIONER_METADATA.quotationNumber} (${AIR_CONDITIONER_METADATA.quotationUnitCount} units)`}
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
                  ? `ผู้ให้บริการ: ${AIR_CONDITIONER_METADATA.vendorNameTh} · แสดง ${filteredAssets.length} รายการ (${filteredUnitSum} เครื่อง)`
                  : `Vendor: ${AIR_CONDITIONER_METADATA.vendorNameEn} · Showing ${filteredAssets.length} locations (${filteredUnitSum} units)`}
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
        </div>

        {/* Table */}
        {filteredAssets.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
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

                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-4 font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {language === 'TH' ? item.floor : item.floorEn}
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                        {item.company}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-800 dark:text-slate-200">
                        {language === 'TH' ? item.roomTh : item.roomEn}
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
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {language === 'TH' ? item.serviceDateTh : item.serviceDateEn}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-slate-50 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-100">
                  <td colSpan={3} className="py-3 px-4">
                    {language === 'TH'
                      ? 'รวมเครื่องปรับอากาศทั้งหมดในระบบ'
                      : 'Total Air Conditioners in System'}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[#1E60D5] dark:text-blue-400 whitespace-nowrap">
                    {filteredUnitSum} {language === 'TH' ? 'เครื่อง' : 'units'}
                  </td>
                  <td colSpan={2} className="py-3 px-4 text-slate-600 dark:text-slate-300 font-semibold">
                    {language === 'TH'
                      ? `ล้างในรอบนี้ ${AIR_CONDITIONER_METADATA.quotationUnitCount} เครื่อง (เสร็จ ${AIR_CONDITIONER_METADATA.completedUnits} + นัดหมาย ${AIR_CONDITIONER_METADATA.scheduledUnits}) · ${AIR_CONDITIONER_METADATA.vendorNameTh}`
                      : `Current batch: ${AIR_CONDITIONER_METADATA.quotationUnitCount} units (${AIR_CONDITIONER_METADATA.completedUnits} done + ${AIR_CONDITIONER_METADATA.scheduledUnits} scheduled) · ${AIR_CONDITIONER_METADATA.vendorNameEn}`}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                    {language === 'TH'
                      ? `ยอดรวม ${AIR_CONDITIONER_METADATA.quotationTotalBaht} บาท`
                      : `Total ${AIR_CONDITIONER_METADATA.quotationTotalBaht} THB`}
                  </td>
                </tr>
              </tfoot>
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
    </div>
  );
};
