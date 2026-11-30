import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  FileText,
  Plus,
  X,
  Copy,
  Check,
  Edit,
  Trash2,
  ExternalLink,
  Upload,
  Download,
  Eye,
  EyeOff,
  Clock,
  CheckCircle2,
  XCircle,
  Sparkles,
  AlertCircle,
  ShieldCheck,
  Link2,
  Paperclip,
  Search,
  Loader2
} from 'lucide-react';
import { VendorContact, VendorQuotation, QuotationStatus } from '../types';
import { copyToClipboard } from '../utils/clipboard';
import { centralSyncService } from '../services/centralSyncService';

interface VendorQuotationsModalProps {
  vendor: VendorContact;
  language: 'TH' | 'EN';
  isAdmin: boolean;
  onClose: () => void;
  onOpenAdminPinModal?: () => void;
  onSaveQuotation: (vendorId: string, quotation: VendorQuotation) => Promise<void> | void;
  onDeleteQuotation: (vendorId: string, quotationId: string) => Promise<void> | void;
}

export const VendorQuotationsModal: React.FC<VendorQuotationsModalProps> = ({
  vendor,
  language,
  isAdmin,
  onClose,
  onOpenAdminPinModal,
  onSaveQuotation,
  onDeleteQuotation
}) => {
  const quotations = useMemo(() => {
    const list = Array.isArray(vendor.quotations) ? [...vendor.quotations] : [];
    return list.sort((a, b) => (b.issueDate || '').localeCompare(a.issueDate || ''));
  }, [vendor.quotations]);

  const [blobUrlMap, setBlobUrlMap] = useState<Record<string, string>>({});

  useEffect(() => {
    const createdUrls: string[] = [];
    const nextMap: Record<string, string> = {};

    for (const q of quotations) {
      if (q.fileUrl && q.fileUrl.startsWith('data:')) {
        try {
          const commaIndex = q.fileUrl.indexOf(',');
          if (commaIndex > 0) {
            const header = q.fileUrl.slice(0, commaIndex);
            const base64Data = q.fileUrl.slice(commaIndex + 1);
            const mimeMatch = header.match(/data:([^;]+)/);
            const mime = mimeMatch ? mimeMatch[1] : q.fileMimeType || 'application/octet-stream';
            const binary = atob(base64Data);
            const bytes = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i++) {
              bytes[i] = binary.charCodeAt(i);
            }
            const blob = new Blob([bytes], { type: mime });
            const objUrl = URL.createObjectURL(blob);
            nextMap[q.id] = objUrl;
            createdUrls.push(objUrl);
          }
        } catch {
          // Keep original URL if decoding fails
        }
      }
    }

    setBlobUrlMap(nextMap);
    return () => {
      createdUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [quotations]);

  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [previewQuotationId, setPreviewQuotationId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // One-Click Direct Upload State
  const [isQuickUploading, setIsQuickUploading] = useState(false);
  const [quickUploadError, setQuickUploadError] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const quickFileInputRef = useRef<HTMLInputElement>(null);

  // Add / Edit Optional Details Form State
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingQuotation, setEditingQuotation] = useState<VendorQuotation | null>(null);
  const [formQuotationNo, setFormQuotationNo] = useState('');
  const [formTitle, setFormTitle] = useState('');
  const [formAmount, setFormAmount] = useState('');
  const [formIssueDate, setFormIssueDate] = useState('');
  const [formValidUntil, setFormValidUntil] = useState('');
  const [formStatus, setFormStatus] = useState<QuotationStatus>('pending');
  const [formExternalUrl, setFormExternalUrl] = useState('');
  const [formNotes, setFormNotes] = useState('');

  // Existing / New file state in form
  const [existingFileUrl, setExistingFileUrl] = useState<string | undefined>(undefined);
  const [existingFileName, setExistingFileName] = useState<string | undefined>(undefined);
  const [existingFileMimeType, setExistingFileMimeType] = useState<string | undefined>(undefined);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const filteredQuotations = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return quotations;
    return quotations.filter(
      (item) =>
        (item.quotationNo || '').toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        (item.notes && item.notes.toLowerCase().includes(q)) ||
        (item.fileName && item.fileName.toLowerCase().includes(q))
    );
  }, [quotations, searchQuery]);

  const handleCopyNo = async (text: string, key: string) => {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedId(key);
      setTimeout(() => setCopiedId(null), 1800);
    }
  };

  const normalizeFileName = (name?: string) => (name || '').trim().toLowerCase();

  const isSupportedQuotationFile = (file: File) => {
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    const mime = (file.type || '').toLowerCase();
    return (
      ['pdf', 'png', 'jpg', 'jpeg', 'webp'].includes(ext) ||
      ['application/pdf', 'image/png', 'image/jpeg', 'image/jpg', 'image/webp'].includes(mime)
    );
  };

  // Direct zero-form file upload (supports single or multiple files)
  const handleDirectUploadFiles = async (files: FileList | File[]) => {
    const fileArray = Array.from(files || []);
    if (fileArray.length === 0) return;

    setQuickUploadError('');

    // 1. Validate duplicate filenames against existing vendor quotations & within batch
    const existingNames = new Set(
      quotations.map((q) => normalizeFileName(q.fileName)).filter(Boolean)
    );
    const seenInBatch = new Set<string>();
    const duplicateNames: string[] = [];

    for (const file of fileArray) {
      const norm = normalizeFileName(file.name);
      if (!norm) continue;
      if (existingNames.has(norm) || seenInBatch.has(norm)) {
        duplicateNames.push(file.name);
      } else {
        seenInBatch.add(norm);
      }
    }

    if (duplicateNames.length > 0) {
      setQuickUploadError(
        language === 'TH'
          ? `ไม่สามารถอัปโหลดไฟล์ชื่อซ้ำกันได้: "${duplicateNames.join('", "')}" มีอยู่ในรายการแล้ว`
          : `Duplicate filename not allowed: "${duplicateNames.join('", "')}" already exists.`
      );
      if (quickFileInputRef.current) {
        quickFileInputRef.current.value = '';
      }
      return;
    }

    // 2. Validate file type & size before starting upload
    for (const file of fileArray) {
      if (!isSupportedQuotationFile(file)) {
        setQuickUploadError(
          language === 'TH'
            ? `ไฟล์ "${file.name}" ไม่รองรับ (รองรับเฉพาะ PDF, PNG, JPG, WEBP)`
            : `File "${file.name}" is not supported (PDF, PNG, JPG, WEBP only).`
        );
        if (quickFileInputRef.current) {
          quickFileInputRef.current.value = '';
        }
        return;
      }
      if (file.size > 15 * 1024 * 1024) {
        setQuickUploadError(
          language === 'TH'
            ? `ไฟล์ "${file.name}" มีขนาดเกิน 15 MB`
            : `File "${file.name}" exceeds 15 MB limit`
        );
        if (quickFileInputRef.current) {
          quickFileInputRef.current.value = '';
        }
        return;
      }
    }

    setIsQuickUploading(true);

    try {
      for (const file of fileArray) {
        const uploaded = await centralSyncService.uploadQuotationFile(file, {
          vendorId: vendor.id
        });
        const cleanTitle = file.name.replace(/\.[^/.]+$/, '') || file.name;
        const today = new Date().toISOString().split('T')[0];

        const payload: VendorQuotation = {
          id: `quo-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          quotationNo: '',
          title: cleanTitle,
          issueDate: today,
          status: 'pending',
          fileUrl: uploaded.fileUrl,
          fileName: uploaded.fileName,
          fileMimeType: uploaded.fileMimeType,
          updatedAt: today
        };

        await onSaveQuotation(vendor.id, payload);
      }
    } catch (err: any) {
      setQuickUploadError(
        err?.message ||
          (language === 'TH'
            ? 'อัปโหลดไฟล์ไม่สำเร็จ กรุณาตรวจสอบประเภทไฟล์ (PDF, PNG, JPG, WEBP)'
            : 'Failed to upload file. Only PDF, PNG, JPG, WEBP up to 15MB are supported.')
      );
    } finally {
      setIsQuickUploading(false);
      if (quickFileInputRef.current) {
        quickFileInputRef.current.value = '';
      }
    }
  };

  const openCreateForm = () => {
    setEditingQuotation(null);
    setFormQuotationNo('');
    setFormTitle('');
    setFormAmount('');
    setFormIssueDate(new Date().toISOString().split('T')[0]);
    setFormValidUntil('');
    setFormStatus('pending');
    setFormExternalUrl('');
    setFormNotes('');
    setExistingFileUrl(undefined);
    setExistingFileName(undefined);
    setExistingFileMimeType(undefined);
    setSelectedFile(null);
    setFormError('');
    setIsFormOpen(true);
  };

  const openEditForm = (q: VendorQuotation) => {
    setEditingQuotation(q);
    setFormQuotationNo(q.quotationNo || '');
    setFormTitle(q.title || '');
    setFormAmount(q.amount !== undefined && q.amount !== null ? String(q.amount) : '');
    setFormIssueDate(q.issueDate || new Date().toISOString().split('T')[0]);
    setFormValidUntil(q.validUntil || '');
    setFormStatus(q.status || 'pending');
    setFormExternalUrl(q.externalUrl || '');
    setFormNotes(q.notes || '');
    setExistingFileUrl(q.fileUrl);
    setExistingFileName(q.fileName);
    setExistingFileMimeType(q.fileMimeType);
    setSelectedFile(null);
    setFormError('');
    setIsFormOpen(true);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!isSupportedQuotationFile(file)) {
      setFormError(
        language === 'TH'
          ? 'รองรับเฉพาะไฟล์ PDF, PNG, JPG, WEBP เท่านั้น'
          : 'Only PDF, PNG, JPG, WEBP files are supported'
      );
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setFormError(
        language === 'TH'
          ? 'ขนาดไฟล์ต้องไม่เกิน 15 MB (รองรับ PDF, PNG, JPG, WEBP)'
          : 'File size must not exceed 15 MB (PDF, PNG, JPG, WEBP supported)'
      );
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    const norm = normalizeFileName(file.name);
    const isDuplicate = quotations.some(
      (q) => q.id !== editingQuotation?.id && normalizeFileName(q.fileName) === norm
    );
    if (isDuplicate) {
      setFormError(
        language === 'TH'
          ? `ไม่สามารถอัปโหลดไฟล์ชื่อซ้ำกันได้: "${file.name}" มีอยู่ในรายการแล้ว`
          : `Duplicate filename not allowed: "${file.name}" already exists.`
      );
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    setFormError('');
    setSelectedFile(file);
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();

    let normalizedExternalUrl = formExternalUrl.trim();
    if (normalizedExternalUrl && !/^https?:\/\//i.test(normalizedExternalUrl)) {
      normalizedExternalUrl = `https://${normalizedExternalUrl}`;
    }

    const hasFile = Boolean(selectedFile || existingFileUrl);
    const hasLink = Boolean(normalizedExternalUrl);
    const hasText = Boolean(formQuotationNo.trim() || formTitle.trim());

    if (!hasFile && !hasLink && !hasText) {
      setFormError(
        language === 'TH'
          ? 'กรุณาแนบไฟล์ วางลิงก์ หรือกรอกข้อมูลอย่างน้อย 1 อย่าง'
          : 'Please attach a file, paste a link, or enter a title'
      );
      return;
    }

    let parsedAmount: number | undefined = undefined;
    if (formAmount.trim() !== '') {
      const cleaned = Number(formAmount.replace(/,/g, '').trim());
      if (isNaN(cleaned) || cleaned < 0) {
        setFormError(
          language === 'TH'
            ? 'กรุณาระบุยอดเงินเป็นตัวเลขที่ถูกต้อง'
            : 'Please enter a valid numeric amount'
        );
        return;
      }
      parsedAmount = cleaned;
    }

    setIsSubmitting(true);
    setFormError('');

    try {
      let finalFileUrl = existingFileUrl;
      let finalFileName = existingFileName;
      let finalFileMimeType = existingFileMimeType;

      if (selectedFile) {
        const uploaded = await centralSyncService.uploadQuotationFile(selectedFile, {
          vendorId: vendor.id,
          excludeQuotationId: editingQuotation?.id
        });
        finalFileUrl = uploaded.fileUrl;
        finalFileName = uploaded.fileName;
        finalFileMimeType = uploaded.fileMimeType;
      }

      const fallbackTitle =
        formTitle.trim() ||
        (finalFileName ? finalFileName.replace(/\.[^/.]+$/, '') : '') ||
        formQuotationNo.trim() ||
        normalizedExternalUrl ||
        (language === 'TH' ? 'ใบเสนอราคา' : 'Quotation');

      const payload: VendorQuotation = {
        id: editingQuotation
          ? editingQuotation.id
          : `quo-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        quotationNo: formQuotationNo.trim(),
        title: fallbackTitle,
        amount: parsedAmount,
        issueDate: formIssueDate || new Date().toISOString().split('T')[0],
        validUntil: formValidUntil || undefined,
        status: formStatus,
        fileUrl: finalFileUrl,
        fileName: finalFileName,
        fileMimeType: finalFileMimeType,
        externalUrl: normalizedExternalUrl || undefined,
        notes: formNotes.trim() || undefined,
        updatedAt: new Date().toISOString().split('T')[0]
      };

      await onSaveQuotation(vendor.id, payload);
      setIsFormOpen(false);
    } catch (err: any) {
      setFormError(
        err?.message ||
          (language === 'TH'
            ? 'ไม่สามารถบันทึกใบเสนอราคาได้ กรุณาลองใหม่อีกครั้ง'
            : 'Failed to save quotation. Please try again.')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const getStatusDisplay = (status: QuotationStatus) => {
    switch (status) {
      case 'approved':
        return {
          icon: CheckCircle2,
          labelTh: 'อนุมัติแล้ว',
          labelEn: 'Approved',
          className:
            'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800/70'
        };
      case 'completed':
        return {
          icon: Sparkles,
          labelTh: 'ดำเนินการเสร็จสิ้น',
          labelEn: 'Completed',
          className:
            'text-[#1E60D5] dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-800/70'
        };
      case 'rejected':
        return {
          icon: XCircle,
          labelTh: 'ไม่อนุมัติ / ยกเลิก',
          labelEn: 'Rejected',
          className:
            'text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800/70'
        };
      case 'pending':
      default:
        return {
          icon: Clock,
          labelTh: 'รออนุมัติ',
          labelEn: 'Pending',
          className:
            'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800/70'
        };
    }
  };

  const formatAmount = (amount?: number) => {
    if (amount === undefined || amount === null || isNaN(amount)) return null;
    return amount.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  };

  const isPdfFile = (q: VendorQuotation) =>
    q.fileMimeType?.includes('pdf') ||
    (q.fileName || '').toLowerCase().endsWith('.pdf') ||
    (q.fileUrl || '').toLowerCase().endsWith('.pdf') ||
    (q.fileUrl || '').toLowerCase().startsWith('data:application/pdf');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-3xl rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Hidden Instant File Input */}
        <input
          ref={quickFileInputRef}
          type="file"
          multiple
          accept=".pdf,image/png,image/jpeg,image/webp"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              handleDirectUploadFiles(e.target.files);
            }
          }}
          className="hidden"
        />

        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0 flex-wrap">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-100 dark:border-blue-900/50 text-[#1E60D5] dark:text-blue-400 flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-extrabold text-base text-slate-900 dark:text-white truncate">
                {language === 'TH' ? 'ใบเสนอราคา (Quotations)' : 'Vendor Quotations'}
              </h3>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate flex items-center gap-1.5">
                <span className="font-semibold text-slate-700 dark:text-slate-300 truncate">
                  {vendor.name}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums shrink-0">
                  {quotations.length} {language === 'TH' ? 'ฉบับ' : 'items'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {!isFormOpen && (
              isAdmin ? (
                <>
                  <button
                    type="button"
                    disabled={isQuickUploading}
                    onClick={() => quickFileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1E60D5] hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-bold transition-all shadow-xs whitespace-nowrap cursor-pointer"
                  >
                    {isQuickUploading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {isQuickUploading
                        ? language === 'TH'
                          ? 'กำลังอัปโหลด...'
                          : 'Uploading...'
                        : language === 'TH'
                        ? 'อัปโหลดไฟล์ทันที'
                        : 'Upload File Now'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={openCreateForm}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                    title={language === 'TH' ? 'วางลิงก์ Google Drive หรือกรอกรายละเอียดเพิ่มเติม' : 'Paste Drive Link / Add Details'}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{language === 'TH' ? 'เพิ่มลิงก์ / ข้อมูล' : 'Add Link / Info'}</span>
                  </button>
                </>
              ) : (
                onOpenAdminPinModal && (
                  <button
                    type="button"
                    onClick={onOpenAdminPinModal}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-[#1E60D5] dark:text-blue-400" />
                    <span>{language === 'TH' ? 'จัดการ (Admin)' : 'Manage (Admin)'}</span>
                  </button>
                )
              )
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-4">
          {isFormOpen ? (
            /* Optional Add / Edit Quotation Form (No required fields!) */
            <form onSubmit={handleSubmitForm} className="space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  {editingQuotation
                    ? language === 'TH'
                      ? 'แก้ไขข้อมูลใบเสนอราคา'
                      : 'Edit Quotation'
                    : language === 'TH'
                    ? 'เพิ่มใบเสนอราคา (แนบไฟล์ / วางลิงก์ได้ทันที)'
                    : 'Add Quotation (Attach File or Link)'}
                </h4>
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                >
                  {language === 'TH' ? '← กลับไปหน้ารายการ' : '← Back to list'}
                </button>
              </div>

              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-300 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {/* Upload File Option */}
                <div className="space-y-1.5 sm:col-span-2 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                      <Paperclip className="w-3.5 h-3.5 text-[#1E60D5] dark:text-blue-400" />
                      <span>
                        {language === 'TH'
                          ? 'แนบไฟล์ใบเสนอราคา (PDF หรือรูปภาพ)'
                          : 'Attach Quotation File (PDF or Image)'}
                      </span>
                    </label>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,image/png,image/jpeg,image/webp"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-[#1E60D5] text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5 text-[#1E60D5] dark:text-blue-400" />
                      <span>
                        {selectedFile || existingFileUrl
                          ? language === 'TH'
                            ? 'เปลี่ยนไฟล์'
                            : 'Replace File'
                          : language === 'TH'
                          ? 'เลือกไฟล์...'
                          : 'Choose File...'}
                      </span>
                    </button>
                  </div>

                  {(selectedFile || existingFileUrl) && (
                    <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                          {selectedFile ? selectedFile.name : existingFileName || 'Attached File'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedFile(null);
                          setExistingFileUrl(undefined);
                          setExistingFileName(undefined);
                          setExistingFileMimeType(undefined);
                          if (fileInputRef.current) fileInputRef.current.value = '';
                        }}
                        className="text-rose-600 dark:text-rose-400 hover:underline text-[11px] font-semibold shrink-0 cursor-pointer"
                      >
                        {language === 'TH' ? 'เอาไฟล์ออก' : 'Remove'}
                      </button>
                    </div>
                  )}
                  <p className="text-[11px] text-slate-400 dark:text-slate-500">
                    {language === 'TH'
                      ? 'รองรับไฟล์ .pdf, .png, .jpg, .webp ขนาดไม่เกิน 15 MB'
                      : 'Supports .pdf, .png, .jpg, .webp up to 15 MB'}
                  </p>
                </div>

                {/* External URL Option (Google Drive / URL) */}
                <div className="space-y-1 sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Link2 className="w-3.5 h-3.5 text-[#1E60D5] dark:text-blue-400" />
                    <span>
                      {language === 'TH'
                        ? 'ลิงก์เอกสารภายนอก (Google Drive / URL)'
                        : 'External Document Link (Google Drive / URL)'}
                    </span>
                  </label>
                  <input
                    type="text"
                    value={formExternalUrl}
                    onChange={(e) => setFormExternalUrl(e.target.value)}
                    placeholder="https://drive.google.com/file/d/..."
                    className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2.5 text-slate-900 dark:text-white focus:outline-none focus:border-[#1E60D5]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {language === 'TH' ? 'เลขที่ใบเสนอราคา (ไม่บังคับ)' : 'Quotation No. (Optional)'}
                  </label>
                  <input
                    type="text"
                    value={formQuotationNo}
                    onChange={(e) => setFormQuotationNo(e.target.value)}
                    placeholder="เช่น QU-6911024"
                    className="w-full text-xs font-mono rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2.5 text-slate-900 dark:text-white focus:outline-none focus:border-[#1E60D5]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {language === 'TH' ? 'สถานะใบเสนอราคา' : 'Status'}
                  </label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as QuotationStatus)}
                    className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2.5 text-slate-900 dark:text-white focus:outline-none focus:border-[#1E60D5]"
                  >
                    <option value="pending">{language === 'TH' ? 'รออนุมัติ' : 'Pending Approval'}</option>
                    <option value="approved">{language === 'TH' ? 'อนุมัติแล้ว' : 'Approved'}</option>
                    <option value="completed">{language === 'TH' ? 'ดำเนินการเสร็จสิ้น' : 'Completed'}</option>
                    <option value="rejected">{language === 'TH' ? 'ไม่อนุมัติ / ยกเลิก' : 'Rejected / Cancelled'}</option>
                  </select>
                </div>

                <div className="space-y-1 sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {language === 'TH' ? 'ชื่องาน / รายละเอียดรายการ (ไม่บังคับ — ถ้าเว้นว่างจะใช้ชื่อไฟล์)' : 'Title / Scope (Optional — defaults to filename)'}
                  </label>
                  <input
                    type="text"
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="เช่น ล้างแอร์ 6 เครื่อง (คุณฉี, บัญชี, ครัว, ปริ้นติ้ง)"
                    className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2.5 text-slate-900 dark:text-white focus:outline-none focus:border-[#1E60D5]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {language === 'TH' ? 'ยอดเงินรวม (บาท)' : 'Total Amount (THB)'}
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={formAmount}
                    onChange={(e) => setFormAmount(e.target.value)}
                    placeholder="เช่น 5000.00"
                    className="w-full text-xs font-mono tabular-nums rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2.5 text-slate-900 dark:text-white focus:outline-none focus:border-[#1E60D5]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {language === 'TH' ? 'วันที่ออกเอกสาร' : 'Issue Date'}
                    </label>
                    <input
                      type="date"
                      value={formIssueDate}
                      onChange={(e) => setFormIssueDate(e.target.value)}
                      className="w-full text-xs font-mono rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2.5 text-slate-900 dark:text-white focus:outline-none focus:border-[#1E60D5]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {language === 'TH' ? 'ใช้ได้ถึงวันที่' : 'Valid Until'}
                    </label>
                    <input
                      type="date"
                      value={formValidUntil}
                      onChange={(e) => setFormValidUntil(e.target.value)}
                      className="w-full text-xs font-mono rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2.5 text-slate-900 dark:text-white focus:outline-none focus:border-[#1E60D5]"
                    />
                  </div>
                </div>

                {/* Notes */}
                <div className="space-y-1 sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {language === 'TH' ? 'หมายเหตุ / เงื่อนไขเพิ่มเติม' : 'Notes / Terms'}
                  </label>
                  <textarea
                    rows={2}
                    value={formNotes}
                    onChange={(e) => setFormNotes(e.target.value)}
                    placeholder="เช่น ราคานี้ไม่รวมเติมน้ำยาแอร์, เครดิต 30 วัน..."
                    className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2.5 text-slate-900 dark:text-white focus:outline-none focus:border-[#1E60D5]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setIsFormOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {language === 'TH' ? 'ยกเลิก' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-xl bg-[#1E60D5] hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-bold transition-all shadow-sm cursor-pointer"
                >
                  {isSubmitting
                    ? language === 'TH'
                      ? 'กำลังบันทึก...'
                      : 'Saving...'
                    : language === 'TH'
                    ? 'บันทึกใบเสนอราคา'
                    : 'Save Quotation'}
                </button>
              </div>
            </form>
          ) : (
            /* Quotations List View */
            <>
              {/* Admin Drag-and-Drop / One-Click Upload Bar */}
              {isAdmin && (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                      handleDirectUploadFiles(e.dataTransfer.files);
                    }
                  }}
                  onClick={() => !isQuickUploading && quickFileInputRef.current?.click()}
                  className={`p-3.5 rounded-2xl border-2 border-dashed transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                    isDragging
                      ? 'border-[#1E60D5] bg-blue-50/70 dark:bg-blue-950/40'
                      : 'border-slate-200 dark:border-slate-700 hover:border-[#1E60D5]/70 bg-slate-50/60 dark:bg-slate-800/30'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#1E60D5] dark:text-blue-400 flex items-center justify-center shrink-0">
                      {isQuickUploading ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Upload className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                        {isQuickUploading
                          ? language === 'TH'
                            ? 'กำลังอัปโหลดใบเสนอราคาขึ้นเซิร์ฟเวอร์...'
                            : 'Uploading quotation file to server...'
                          : language === 'TH'
                          ? 'คลิกเพื่อเลือกไฟล์ หรือลากไฟล์ PDF / รูปภาพ มาวางที่นี่ (ไม่ต้องกรอกข้อมูล)'
                          : 'Click or drag & drop PDF / Image files here for instant upload'}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {language === 'TH'
                          ? 'อัปโหลดได้ทันทีหลายไฟล์พร้อมกัน รองรับ .pdf, .png, .jpg, .webp (ไม่เกิน 15 MB)'
                          : 'Supports multiple files at once (.pdf, .png, .jpg, .webp up to 15 MB)'}
                      </div>
                    </div>
                  </div>
                  <span className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#1E60D5] dark:text-blue-400 shrink-0">
                    {language === 'TH' ? 'เลือกไฟล์' : 'Browse'}
                  </span>
                </div>
              )}

              {quickUploadError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-300 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{quickUploadError}</span>
                </div>
              )}

              {quotations.length >= 2 && (
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={
                      language === 'TH'
                        ? 'ค้นหาชื่อไฟล์, เลขที่ใบเสนอราคา, หมายเหตุ...'
                        : 'Search filename, quotation number, notes...'
                    }
                    className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl pl-8 pr-3 py-2 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-[#1E60D5]"
                  />
                </div>
              )}

              {filteredQuotations.length > 0 ? (
                <div className="space-y-3">
                  {filteredQuotations.map((q) => {
                    const statusMeta = getStatusDisplay(q.status);
                    const StatusIcon = statusMeta.icon;
                    const formattedAmount = formatAmount(q.amount);
                    const isPreviewOpen = previewQuotationId === q.id;
                    const isConfirmingDelete = confirmDeleteId === q.id;
                    const resolvedFileUrl = (q.fileUrl && blobUrlMap[q.id]) || q.fileUrl;

                    return (
                      <div
                        key={q.id}
                        className="p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/90 dark:border-slate-800 space-y-3"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              {q.quotationNo && q.quotationNo.trim() !== '' && (
                                <>
                                  <span className="font-mono font-extrabold text-sm text-[#1E60D5] dark:text-blue-400">
                                    {q.quotationNo}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleCopyNo(q.quotationNo!, q.id)}
                                    className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                    title={language === 'TH' ? 'คัดลอกเลขที่ใบเสนอราคา' : 'Copy Quotation No.'}
                                  >
                                    {copiedId === q.id ? (
                                      <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                                    ) : (
                                      <Copy className="w-3 h-3" />
                                    )}
                                  </button>
                                </>
                              )}
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] font-semibold ${statusMeta.className}`}
                              >
                                <StatusIcon className="w-3 h-3 shrink-0" />
                                <span>{language === 'TH' ? statusMeta.labelTh : statusMeta.labelEn}</span>
                              </span>
                            </div>

                            <h4 className="text-sm font-bold text-slate-900 dark:text-white leading-snug break-all sm:break-words">
                              {q.title}
                            </h4>

                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                              <span>
                                {language === 'TH' ? 'วันที่อัปโหลด/ออกเอกสาร:' : 'Date:'} {q.issueDate}
                              </span>
                              {q.validUntil && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>
                                    {language === 'TH' ? 'ใช้ได้ถึง:' : 'Valid until:'} {q.validUntil}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>

                          <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                            {formattedAmount !== null && (
                              <div className="text-right">
                                <div className="text-base font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
                                  {formattedAmount}{' '}
                                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                                    {language === 'TH' ? 'บาท' : 'THB'}
                                  </span>
                                </div>
                              </div>
                            )}

                            {isAdmin && (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => openEditForm(q)}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-[#1E60D5] dark:hover:text-blue-400 hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                  title={language === 'TH' ? 'แก้ไขรายละเอียด' : 'Edit details'}
                                >
                                  <Edit className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(isConfirmingDelete ? null : q.id)}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                  title={language === 'TH' ? 'ลบ' : 'Delete'}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>

                        {q.notes && (
                          <p className="text-xs text-slate-600 dark:text-slate-300 bg-white/80 dark:bg-slate-900/60 px-3 py-2 rounded-xl border border-slate-200/60 dark:border-slate-800 whitespace-pre-line">
                            {q.notes}
                          </p>
                        )}

                        {/* Inline Delete Confirmation */}
                        {isConfirmingDelete && isAdmin && (
                          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 flex items-center justify-between gap-3">
                            <span className="text-xs font-semibold text-rose-700 dark:text-rose-300 truncate">
                              {language === 'TH'
                                ? `ยืนยันลบ "${q.quotationNo || q.title}" ใช่หรือไม่?`
                                : `Delete "${q.quotationNo || q.title}"?`}
                            </span>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 cursor-pointer"
                              >
                                {language === 'TH' ? 'ยกเลิก' : 'Cancel'}
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await onDeleteQuotation(vendor.id, q.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-xs font-bold text-white cursor-pointer"
                              >
                                {language === 'TH' ? 'ยืนยันลบ' : 'Delete'}
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Attachment Actions */}
                        {(resolvedFileUrl || q.externalUrl) && (
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            {resolvedFileUrl && (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPreviewQuotationId(isPreviewOpen ? null : q.id)
                                  }
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-[#1E60D5] text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                                >
                                  {isPreviewOpen ? (
                                    <>
                                      <EyeOff className="w-3.5 h-3.5" />
                                      <span>{language === 'TH' ? 'ซ่อนตัวอย่าง' : 'Hide Preview'}</span>
                                    </>
                                  ) : (
                                    <>
                                      <Eye className="w-3.5 h-3.5 text-[#1E60D5] dark:text-blue-400" />
                                      <span>{language === 'TH' ? 'ดูไฟล์เอกสาร' : 'Preview File'}</span>
                                    </>
                                  )}
                                </button>

                                <a
                                  href={resolvedFileUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200/80 dark:border-blue-800/70 text-[#1E60D5] dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-950 text-xs font-semibold transition-colors"
                                >
                                  <FileText className="w-3.5 h-3.5" />
                                  <span className="truncate max-w-[160px]">
                                    {q.fileName || (language === 'TH' ? 'เปิดไฟล์ในแท็บใหม่' : 'Open File')}
                                  </span>
                                  <ExternalLink className="w-3 h-3 shrink-0" />
                                </a>

                                <a
                                  href={resolvedFileUrl}
                                  download={q.fileName || `${q.quotationNo || q.title}.pdf`}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300 transition-colors"
                                  title={language === 'TH' ? 'ดาวน์โหลดไฟล์' : 'Download File'}
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  <span>{language === 'TH' ? 'โหลด' : 'Save'}</span>
                                </a>
                              </>
                            )}

                            {q.externalUrl && (
                              <a
                                href={q.externalUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/80 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950 text-xs font-semibold transition-colors"
                              >
                                <Link2 className="w-3.5 h-3.5" />
                                <span>
                                  {language === 'TH' ? 'เปิดลิงก์ Google Drive / URL' : 'Open External Link'}
                                </span>
                                <ExternalLink className="w-3 h-3 shrink-0" />
                              </a>
                            )}
                          </div>
                        )}

                        {/* Inline File Preview */}
                        {isPreviewOpen && resolvedFileUrl && (
                          <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 mt-2">
                            {isPdfFile(q) ? (
                              <iframe
                                src={resolvedFileUrl}
                                title={q.fileName || q.title}
                                className="w-full h-[420px] border-0"
                              />
                            ) : (
                              <div className="p-3 flex justify-center bg-slate-100 dark:bg-slate-950">
                                <img
                                  src={resolvedFileUrl}
                                  alt={q.fileName || q.title}
                                  className="max-h-[420px] object-contain rounded-lg"
                                />
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="py-10 px-6 text-center rounded-2xl bg-slate-50/70 dark:bg-slate-800/30 border border-slate-200/70 dark:border-slate-700 space-y-2">
                  <div className="w-11 h-11 mx-auto rounded-2xl bg-blue-50 dark:bg-blue-950/60 border border-blue-100 dark:border-blue-900/50 flex items-center justify-center text-[#1E60D5] dark:text-blue-400">
                    <FileText className="w-5 h-5" />
                  </div>
                  <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                    {searchQuery
                      ? language === 'TH'
                        ? 'ไม่พบใบเสนอราคาที่ค้นหา'
                        : 'No matching quotations found'
                      : language === 'TH'
                      ? 'ยังไม่มีใบเสนอราคาสำหรับผู้ให้บริการรายนี้'
                      : 'No quotations stored for this vendor yet'}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {language === 'TH'
                      ? isAdmin
                        ? 'กดปุ่ม "อัปโหลดไฟล์ทันที" หรือลากไฟล์มาวางด้านบนได้เลยโดยไม่ต้องกรอกข้อมูล'
                        : 'รอผู้ดูแลระบบอัปโหลดไฟล์ใบเสนอราคาหรือลิงก์เอกสาร'
                      : isAdmin
                      ? 'Click "Upload File Now" or drag & drop files above without filling any form.'
                      : 'No quotation documents uploaded by Admin yet.'}
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
