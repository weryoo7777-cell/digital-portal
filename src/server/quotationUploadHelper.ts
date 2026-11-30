import fs from 'fs';
import path from 'path';
import { centralStore } from './centralStore.ts';

export const QUOTATIONS_DIR = path.resolve(process.cwd(), 'data', 'quotations');

const ALLOWED_QUOTATION_MIME: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
};

const ALLOWED_QUOTATION_EXT = new Set(['pdf', 'png', 'jpg', 'jpeg', 'webp']);

interface ChunkUploadSession {
  totalChunks: number;
  chunks: Array<string | undefined>;
  createdAt: number;
}

const activeChunkSessions = new Map<string, ChunkUploadSession>();

const ensureQuotationsDir = () => {
  if (!fs.existsSync(QUOTATIONS_DIR)) {
    fs.mkdirSync(QUOTATIONS_DIR, { recursive: true });
  }
};

const pruneStaleChunkSessions = () => {
  const cutoff = Date.now() - 5 * 60 * 1000;
  for (const [id, session] of activeChunkSessions.entries()) {
    if (session.createdAt < cutoff) {
      activeChunkSessions.delete(id);
    }
  }
};

export const saveQuotationBase64 = (params: {
  fileName?: string;
  mimeType?: string;
  dataBase64?: string;
  vendorId?: string;
  excludeQuotationId?: string;
}): {
  statusCode: number;
  body: Record<string, any>;
} => {
  try {
    const { fileName, mimeType, dataBase64, vendorId, excludeQuotationId } = params || {};
    const cleanOriginalName = path.basename(String(fileName || 'quotation.pdf')).trim();

    if (vendorId && centralStore.isDuplicateQuotationFileName(vendorId, cleanOriginalName, excludeQuotationId)) {
      return {
        statusCode: 409,
        body: {
          success: false,
          error: `มีไฟล์ชื่อ "${cleanOriginalName}" อยู่ในรายการแล้ว ไม่สามารถอัปโหลดไฟล์ชื่อซ้ำกันได้`,
          code: 'DUPLICATE_FILENAME'
        }
      };
    }

    if (!dataBase64 || typeof dataBase64 !== 'string') {
      return { statusCode: 400, body: { success: false, error: 'File content is required' } };
    }

    const rawBase64 = dataBase64.includes(',') ? dataBase64.split(',').pop() || '' : dataBase64;
    const buffer = Buffer.from(rawBase64, 'base64');
    if (buffer.length === 0) {
      return { statusCode: 400, body: { success: false, error: 'Uploaded file is empty' } };
    }
    if (buffer.length > 15 * 1024 * 1024) {
      return { statusCode: 413, body: { success: false, error: 'File exceeds 15MB limit' } };
    }

    const rawExt = path.extname(cleanOriginalName).replace('.', '').toLowerCase();
    const mappedExt = ALLOWED_QUOTATION_MIME[String(mimeType || '').toLowerCase()];
    const ext = ALLOWED_QUOTATION_EXT.has(rawExt) ? rawExt : mappedExt;

    if (!ext) {
      return {
        statusCode: 400,
        body: { success: false, error: 'Only PDF, PNG, JPG, and WEBP files are supported' }
      };
    }

    ensureQuotationsDir();
    const storedName = `quo-${Date.now()}-${Math.random().toString(36).substring(2, 8)}.${ext}`;
    const targetPath = path.resolve(QUOTATIONS_DIR, storedName);
    fs.writeFileSync(targetPath, buffer);

    return {
      statusCode: 200,
      body: {
        success: true,
        completed: true,
        fileUrl: `/api/quotations/files/${storedName}`,
        fileName: cleanOriginalName,
        fileMimeType:
          mimeType || (ext === 'pdf' ? 'application/pdf' : `image/${ext === 'jpg' ? 'jpeg' : ext}`),
      }
    };
  } catch (err) {
    console.error('[QuotationUpload] Error saving quotation file:', err);
    return {
      statusCode: 500,
      body: { success: false, error: 'Failed to save uploaded quotation file' }
    };
  }
};

export const handleQuotationChunkUpload = (params: {
  uploadId?: string;
  chunkIndex?: number;
  totalChunks?: number;
  chunkData?: string;
  fileName?: string;
  mimeType?: string;
  vendorId?: string;
  excludeQuotationId?: string;
}): {
  statusCode: number;
  body: Record<string, any>;
} => {
  pruneStaleChunkSessions();
  const {
    uploadId,
    chunkIndex,
    totalChunks,
    chunkData,
    fileName,
    mimeType,
    vendorId,
    excludeQuotationId
  } = params || {};

  if (!uploadId || typeof uploadId !== 'string') {
    return { statusCode: 400, body: { success: false, error: 'uploadId is required' } };
  }
  if (
    typeof chunkIndex !== 'number' ||
    typeof totalChunks !== 'number' ||
    totalChunks < 1 ||
    totalChunks > 200 ||
    chunkIndex < 0 ||
    chunkIndex >= totalChunks
  ) {
    return { statusCode: 400, body: { success: false, error: 'Invalid chunk index or count' } };
  }
  if (typeof chunkData !== 'string') {
    return { statusCode: 400, body: { success: false, error: 'chunkData is required' } };
  }

  const cleanOriginalName = path.basename(String(fileName || 'quotation.pdf')).trim();
  if (vendorId && centralStore.isDuplicateQuotationFileName(vendorId, cleanOriginalName, excludeQuotationId)) {
    activeChunkSessions.delete(uploadId);
    return {
      statusCode: 409,
      body: {
        success: false,
        error: `มีไฟล์ชื่อ "${cleanOriginalName}" อยู่ในรายการแล้ว ไม่สามารถอัปโหลดไฟล์ชื่อซ้ำกันได้`,
        code: 'DUPLICATE_FILENAME'
      }
    };
  }

  let session = activeChunkSessions.get(uploadId);
  if (!session || session.totalChunks !== totalChunks) {
    session = {
      totalChunks,
      chunks: new Array(totalChunks).fill(undefined),
      createdAt: Date.now()
    };
    activeChunkSessions.set(uploadId, session);
  }

  session.chunks[chunkIndex] = chunkData;

  const allReceived = session.chunks.every((c) => typeof c === 'string');
  if (!allReceived) {
    return {
      statusCode: 200,
      body: {
        success: true,
        completed: false,
        receivedChunk: chunkIndex
      }
    };
  }

  const fullBase64 = session.chunks.join('');
  activeChunkSessions.delete(uploadId);

  return saveQuotationBase64({
    fileName: cleanOriginalName,
    mimeType,
    dataBase64: fullBase64,
    vendorId,
    excludeQuotationId
  });
};

export const resolveQuotationFileForServing = (rawFilename?: string): {
  safeName: string;
  filePath: string;
  contentType: string;
} | null => {
  const safeName = path.basename(rawFilename || '');
  if (!safeName || !/^[a-zA-Z0-9._-]+$/.test(safeName)) {
    return null;
  }
  const filePath = path.resolve(QUOTATIONS_DIR, safeName);
  if (!filePath.startsWith(QUOTATIONS_DIR) || !fs.existsSync(filePath)) {
    return null;
  }

  const ext = path.extname(safeName).replace('.', '').toLowerCase();
  const contentType =
    ext === 'pdf'
      ? 'application/pdf'
      : ext === 'png'
      ? 'image/png'
      : ext === 'webp'
      ? 'image/webp'
      : 'image/jpeg';

  return { safeName, filePath, contentType };
};

export const cleanupQuotationFileIfUnreferenced = (deletedFileUrl?: string) => {
  if (!deletedFileUrl || !deletedFileUrl.startsWith('/api/quotations/files/')) return;
  const fileName = path.basename(deletedFileUrl);
  if (!/^[a-zA-Z0-9._-]+$/.test(fileName)) return;

  const stillReferenced = centralStore.getVendorContacts().some((v) =>
    (v.quotations || []).some((q) => q.fileUrl === deletedFileUrl)
  );
  if (!stillReferenced) {
    const targetPath = path.resolve(QUOTATIONS_DIR, fileName);
    if (targetPath.startsWith(QUOTATIONS_DIR) && fs.existsSync(targetPath)) {
      try {
        fs.unlinkSync(targetPath);
      } catch {}
    }
  }
};
