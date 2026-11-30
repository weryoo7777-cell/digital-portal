import type { AirConditionerAsset, AirConditionerChecklistStep } from '../types/index.ts';

export const AIR_CONDITIONER_PDF_PATH = '/assets/aistudio/________________Air_Conditioner_Asset________a569f7cf.pdf';

export const AIR_CONDITIONER_METADATA = {
  titleTh: 'ระบบบริหารจัดการและทะเบียนเครื่องปรับอากาศ',
  titleEn: 'Air Conditioner Management System',
  subtitleTh: 'บริษัท ฉี เซิง คอนซัลติ้ง จำกัด และบริษัทในเครือ',
  subtitleEn: 'QI SHENG CONSULTING CO., LTD. & Affiliates',
  lastUpdatedTh: 'อัปเดตประวัติการล้างแอร์ล่าสุด: 28 พ.ย. & 12 ธ.ค. 2569',
  lastUpdatedEn: 'Latest Cleaning History Update: 28 Nov & 12 Dec 2026',
  vendorNameTh: 'คูลเซฟ แอร์บ้าน (CoolSafe AIR & HOME)',
  vendorNameEn: 'CoolSafe AIR & HOME',
  quotationNumber: 'QU-6911024',
  quotationTotalBaht: '5,000.00',
  quotationUnitCount: 6,
  totalUnits: 11,
  completedUnits: 4,
  scheduledUnits: 2,
  upcomingUnits: 5,
  completedNoteTh: '28/11/2026 (ครัว & Qs)',
  completedNoteEn: '28/11/2026 (Kitchen & Qs)',
  scheduledNoteTh: '12/12/2026 (คุณฉี & บัญชี)',
  scheduledNoteEn: '12/12/2026 (Khun Qi & Accounting)',
  upcomingNoteTh: 'ห้องประชุม/Server/ฯลฯ',
  upcomingNoteEn: 'Meeting Room / Server / Others'
};

export const AIR_CONDITIONER_ASSETS: AirConditionerAsset[] = [
  {
    id: 'ac-1',
    floor: 'ชั้นที่ 1',
    floorEn: 'Floor 1',
    company: 'Qisheng',
    roomTh: 'ห้องอาหาร / ครัว',
    roomEn: 'Dining Room / Kitchen',
    unitCount: 2,
    typeAndBtuTh: 'แอร์ติดผนัง 12,000 BTU (2 ตัว)',
    typeAndBtuEn: 'Wall-Mounted 12,000 BTU (2 units)',
    status: 'completed',
    statusLabelTh: 'ล้างเรียบร้อยแล้ว (มาตรฐาน 8 ข้อ)',
    statusLabelEn: 'Cleaned (8-Step Standard)',
    serviceDateTh: '28/11/2026',
    serviceDateEn: '28/11/2026',
    scheduledDateIso: '2026-11-28'
  },
  {
    id: 'ac-2',
    floor: 'ชั้นที่ 1',
    floorEn: 'Floor 1',
    company: 'Qsprinting',
    roomTh: 'ห้องปริ้นติ้ง',
    roomEn: 'Printing Room',
    unitCount: 2,
    typeAndBtuTh: 'แอร์ติดผนัง 12,000 BTU (2 ตัว)',
    typeAndBtuEn: 'Wall-Mounted 12,000 BTU (2 units)',
    status: 'completed',
    statusLabelTh: 'ล้างเรียบร้อยแล้ว (มาตรฐาน 8 ข้อ)',
    statusLabelEn: 'Cleaned (8-Step Standard)',
    serviceDateTh: '28/11/2026',
    serviceDateEn: '28/11/2026',
    scheduledDateIso: '2026-11-28'
  },
  {
    id: 'ac-3',
    floor: 'ชั้นที่ 2',
    floorEn: 'Floor 2',
    company: 'Qisheng',
    roomTh: 'ห้องคุณฉี',
    roomEn: 'Khun Qi Office',
    unitCount: 1,
    typeAndBtuTh: 'แอร์แบบตั้งแขวน 18,000 BTU (1 ตัว)',
    typeAndBtuEn: 'Floor/Ceiling Suspended 18,000 BTU (1 unit)',
    status: 'scheduled',
    statusLabelTh: 'กำหนดการนัดหมายช่าง (ใบเสนอราคา QU-6911024)',
    statusLabelEn: 'Technician Scheduled (Quotation QU-6911024)',
    serviceDateTh: '12/12/2026',
    serviceDateEn: '12/12/2026',
    scheduledDateIso: '2026-12-12',
    quotationRef: 'QU-6911024'
  },
  {
    id: 'ac-4',
    floor: 'ชั้นที่ 2',
    floorEn: 'Floor 2',
    company: 'Qisheng',
    roomTh: 'ห้องบัญชี (แอร์แขวน)',
    roomEn: 'Accounting Room (Suspended AC)',
    unitCount: 1,
    typeAndBtuTh: 'แอร์แบบตั้งแขวน 18,000 BTU (1 ตัว)',
    typeAndBtuEn: 'Floor/Ceiling Suspended 18,000 BTU (1 unit)',
    status: 'scheduled',
    statusLabelTh: 'กำหนดการนัดหมายช่าง (ใบเสนอราคา QU-6911024)',
    statusLabelEn: 'Technician Scheduled (Quotation QU-6911024)',
    serviceDateTh: '12/12/2026',
    serviceDateEn: '12/12/2026',
    scheduledDateIso: '2026-12-12',
    quotationRef: 'QU-6911024'
  },
  {
    id: 'ac-5',
    floor: 'ชั้นที่ 1',
    floorEn: 'Floor 1',
    company: 'Qisheng',
    roomTh: 'ห้องประชุม',
    roomEn: 'Meeting Room',
    unitCount: 1,
    typeAndBtuTh: 'แอร์ฝังฝ้าเพดาน 24,000 BTU',
    typeAndBtuEn: 'Ceiling Cassette 24,000 BTU',
    status: 'upcoming',
    statusLabelTh: 'รอบบริการถัดไป (พฤษภาคม 2570)',
    statusLabelEn: 'Next Service Cycle (May 2027)',
    serviceDateTh: 'รอถึงรอบบริการ',
    serviceDateEn: 'Pending Next Cycle'
  },
  {
    id: 'ac-6',
    floor: 'ชั้นที่ 2',
    floorEn: 'Floor 2',
    company: 'Qisheng',
    roomTh: 'ห้องบัญชี (ติดผนัง + ฝังฝ้า)',
    roomEn: 'Accounting Room (Wall + Cassette)',
    unitCount: 2,
    typeAndBtuTh: 'ติดผนัง 1 ตัว + ฝังฝ้าฝั่งพี่พิน 1 ตัว',
    typeAndBtuEn: '1 Wall-Mounted + 1 Ceiling Cassette (Phi Pin side)',
    status: 'upcoming',
    statusLabelTh: 'รอบบริการถัดไป (พฤษภาคม 2570)',
    statusLabelEn: 'Next Service Cycle (May 2027)',
    serviceDateTh: 'รอถึงรอบบริการ',
    serviceDateEn: 'Pending Next Cycle'
  },
  {
    id: 'ac-7',
    floor: 'ชั้นที่ 3',
    floorEn: 'Floor 3',
    company: 'QSBOI',
    roomTh: 'ห้อง QSBOI',
    roomEn: 'QSBOI Office',
    unitCount: 1,
    typeAndBtuTh: 'แอร์แบบตั้งแขวน 24,000 BTU',
    typeAndBtuEn: 'Floor/Ceiling Suspended 24,000 BTU',
    status: 'upcoming',
    statusLabelTh: 'รอบบริการถัดไป (พฤษภาคม 2570)',
    statusLabelEn: 'Next Service Cycle (May 2027)',
    serviceDateTh: 'รอถึงรอบบริการ',
    serviceDateEn: 'Pending Next Cycle'
  },
  {
    id: 'ac-8',
    floor: 'ชั้นที่ 3',
    floorEn: 'Floor 3',
    company: 'QSBOI',
    roomTh: 'ห้อง Server (เปิด 24 ชม.)',
    roomEn: 'Server Room (24-Hour Operation)',
    unitCount: 1,
    typeAndBtuTh: 'แอร์ติดผนัง 18,000 BTU',
    typeAndBtuEn: 'Wall-Mounted 18,000 BTU',
    status: 'upcoming',
    statusLabelTh: 'รอบบริการถัดไป (กุมภาพันธ์ 2570)',
    statusLabelEn: 'Next Service Cycle (February 2027)',
    serviceDateTh: 'ล้างทุก 3 เดือน',
    serviceDateEn: 'Cleaned Every 3 Months'
  }
];

export const AIR_CONDITIONER_CHECKLIST: AirConditionerChecklistStep[] = [
  {
    step: 1,
    titleTh: 'ขั้นตอนที่ 1',
    titleEn: 'Step 1',
    descriptionTh: 'ถอดหน้ากากและแผ่นกรองอากาศ (Filter) ทำความสะอาดขจัดฝุ่นสะสม',
    descriptionEn: 'Remove front cover and air filters to thoroughly clean accumulated dust.'
  },
  {
    step: 2,
    titleTh: 'ขั้นตอนที่ 2',
    titleEn: 'Step 2',
    descriptionTh: 'ถอดถาดน้ำทิ้งและชุดใบสวิง (เท่าที่รุ่นรองรับ) เพื่อล้างสิ่งสกปรกภายใน',
    descriptionEn: 'Detach drain pan and swing louvers (where supported) to wash internal buildup.'
  },
  {
    step: 3,
    titleTh: 'ขั้นตอนที่ 3',
    titleEn: 'Step 3',
    descriptionTh: 'ล้างคอยล์เย็นด้วยน้ำแรงดันที่เหมาะสม พร้อมขจัดคราบฝุ่นและเชื้อรา',
    descriptionEn: 'Wash evaporator coils using calibrated water pressure to remove dust and mold.'
  },
  {
    step: 4,
    titleTh: 'ขั้นตอนที่ 4',
    titleEn: 'Step 4',
    descriptionTh: 'ล้างโบลเวอร์ (พัดลมกรงกระรอก) ให้สะอาด ปราศจากเมือกและคราบฝุ่น',
    descriptionEn: 'Clean blower fan wheel completely to eliminate slime and dust deposits.'
  },
  {
    step: 5,
    titleTh: 'ขั้นตอนที่ 5',
    titleEn: 'Step 5',
    descriptionTh: 'ล้างถาดรองน้ำทิ้งและตรวจสอบท่อน้ำทิ้ง พร้อมเป่าทำความสะอาดป้องกันการอุดตัน',
    descriptionEn: 'Clean drain tray, inspect drainage line, and flush pipe to prevent blockages.'
  },
  {
    step: 6,
    titleTh: 'ขั้นตอนที่ 6',
    titleEn: 'Step 6',
    descriptionTh: 'เช็ดทำความสะอาดตัวเครื่องทั้งภายในและภายนอกให้แห้งสนิทเรียบร้อย',
    descriptionEn: 'Wipe down both interior and exterior unit surfaces until completely dry.'
  },
  {
    step: 7,
    titleTh: 'ขั้นตอนที่ 7',
    titleEn: 'Step 7',
    descriptionTh: 'ตรวจสอบการทำงานของเครื่องหลังล้าง เช่น ความเย็น การระบายน้ำ และเสียงทำงาน',
    descriptionEn: 'Inspect post-cleaning operation including cooling output, drainage, and noise level.'
  },
  {
    step: 8,
    titleTh: 'ขั้นตอนที่ 8',
    titleEn: 'Step 8',
    descriptionTh: 'วัดอุณหภูมิและทดสอบระบบไฟฟ้า/ความเย็นให้สมบูรณ์ 100% ก่อนส่งมอบงาน',
    descriptionEn: 'Measure air temperature and verify 100% electrical and cooling performance before handover.'
  }
];

export function parseIsoDateLocal(iso?: string): Date | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso.trim())) return null;
  const [y, m, d] = iso.trim().split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) {
    return null;
  }
  return dt;
}

export function formatIsoToDisplayDate(iso?: string): string {
  const dt = parseIsoDateLocal(iso);
  if (!dt) return '';
  const dd = String(dt.getDate()).padStart(2, '0');
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const yyyy = dt.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function getLocalTodayIso(referenceDate: Date = new Date()): string {
  const yyyy = referenceDate.getFullYear();
  const mm = String(referenceDate.getMonth() + 1).padStart(2, '0');
  const dd = String(referenceDate.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function getDaysUntilDate(iso?: string, referenceDate: Date = new Date()): number | null {
  const target = parseIsoDateLocal(iso);
  if (!target) return null;
  const today = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate());
  const diffMs = target.getTime() - today.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

export interface AcUpcomingReminderItem {
  asset: AirConditionerAsset;
  daysUntil: number; // 0 = today, 1 = tomorrow, 2 = in 2 days
  dateIso: string;
  displayDate: string;
}

export function getUpcomingAcReminders(
  assets: AirConditionerAsset[],
  referenceDate: Date = new Date()
): AcUpcomingReminderItem[] {
  return assets
    .filter((asset) => asset.status === 'scheduled' && Boolean(asset.scheduledDateIso))
    .map((asset) => {
      const daysUntil = getDaysUntilDate(asset.scheduledDateIso, referenceDate);
      if (daysUntil === null || daysUntil < 0 || daysUntil > 2) return null;
      return {
        asset,
        daysUntil,
        dateIso: asset.scheduledDateIso!,
        displayDate: formatIsoToDisplayDate(asset.scheduledDateIso) || asset.serviceDateTh
      };
    })
    .filter((item): item is AcUpcomingReminderItem => item !== null)
    .sort((a, b) => a.daysUntil - b.daysUntil);
}

