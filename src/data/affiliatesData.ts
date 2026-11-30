import type { AffiliateCompany } from '../types/index.ts';

/**
 * Global Qisheng Group Affiliates Directory
 * Hardcoded default corporate entities available universally across all deployments and sessions.
 */
export const INITIAL_AFFILIATES: AffiliateCompany[] = [
  {
    id: 'aff-qisheng-consulting',
    nameTh: 'บริษัท ฉี เซิง คอนซัลติ้ง จำกัด',
    nameEn: 'QI SHENG CONSULTING CO., LTD.',
    shortCode: 'QSC',
    businessTypeTh: 'ที่ปรึกษาธุรกิจ บัญชี ภาษี และบริหารจัดการองค์กร',
    businessTypeEn: 'Business, Accounting, Tax & Corporate Consulting',
    taxId: '0215560005884',
    phone: '083-830-0888 / 097-349-4498',
    email: 'qishengkeji@hotmail.com',
    addressTh: '888/11 หมู่ 4 ต.มาบยางพร อ.ปลวกแดง จ.ระยอง 21140',
    addressEn: '888/11 Moo 4, Mabyangporn, Pluakdaeng, Rayong 21140',
    operatingHours: 'วันจันทร์ - ศุกร์ 08:00 - 17:00 น.',
    isHeadquarters: true,
    notes: 'สำนักงานใหญ่กลุ่มบริษัท ฉี เซิง ให้บริการด้านบัญชี ภาษีอากร และที่ปรึกษาองค์กรครบวงจร',
    updatedAt: '2026-10-14'
  },
  {
    id: 'aff-qs-boi',
    nameTh: 'บริษัท คิวเอส บีโอไอ จำกัด',
    nameEn: 'QS BOI CO., LTD.',
    shortCode: 'QS BOI',
    businessTypeTh: 'ที่ปรึกษาสิทธิประโยชน์ส่งเสริมการลงทุน (BOI) และพิธีการนำเข้า-ส่งออก',
    businessTypeEn: 'BOI Investment Promotion & Import-Export Advisory',
    taxId: '0215567013173',
    phone: '097-349-4498',
    email: 'qishengkeji@hotmail.com',
    addressTh: '888/11 หมู่ 4 ต.มาบยางพร อ.ปลวกแดง จ.ระยอง 21140',
    addressEn: '888/11 Moo 4, Mabyangporn, Pluakdaeng, Rayong 21140',
    operatingHours: 'วันจันทร์ - ศุกร์ 08:00 - 17:00 น.',
    isHeadquarters: false,
    notes: 'ดูแลงานยื่นขอรับการส่งเสริมการลงทุน BOI, สิทธิประโยชน์เครื่องจักร/วัตถุดิบ และระบบ e-MT / Single Window',
    updatedAt: '2026-10-14'
  }
];
