/**
 * Universal clipboard utility supporting both modern HTTPS Clipboard API
 * and fallback document.execCommand('copy') for non-secure HTTP contexts on LAN IPs.
 */
export const copyToClipboard = async (textToCopy: string): Promise<boolean> => {
  if (!textToCopy && textToCopy !== '') return false;

  // 1. Try modern Clipboard API if supported and in secure context (HTTPS / localhost)
  if (typeof navigator !== 'undefined' && navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(textToCopy);
      return true;
    } catch (err) {
      console.warn('[Clipboard] navigator.clipboard.writeText failed, falling back to execCommand:', err);
    }
  }

  // 2. Fallback for non-HTTPS (e.g. HTTP LAN connection http://192.168.x.x) or when permission denied
  try {
    const textArea = document.createElement('textarea');
    textArea.value = textToCopy;
    
    // Prevent scrolling and position off-screen
    textArea.style.position = 'fixed';
    textArea.style.left = '-999999px';
    textArea.style.top = '-999999px';
    textArea.style.opacity = '0';
    textArea.setAttribute('readonly', '');
    
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    
    const successful = document.execCommand('copy');
    textArea.remove();
    return successful;
  } catch (err) {
    console.error('[Clipboard] Failed to copy text to clipboard:', err);
    return false;
  }
};

export interface CompanyCopyFields {
  name?: string;
  isHeadquarters?: boolean;
  taxId?: string;
  phone?: string;
  email?: string;
  address?: string;
}

/**
 * Formats company / vendor details (Name, Tax ID, Phone, Email, Address)
 * into a clean multi-line string for the Copy All button, omitting empty fields.
 */
export const formatCompanyCopyText = (
  fields: CompanyCopyFields,
  language: 'TH' | 'EN' = 'TH'
): string => {
  const clean = (val?: string) => {
    const trimmed = (val || '').trim();
    return trimmed && trimmed !== '-' ? trimmed : '';
  };

  const lines: string[] = [];
  const name = clean(fields.name);
  const taxId = clean(fields.taxId);
  const phone = clean(fields.phone);
  const email = clean(fields.email);
  const address = clean(fields.address);

  if (name) {
    let displayName = name;
    if (fields.isHeadquarters) {
      if (language === 'TH' && !displayName.includes('สำนักงานใหญ่')) {
        displayName = `${displayName} (สำนักงานใหญ่)`;
      } else if (language === 'EN' && !/headquarters|head\s*office/i.test(displayName)) {
        displayName = `${displayName} (Headquarters)`;
      }
    }
    lines.push(`${language === 'TH' ? 'ชื่อบริษัท' : 'Company'}: ${displayName}`);
  }
  if (taxId) {
    lines.push(`${language === 'TH' ? 'เลขประจำตัวผู้เสียภาษี' : 'Tax ID'}: ${taxId}`);
  }
  if (phone) {
    lines.push(`${language === 'TH' ? 'เบอร์โทร' : 'Phone'}: ${phone}`);
  }
  if (email) {
    lines.push(`${language === 'TH' ? 'อีเมล' : 'Email'}: ${email}`);
  }
  if (address) {
    lines.push(`${language === 'TH' ? 'ที่อยู่' : 'Address'}: ${address}`);
  }

  return lines.join('\n');
};

/**
 * Safely normalizes an external URL (e.g. Google Maps link or website URL).
 */
export const normalizeExternalUrl = (raw?: string): string => {
  if (!raw) return '';
  let val = raw.trim();
  if (!val) return '';
  if (/^(javascript|data|vbscript):/i.test(val)) return '';
  while (/^(https?:\/\/)+(https?:\/\/)/i.test(val)) {
    val = val.replace(/^(https?:\/\/)+(https?:\/\/)/i, '$2');
  }
  if (!/^https?:\/\//i.test(val)) {
    val = `https://${val}`;
  }
  return val;
};
