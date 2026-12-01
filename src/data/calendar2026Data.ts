export interface OfficialHoliday {
  no: number;
  date: number;
  dayOfWeek: string;
  dayOfWeekTh: string;
  month: number; // 1-12
  monthNameEn: string;
  monthNameTh: string;
  occasionEn: string;
  occasionTh: string;
  isHoliday: boolean;
}

export interface MonthMeta {
  monthIndex: number; // 0-11
  monthNumber: number; // 1-12
  nameEn: string;
  nameTh: string;
  shortEn: string;
  shortTh: string;
  daysCount: number;
  startDayOfWeek: number; // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
  headerColor: string;
}

export const COMPANY_INFO = {
  nameTh: 'บริษัท ฉี เซิง คอนซัลติ้ง จำกัด',
  nameEn: 'QI SHENG CONSULTING CO.,LTD.',
  addressTh: '888/11 หมู่ 4 ต.มาบยางพร อ.ปลวกแดง จ.ระยอง 21140',
  addressEn: '888/11 Moo.4 Mabyangporn, Pluakdaeng, Rayong 21140',
  email: 'qishengkeji@hotmail.com',
  tel: '083-8300888',
  year: 2026,
  yearTh: 2569
};

export const CALENDAR_STATS = {
  totalDays: 365,
  workingDays: 247,
  publicHolidays: 14,
  weeklyHolidays: 104
};

// 14 Official Company Holidays in 2026 from QI SHENG CONSULTING CO.,LTD. document
export const OFFICIAL_HOLIDAYS_2026: OfficialHoliday[] = [
  {
    no: 1,
    date: 1,
    dayOfWeek: 'Thursday',
    dayOfWeekTh: 'พฤหัสบดี',
    month: 1,
    monthNameEn: 'Jan',
    monthNameTh: 'ม.ค.',
    occasionEn: "New Year's Day",
    occasionTh: 'วันขึ้นปีใหม่',
    isHoliday: true
  },
  {
    no: 2,
    date: 2,
    dayOfWeek: 'Friday',
    dayOfWeekTh: 'ศุกร์',
    month: 1,
    monthNameEn: 'Jan',
    monthNameTh: 'ม.ค.',
    occasionEn: "New Year's Day",
    occasionTh: 'วันขึ้นปีใหม่',
    isHoliday: true
  },
  {
    no: 3,
    date: 13,
    dayOfWeek: 'Monday',
    dayOfWeekTh: 'จันทร์',
    month: 4,
    monthNameEn: 'Apr',
    monthNameTh: 'เม.ย.',
    occasionEn: 'Songkran Festival Day',
    occasionTh: 'วันสงกรานต์',
    isHoliday: true
  },
  {
    no: 4,
    date: 14,
    dayOfWeek: 'Tuesday',
    dayOfWeekTh: 'อังคาร',
    month: 4,
    monthNameEn: 'Apr',
    monthNameTh: 'เม.ย.',
    occasionEn: 'Songkran Festival Day',
    occasionTh: 'วันสงกรานต์',
    isHoliday: true
  },
  {
    no: 5,
    date: 15,
    dayOfWeek: 'Wednesday',
    dayOfWeekTh: 'พุธ',
    month: 4,
    monthNameEn: 'Apr',
    monthNameTh: 'เม.ย.',
    occasionEn: 'Songkran Festival Day',
    occasionTh: 'วันสงกรานต์',
    isHoliday: true
  },
  {
    no: 6,
    date: 1,
    dayOfWeek: 'Friday',
    dayOfWeekTh: 'ศุกร์',
    month: 5,
    monthNameEn: 'May',
    monthNameTh: 'พ.ค.',
    occasionEn: 'National Labour Day',
    occasionTh: 'วันแรงงานแห่งชาติ',
    isHoliday: true
  },
  {
    no: 7,
    date: 12,
    dayOfWeek: 'Wednesday',
    dayOfWeekTh: 'พุธ',
    month: 8,
    monthNameEn: 'Aug',
    monthNameTh: 'ส.ค.',
    occasionEn: "Her Majesty The Queen's BirthDay",
    occasionTh: 'วันแม่แห่งชาติ ร.9',
    isHoliday: true
  },
  {
    no: 8,
    date: 1,
    dayOfWeek: 'Thursday',
    dayOfWeekTh: 'พฤหัสบดี',
    month: 10,
    monthNameEn: 'Oct',
    monthNameTh: 'ต.ค.',
    occasionEn: 'Chinese National Day',
    occasionTh: 'วันชาติจีน',
    isHoliday: true
  },
  {
    no: 9,
    date: 13,
    dayOfWeek: 'Tuesday',
    dayOfWeekTh: 'อังคาร',
    month: 10,
    monthNameEn: 'Oct',
    monthNameTh: 'ต.ค.',
    occasionEn: 'The date of the death of King Rama IX',
    occasionTh: 'วันคล้ายวันสวรรคต ร.9',
    isHoliday: true
  },
  {
    no: 10,
    date: 7,
    dayOfWeek: 'Monday',
    dayOfWeekTh: 'จันทร์',
    month: 12,
    monthNameEn: 'Dec',
    monthNameTh: 'ธ.ค.',
    occasionEn: "Father's Day (Observed)",
    occasionTh: 'ชดเชย วันคล้ายวันเฉลิมพระชนมพรรษาฯ และวันชาติ และวันพ่อแห่งชาติ',
    isHoliday: true
  },
  {
    no: 11,
    date: 28,
    dayOfWeek: 'Monday',
    dayOfWeekTh: 'จันทร์',
    month: 12,
    monthNameEn: 'Dec',
    monthNameTh: 'ธ.ค.',
    occasionEn: "New Year's Eve",
    occasionTh: 'วันสิ้นปี',
    isHoliday: true
  },
  {
    no: 12,
    date: 29,
    dayOfWeek: 'Tuesday',
    dayOfWeekTh: 'อังคาร',
    month: 12,
    monthNameEn: 'Dec',
    monthNameTh: 'ธ.ค.',
    occasionEn: "New Year's Eve",
    occasionTh: 'วันสิ้นปี',
    isHoliday: true
  },
  {
    no: 13,
    date: 30,
    dayOfWeek: 'Wednesday',
    dayOfWeekTh: 'พุธ',
    month: 12,
    monthNameEn: 'Dec',
    monthNameTh: 'ธ.ค.',
    occasionEn: "New Year's Eve",
    occasionTh: 'วันสิ้นปี',
    isHoliday: true
  },
  {
    no: 14,
    date: 31,
    dayOfWeek: 'Thursday',
    dayOfWeekTh: 'พฤหัสบดี',
    month: 12,
    monthNameEn: 'Dec',
    monthNameTh: 'ธ.ค.',
    occasionEn: "New Year's Eve",
    occasionTh: 'วันสิ้นปี',
    isHoliday: true
  }
];

export const MONTHS_2026: MonthMeta[] = [
  {
    monthIndex: 0,
    monthNumber: 1,
    nameEn: 'January',
    nameTh: 'มกราคม',
    shortEn: 'Jan',
    shortTh: 'ม.ค.',
    daysCount: 31,
    startDayOfWeek: 4, // Thu
    headerColor: 'bg-sky-600'
  },
  {
    monthIndex: 1,
    monthNumber: 2,
    nameEn: 'February',
    nameTh: 'กุมภาพันธ์',
    shortEn: 'Feb',
    shortTh: 'ก.พ.',
    daysCount: 28,
    startDayOfWeek: 0, // Sun
    headerColor: 'bg-amber-600'
  },
  {
    monthIndex: 2,
    monthNumber: 3,
    nameEn: 'March',
    nameTh: 'มีนาคม',
    shortEn: 'Mar',
    shortTh: 'มี.ค.',
    daysCount: 31,
    startDayOfWeek: 0, // Sun
    headerColor: 'bg-emerald-600'
  },
  {
    monthIndex: 3,
    monthNumber: 4,
    nameEn: 'April',
    nameTh: 'เมษายน',
    shortEn: 'Apr',
    shortTh: 'เม.ย.',
    daysCount: 30,
    startDayOfWeek: 3, // Wed
    headerColor: 'bg-sky-600'
  },
  {
    monthIndex: 4,
    monthNumber: 5,
    nameEn: 'May',
    nameTh: 'พฤษภาคม',
    shortEn: 'May',
    shortTh: 'พ.ค.',
    daysCount: 31,
    startDayOfWeek: 5, // Fri
    headerColor: 'bg-indigo-600'
  },
  {
    monthIndex: 5,
    monthNumber: 6,
    nameEn: 'June',
    nameTh: 'มิถุนายน',
    shortEn: 'Jun',
    shortTh: 'มิ.ย.',
    daysCount: 30,
    startDayOfWeek: 1, // Mon
    headerColor: 'bg-teal-600'
  },
  {
    monthIndex: 6,
    monthNumber: 7,
    nameEn: 'July',
    nameTh: 'กรกฎาคม',
    shortEn: 'Jul',
    shortTh: 'ก.ค.',
    daysCount: 31,
    startDayOfWeek: 3, // Wed
    headerColor: 'bg-blue-600'
  },
  {
    monthIndex: 7,
    monthNumber: 8,
    nameEn: 'August',
    nameTh: 'สิงหาคม',
    shortEn: 'Aug',
    shortTh: 'ส.ค.',
    daysCount: 31,
    startDayOfWeek: 6, // Sat
    headerColor: 'bg-cyan-600'
  },
  {
    monthIndex: 8,
    monthNumber: 9,
    nameEn: 'September',
    nameTh: 'กันยายน',
    shortEn: 'Sep',
    shortTh: 'ก.ย.',
    daysCount: 30,
    startDayOfWeek: 2, // Tue
    headerColor: 'bg-sky-700'
  },
  {
    monthIndex: 9,
    monthNumber: 10,
    nameEn: 'October',
    nameTh: 'ตุลาคม',
    shortEn: 'Oct',
    shortTh: 'ต.ค.',
    daysCount: 31,
    startDayOfWeek: 4, // Thu
    headerColor: 'bg-blue-700'
  },
  {
    monthIndex: 10,
    monthNumber: 11,
    nameEn: 'November',
    nameTh: 'พฤศจิกายน',
    shortEn: 'Nov',
    shortTh: 'พ.ย.',
    daysCount: 30,
    startDayOfWeek: 0, // Sun
    headerColor: 'bg-indigo-700'
  },
  {
    monthIndex: 11,
    monthNumber: 12,
    nameEn: 'December',
    nameTh: 'ธันวาคม',
    shortEn: 'Dec',
    shortTh: 'ธ.ค.',
    daysCount: 31,
    startDayOfWeek: 2, // Tue
    headerColor: 'bg-slate-700'
  }
];

export function getHolidayForDate(monthNumber: number, day: number): OfficialHoliday | undefined {
  return OFFICIAL_HOLIDAYS_2026.find(h => h.month === monthNumber && h.date === day);
}

export interface ThaiPublicHoliday {
  year: number;
  month: number; // 1-12
  date: number; // 1-31
  occasionTh: string;
  occasionEn: string;
}

// Major official Thai public holidays (หลักๆ ตามปฏิทินประเทศไทย)
const FIXED_MAJOR_THAI_HOLIDAYS: Array<Omit<ThaiPublicHoliday, 'year'>> = [
  { month: 1, date: 1, occasionTh: 'วันขึ้นปีใหม่', occasionEn: "New Year's Day" },
  { month: 4, date: 6, occasionTh: 'วันจักรี', occasionEn: 'Chakri Memorial Day' },
  { month: 4, date: 13, occasionTh: 'วันสงกรานต์', occasionEn: 'Songkran Festival Day' },
  { month: 4, date: 14, occasionTh: 'วันสงกรานต์', occasionEn: 'Songkran Festival Day' },
  { month: 4, date: 15, occasionTh: 'วันสงกรานต์', occasionEn: 'Songkran Festival Day' },
  { month: 5, date: 1, occasionTh: 'วันแรงงานแห่งชาติ', occasionEn: 'National Labour Day' },
  { month: 5, date: 4, occasionTh: 'วันฉัตรมงคล', occasionEn: 'Coronation Day' },
  { month: 6, date: 3, occasionTh: 'วันเฉลิมพระชนมพรรษา สมเด็จพระนางเจ้าฯ พระบรมราชินี', occasionEn: "H.M. Queen Suthida's Birthday" },
  { month: 7, date: 28, occasionTh: 'วันเฉลิมพระชนมพรรษา พระบาทสมเด็จพระเจ้าอยู่หัว ร.10', occasionEn: "H.M. King Maha Vajiralongkorn's Birthday" },
  { month: 8, date: 12, occasionTh: 'วันแม่แห่งชาติ', occasionEn: "National Mother's Day" },
  { month: 10, date: 13, occasionTh: 'วันนวมินทรมหาราช (วันคล้ายวันสวรรคต ร.9)', occasionEn: 'King Bhumibol Adulyadej Memorial Day' },
  { month: 10, date: 23, occasionTh: 'วันปิยมหาราช', occasionEn: 'Chulalongkorn Memorial Day' },
  { month: 12, date: 5, occasionTh: 'วันชาติ และวันพ่อแห่งชาติ', occasionEn: "National Day & Father's Day" },
  { month: 12, date: 10, occasionTh: 'วันรัฐธรรมนูญ', occasionEn: 'Constitution Day' },
  { month: 12, date: 31, occasionTh: 'วันสิ้นปี', occasionEn: "New Year's Eve" }
];

export const MIN_CALENDAR_YEAR = 2024;
export const MAX_CALENDAR_YEAR = 2035;
export const CALENDAR_SELECTABLE_YEARS: number[] = Array.from(
  { length: MAX_CALENDAR_YEAR - MIN_CALENDAR_YEAR + 1 },
  (_, idx) => MIN_CALENDAR_YEAR + idx
);

const EXPLICIT_OBSERVED_YEARS = new Set([2025, 2026, 2027]);

const LUNAR_AND_OBSERVED_THAI_HOLIDAYS: Record<number, Array<Omit<ThaiPublicHoliday, 'year'>>> = {
  2024: [
    { month: 2, date: 24, occasionTh: 'วันมาฆบูชา', occasionEn: 'Makha Bucha Day' },
    { month: 5, date: 22, occasionTh: 'วันวิสาขบูชา', occasionEn: 'Visakha Bucha Day' },
    { month: 7, date: 20, occasionTh: 'วันอาสาฬหบูชา', occasionEn: 'Asalha Bucha Day' }
  ],
  2025: [
    { month: 2, date: 12, occasionTh: 'วันมาฆบูชา', occasionEn: 'Makha Bucha Day' },
    { month: 4, date: 7, occasionTh: 'ชดเชยวันจักรี', occasionEn: 'Chakri Memorial Day (Observed)' },
    { month: 5, date: 5, occasionTh: 'ชดเชยวันฉัตรมงคล', occasionEn: 'Coronation Day (Observed)' },
    { month: 5, date: 11, occasionTh: 'วันวิสาขบูชา', occasionEn: 'Visakha Bucha Day' },
    { month: 5, date: 12, occasionTh: 'ชดเชยวันวิสาขบูชา', occasionEn: 'Visakha Bucha Day (Observed)' },
    { month: 7, date: 10, occasionTh: 'วันอาสาฬหบูชา', occasionEn: 'Asalha Bucha Day' }
  ],
  2026: [
    { month: 3, date: 3, occasionTh: 'วันมาฆบูชา', occasionEn: 'Makha Bucha Day' },
    { month: 5, date: 31, occasionTh: 'วันวิสาขบูชา', occasionEn: 'Visakha Bucha Day' },
    { month: 6, date: 1, occasionTh: 'ชดเชยวันวิสาขบูชา', occasionEn: 'Visakha Bucha Day (Observed)' },
    { month: 7, date: 29, occasionTh: 'วันอาสาฬหบูชา', occasionEn: 'Asalha Bucha Day' },
    { month: 12, date: 7, occasionTh: 'ชดเชยวันชาติ และวันพ่อแห่งชาติ', occasionEn: "National Day & Father's Day (Observed)" }
  ],
  2027: [
    { month: 2, date: 21, occasionTh: 'วันมาฆบูชา', occasionEn: 'Makha Bucha Day' },
    { month: 2, date: 22, occasionTh: 'ชดเชยวันมาฆบูชา', occasionEn: 'Makha Bucha Day (Observed)' },
    { month: 5, date: 3, occasionTh: 'ชดเชยวันแรงงานแห่งชาติ', occasionEn: 'National Labour Day (Observed)' },
    { month: 5, date: 20, occasionTh: 'วันวิสาขบูชา', occasionEn: 'Visakha Bucha Day' },
    { month: 7, date: 18, occasionTh: 'วันอาสาฬหบูชา', occasionEn: 'Asalha Bucha Day' },
    { month: 7, date: 19, occasionTh: 'ชดเชยวันอาสาฬหบูชา', occasionEn: 'Asalha Bucha Day (Observed)' },
    { month: 10, date: 25, occasionTh: 'ชดเชยวันปิยมหาราช', occasionEn: 'Chulalongkorn Memorial Day (Observed)' },
    { month: 12, date: 6, occasionTh: 'ชดเชยวันชาติ และวันพ่อแห่งชาติ', occasionEn: "National Day & Father's Day (Observed)" }
  ],
  2028: [
    { month: 2, date: 10, occasionTh: 'วันมาฆบูชา', occasionEn: 'Makha Bucha Day' },
    { month: 5, date: 8, occasionTh: 'วันวิสาขบูชา', occasionEn: 'Visakha Bucha Day' },
    { month: 7, date: 7, occasionTh: 'วันอาสาฬหบูชา', occasionEn: 'Asalha Bucha Day' }
  ],
  2029: [
    { month: 2, date: 28, occasionTh: 'วันมาฆบูชา', occasionEn: 'Makha Bucha Day' },
    { month: 5, date: 28, occasionTh: 'วันวิสาขบูชา', occasionEn: 'Visakha Bucha Day' },
    { month: 7, date: 25, occasionTh: 'วันอาสาฬหบูชา', occasionEn: 'Asalha Bucha Day' }
  ],
  2030: [
    { month: 2, date: 17, occasionTh: 'วันมาฆบูชา', occasionEn: 'Makha Bucha Day' },
    { month: 5, date: 16, occasionTh: 'วันวิสาขบูชา', occasionEn: 'Visakha Bucha Day' },
    { month: 7, date: 14, occasionTh: 'วันอาสาฬหบูชา', occasionEn: 'Asalha Bucha Day' }
  ]
};

export function getThaiPublicHolidaysForYear(year: number): ThaiPublicHoliday[] {
  const combined: ThaiPublicHoliday[] = [
    ...FIXED_MAJOR_THAI_HOLIDAYS.map((item) => ({ year, ...item })),
    ...(LUNAR_AND_OBSERVED_THAI_HOLIDAYS[year] || []).map((item) => ({ year, ...item }))
  ];
  const uniqueMap = new Map<string, ThaiPublicHoliday>();
  for (const item of combined) {
    const key = `${item.year}-${item.month}-${item.date}`;
    if (!uniqueMap.has(key)) {
      uniqueMap.set(key, item);
    }
  }

  // Auto-compute Thai substitute holidays (วันหยุดชดเชย) for fixed/lunar holidays falling on Sat/Sun
  // in years without an explicit full observed table (e.g. 2024, 2028-2035)
  if (!EXPLICIT_OBSERVED_YEARS.has(year)) {
    const baseEntries = Array.from(uniqueMap.values()).sort(
      (a, b) => a.month - b.month || a.date - b.date
    );
    for (const item of baseEntries) {
      const dow = new Date(year, item.month - 1, item.date).getDay();
      if (dow === 0 || dow === 6) {
        const candidate = new Date(year, item.month - 1, item.date + 1);
        while (candidate.getFullYear() === year) {
          const cDow = candidate.getDay();
          const cMonth = candidate.getMonth() + 1;
          const cDate = candidate.getDate();
          const cKey = `${year}-${cMonth}-${cDate}`;
          if (cDow !== 0 && cDow !== 6 && !uniqueMap.has(cKey)) {
            uniqueMap.set(cKey, {
              year,
              month: cMonth,
              date: cDate,
              occasionTh: item.occasionTh.startsWith('ชดเชย')
                ? item.occasionTh
                : `ชดเชย${item.occasionTh}`,
              occasionEn: `${item.occasionEn} (Observed)`
            });
            break;
          }
          candidate.setDate(candidate.getDate() + 1);
        }
      }
    }
  }

  return Array.from(uniqueMap.values()).sort((a, b) => a.month - b.month || a.date - b.date);
}

export function getDayOfWeekMeta(year: number, month: number, date: number) {
  const d = new Date(year, month - 1, date);
  const daysEn = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const daysTh = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
  const monthMeta = MONTHS_2026[month - 1] || MONTHS_2026[0];
  return {
    dayOfWeek: daysEn[d.getDay()] || 'Monday',
    dayOfWeekTh: daysTh[d.getDay()] || 'จันทร์',
    monthNameEn: monthMeta.shortEn,
    monthNameTh: monthMeta.shortTh
  };
}

export function getDefaultCompanyHolidays() {
  return OFFICIAL_HOLIDAYS_2026.map((h) => ({
    id: `hol-2026-${h.no}`,
    year: 2026,
    month: h.month,
    date: h.date,
    occasionTh: h.occasionTh,
    occasionEn: h.occasionEn,
    isCustom: false,
    isPinnedCustom: false
  }));
}

