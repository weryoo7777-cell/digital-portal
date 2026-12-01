import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { centralStore } from './src/server/centralStore.ts';
import {
  saveQuotationBase64,
  handleQuotationChunkUpload,
  resolveQuotationFileForServing,
  cleanupQuotationFileIfUnreferenced
} from './src/server/quotationUploadHelper.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const getPort = (): number => {
  const portArgIndex = process.argv.findIndex(arg => arg === '--port' || arg === '-p');
  if (portArgIndex !== -1 && process.argv[portArgIndex + 1]) {
    const p = parseInt(process.argv[portArgIndex + 1], 10);
    if (!isNaN(p)) return p;
  }
  const portArg = process.argv.find(arg => arg.startsWith('--port='));
  if (portArg) {
    const p = parseInt(portArg.split('=')[1], 10);
    if (!isNaN(p)) return p;
  }
  return parseInt(process.env.PORT || '3000', 10);
};

const PORT = getPort();
const app = express();

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Enable CORS for LAN devices
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-workstation-hostname, x-client-ip, x-device-id');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  // Prevent browser caching on dynamic API routes and root HTML
  if (req.url === '/' || req.url.startsWith('/api/') || req.url.includes('.html')) {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
  }
  next();
});

// Helper to extract client IP
const getClientIp = (req: express.Request): string => {
  const customIp = (req.headers['x-client-ip'] as string) || '';
  if (customIp.trim()) return customIp.trim();

  const rawForwarded = (req.headers['x-forwarded-for'] as string) || '';
  return (
    rawForwarded.split(',')[0].trim() ||
    (req.headers['x-real-ip'] as string) ||
    (req.headers['cf-connecting-ip'] as string) ||
    req.socket.remoteAddress ||
    '127.0.0.1'
  ).replace('::ffff:', '');
};

// 1. Client Machine Info Endpoint
app.get('/api/client-info', (req, res) => {
  const clientIp = getClientIp(req);
  const userAgent = (req.headers['user-agent'] as string) || 'Mozilla/5.0';
  const platformHint = (req.headers['sec-ch-ua-platform'] as string) || '';
  const hostHeader = (req.headers.host || '').toLowerCase();

  const isLocalhost =
    hostHeader.includes('localhost') ||
    hostHeader.includes('127.0.0.1') ||
    clientIp === '127.0.0.1' ||
    clientIp === '::1';

  res.json({
    status: 'success',
    isLocalhost,
    clientIp,
    userAgent,
    platformHint: platformHint.replace(/"/g, ''),
    timestamp: new Date().toISOString(),
  });
});

// 2. System Health Endpoint
app.get('/api/system-health', (req, res) => {
  res.json({
    status: 'healthy',
    services: [
      { id: 'gw', name: 'Corporate Gateway (MikroTik CCR2004)', status: 'online', latency: 2, uptime: '99.99%' },
      { id: 'ad', name: 'Active Directory / Entra ID Sync', status: 'online', latency: 4, uptime: '99.98%' },
      { id: 'erp', name: 'Express & Central ERP Server', status: 'online', latency: 5, uptime: '99.95%' },
      { id: 'ocr', name: 'DataForge OCR Engine Cluster', status: 'online', latency: 18, uptime: '99.89%' },
      { id: 'rd', name: 'RD e-Filing Thai Tax Gateway', status: 'online', latency: 42, uptime: '99.70%' },
      { id: 'vpn', name: 'HQ WireGuard/IPsec VPN Hub', status: 'online', latency: 6, uptime: '99.99%' },
    ],
    checkedAt: new Date().toISOString(),
  });
});

// 3. SSO Status Endpoint
app.get('/api/auth/sso', (req, res) => {
  res.json({
    authenticated: true,
    provider: 'Microsoft Entra ID (Azure AD)',
    tenantId: 'qisheng-corp-prod-tenant',
    ssoSession: 'valid',
  });
});

// 4. Central Portal Data API (With Client Machine Activity Isolation)
app.get('/api/portal-data', (req, res) => {
  const clientIp = getClientIp(req);
  const clientHost = ((req.headers['x-workstation-hostname'] as string) || '').trim().toLowerCase();
  const deviceId = ((req.headers['x-device-id'] as string) || '').trim();
  const data = centralStore.getPortalData(clientIp, clientHost, deviceId);
  res.json(data);
});

// 5. Admin PIN Verification & Update (Supports both /api/auth/* and /api/portal-data/* routes)
const handleVerifyPin = (req: express.Request, res: express.Response) => {
  const pin = req.body?.pin || '';
  const valid = centralStore.verifyPin(pin);
  res.json({ valid });
};
app.post('/api/auth/verify-pin', handleVerifyPin);
app.post('/api/portal-data/verify-pin', handleVerifyPin);

const handleUpdatePin = (req: express.Request, res: express.Response) => {
  const { currentPin, newPin } = req.body || {};
  const result = centralStore.changePin(currentPin, newPin);
  res.json(result);
};
app.post('/api/auth/change-pin', handleUpdatePin);
app.post('/api/portal-data/update-pin', handleUpdatePin);

// 6. Apps Management Endpoints
app.get('/api/apps', (req, res) => {
  res.json({ apps: centralStore.getApps() });
});

app.post('/api/apps', (req, res) => {
  const body = req.body;
  if (!body || !body.name) {
    return res.status(400).json({ error: 'App name is required' });
  }
  const saved = centralStore.addApp(body);
  res.json({ success: true, app: saved });
});

app.put('/api/apps', (req, res) => {
  const body = req.body;
  if (!body || !body.id) {
    return res.status(400).json({ error: 'App ID is required' });
  }
  const updated = centralStore.updateApp(body);
  res.json({ success: true, app: updated });
});

app.post('/api/apps/delete', (req, res) => {
  const appId = req.body?.id || req.body?.appId;
  if (!appId) {
    return res.status(400).json({ error: 'App ID is required' });
  }
  const deleted = centralStore.deleteApp(appId);
  res.json({ success: deleted, id: appId });
});

// Legacy portal-data apps endpoints
app.post('/api/portal-data/apps', (req, res) => {
  const appData = req.body;
  if (!appData || !appData.name) {
    return res.status(400).json({ success: false, error: 'App data is required' });
  }
  const saved = centralStore.addApp(appData);
  res.json({ success: true, app: saved });
});

app.delete('/api/portal-data/apps/:id', (req, res) => {
  const appId = req.params.id;
  if (!appId) {
    return res.status(400).json({ success: false, error: 'App ID is required' });
  }
  const deleted = centralStore.deleteApp(appId);
  res.json({ success: deleted, id: appId });
});

// 7. Announcements Management Endpoints
app.get('/api/announcements', (req, res) => {
  res.json(centralStore.getAnnouncements());
});

app.post('/api/announcements', (req, res) => {
  const body = req.body;
  if (!body || !body.title || !body.summary) {
    return res.status(400).json({ error: 'Title and summary are required' });
  }
  const saved = centralStore.addAnnouncement(body);
  res.json({ success: true, announcement: saved });
});

app.put('/api/announcements', (req, res) => {
  const body = req.body;
  if (!body || !body.id) {
    return res.status(400).json({ error: 'Announcement ID is required' });
  }
  const updated = centralStore.updateAnnouncement(body);
  res.json({ success: true, announcement: updated });
});

app.post('/api/announcements/delete', (req, res) => {
  const annId = req.body?.id || req.body?.announcementId;
  if (!annId) {
    return res.status(400).json({ error: 'Announcement ID is required' });
  }
  const deleted = centralStore.deleteAnnouncement(annId);
  res.json({ success: deleted, id: annId });
});

// Legacy portal-data announcements endpoints
app.post('/api/portal-data/announcements', (req, res) => {
  const annData = req.body;
  if (!annData || !annData.title) {
    return res.status(400).json({ success: false, error: 'Title is required' });
  }
  const saved = centralStore.addAnnouncement(annData);
  res.json({ success: true, announcement: saved });
});

app.delete('/api/portal-data/announcements/:id', (req, res) => {
  const annId = req.params.id;
  if (!annId) {
    return res.status(400).json({ success: false, error: 'Announcement ID is required' });
  }
  const deleted = centralStore.deleteAnnouncement(annId);
  res.json({ success: deleted, id: annId });
});

// 8. Vendor Contacts Management Endpoints
app.get('/api/vendor-contacts', (req, res) => {
  res.json({ vendors: centralStore.getVendorContacts() });
});

app.post('/api/vendor-contacts', (req, res) => {
  const body = req.body;
  if (body && Array.isArray(body.vendors)) {
    centralStore.setVendorContacts(body.vendors);
    return res.json({ success: true, vendors: centralStore.getVendorContacts() });
  }
  if (!body || !body.name || !body.phone) {
    return res.status(400).json({ error: 'Vendor name and phone are required' });
  }
  const saved = body.id ? centralStore.updateVendor(body) : centralStore.addVendor(body);
  res.json({ success: true, vendor: saved });
});

app.post('/api/vendor-contacts/delete', (req, res) => {
  const vendorId = req.body?.id || req.body?.vendorId;
  if (!vendorId) {
    return res.status(400).json({ error: 'Vendor ID is required' });
  }
  const deleted = centralStore.deleteVendor(vendorId);
  res.json({ success: deleted, id: vendorId });
});

app.post('/api/vendor-contacts/reset', (req, res) => {
  const reset = centralStore.resetVendors();
  res.json({ success: true, vendors: reset });
});

// Legacy portal-data vendors endpoints
app.post('/api/portal-data/vendors', (req, res) => {
  const vendor = req.body;
  if (!vendor || !vendor.name) {
    return res.status(400).json({ success: false, error: 'Vendor name is required' });
  }
  const saved = vendor.id ? centralStore.updateVendor(vendor) : centralStore.addVendor(vendor);
  res.json({ success: true, vendor: saved });
});

app.delete('/api/portal-data/vendors/:id', (req, res) => {
  const vendorId = req.params.id;
  if (!vendorId) {
    return res.status(400).json({ success: false, error: 'Vendor ID is required' });
  }
  const deleted = centralStore.deleteVendor(vendorId);
  res.json({ success: deleted, id: vendorId });
});

app.post('/api/portal-data/reset-vendors', (req, res) => {
  const reset = centralStore.resetVendors();
  res.json({ success: true, vendors: reset });
});

// 8.2. Vendor Quotations Upload (Direct & Chunked), File Serving & CRUD Endpoints (Saved in data/quotations/)
app.post('/api/quotations/upload', (req, res) => {
  const result = saveQuotationBase64(req.body || {});
  return res.status(result.statusCode).json(result.body);
});

app.post('/api/quotations/upload-chunk', (req, res) => {
  const result = handleQuotationChunkUpload(req.body || {});
  return res.status(result.statusCode).json(result.body);
});

app.get('/api/quotations/files/:filename', (req, res) => {
  const fileInfo = resolveQuotationFileForServing(req.params.filename);
  if (!fileInfo) {
    return res.status(404).json({ error: 'Quotation file not found' });
  }
  res.setHeader('Content-Type', fileInfo.contentType);
  res.setHeader('Content-Disposition', `inline; filename="${fileInfo.safeName}"`);
  res.sendFile(fileInfo.filePath);
});

app.post('/api/vendor-contacts/:vendorId/quotations', (req, res) => {
  const vendorId = req.params.vendorId;
  const quotation = req.body;
  if (!vendorId || !quotation || (!quotation.quotationNo && !quotation.title && !quotation.fileUrl && !quotation.externalUrl)) {
    return res.status(400).json({ error: 'Vendor ID and quotation file, link, or details are required' });
  }

  const fallbackTitle = quotation.fileName
    ? String(quotation.fileName).replace(/\.[^/.]+$/, '')
    : quotation.quotationNo || quotation.externalUrl || 'ใบเสนอราคา';

  const payload = {
    ...quotation,
    id: quotation.id || `quo-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    quotationNo: quotation.quotationNo ? String(quotation.quotationNo).trim() : '',
    title: (quotation.title && String(quotation.title).trim()) || fallbackTitle,
    status: quotation.status || 'pending',
    issueDate: quotation.issueDate || new Date().toISOString().split('T')[0],
    updatedAt: new Date().toISOString().split('T')[0],
  };

  const result = centralStore.saveVendorQuotation(vendorId, payload);
  if (result.status === 'not_found') {
    return res.status(404).json({ error: 'Vendor not found' });
  }
  if (result.status === 'duplicate') {
    return res.status(409).json({
      success: false,
      code: 'DUPLICATE_FILENAME',
      error: `มีไฟล์ชื่อ "${result.duplicateFileName}" อยู่ในรายการแล้ว ไม่สามารถอัปโหลดไฟล์ชื่อซ้ำกันได้`
    });
  }
  res.json({ success: true, vendor: result.vendor, quotation: result.quotation });
});

const handleDeleteVendorQuotation = (req: express.Request, res: express.Response) => {
  const vendorId = req.params.vendorId;
  const quotationId = req.params.quotationId || req.body?.id || req.body?.quotationId;
  if (!vendorId || !quotationId) {
    return res.status(400).json({ error: 'Vendor ID and Quotation ID are required' });
  }

  const result = centralStore.deleteVendorQuotation(vendorId, quotationId);
  if (!result) {
    return res.status(404).json({ error: 'Vendor or quotation not found' });
  }

  cleanupQuotationFileIfUnreferenced(result.deletedFileUrl);

  res.json({ success: true, vendor: result.vendor, id: quotationId });
};

app.post('/api/vendor-contacts/:vendorId/quotations/delete', handleDeleteVendorQuotation);
app.delete('/api/vendor-contacts/:vendorId/quotations/:quotationId', handleDeleteVendorQuotation);

// 8.3. Corporate Air Conditioners Maintenance Schedule Endpoints
app.get('/api/air-conditioners', (req, res) => {
  res.json({ success: true, airConditioners: centralStore.getAirConditioners() });
});

app.post('/api/air-conditioners', (req, res) => {
  const body = req.body;
  if (!body || !body.id) {
    return res.status(400).json({ error: 'Air conditioner ID is required' });
  }
  const saved = centralStore.saveAirConditioner(body);
  res.json({ success: true, asset: saved, airConditioners: centralStore.getAirConditioners() });
});

app.post('/api/air-conditioners/reset', (req, res) => {
  const reset = centralStore.resetAirConditioners();
  res.json({ success: true, airConditioners: reset });
});

// 8.4. Corporate Company Holidays Endpoints (Synced across all machines)
app.get('/api/holidays', (req, res) => {
  const companyHolidays = centralStore.getCompanyHolidays();
  res.json({ success: true, companyHolidays, holidays: companyHolidays });
});

app.post('/api/holidays', (req, res) => {
  const body = req.body;
  if (body && Array.isArray(body.holidays)) {
    const updated = centralStore.setCompanyHolidays(body.holidays);
    return res.json({ success: true, companyHolidays: updated, holidays: updated });
  }
  const year = Number(body?.year) || 2026;
  const month = Number(body?.month);
  const date = Number(body?.date);
  const occasionTh = String(body?.occasionTh || '').trim();
  const maxDay = month >= 1 && month <= 12 ? new Date(year, month, 0).getDate() : 31;

  if (!month || month < 1 || month > 12 || !date || date < 1 || date > maxDay || !occasionTh) {
    return res.status(400).json({ error: 'Valid year, month, date, and holiday name are required' });
  }

  const result = centralStore.saveCompanyHoliday({
    ...body,
    year,
    month,
    date,
    occasionTh
  });

  if (result.status === 'duplicate_date') {
    return res.status(409).json({
      success: false,
      code: 'DUPLICATE_HOLIDAY_DATE',
      error: `วันที่ ${date}/${month}/${year} มีวันหยุดองค์กร "${result.existing.occasionTh}" อยู่แล้ว ไม่สามารถซ้ำซ้อนกันได้`
    });
  }

  res.json({ success: true, holiday: result.holiday, companyHolidays: result.holidays, holidays: result.holidays });
});

const handleDeleteCompanyHoliday = (req: express.Request, res: express.Response) => {
  const id = req.params.id || req.body?.id;
  if (!id) {
    return res.status(400).json({ error: 'Holiday ID is required' });
  }
  const updated = centralStore.deleteCompanyHoliday(id);
  if (!updated) {
    return res.status(404).json({ error: 'Holiday not found' });
  }
  res.json({ success: true, id, companyHolidays: updated, holidays: updated });
};

app.post('/api/holidays/delete', handleDeleteCompanyHoliday);
app.delete('/api/holidays/:id', handleDeleteCompanyHoliday);

app.post('/api/holidays/reset', (req, res) => {
  const reset = centralStore.resetCompanyHolidays();
  res.json({ success: true, companyHolidays: reset, holidays: reset });
});

// 8.5. Qisheng Group Affiliates Endpoints (Persisted in data/affiliates.json)
app.get('/api/affiliates', (req, res) => {
  const affiliates = centralStore.getAffiliates();
  res.json({ success: true, affiliates });
});

app.post('/api/affiliates', (req, res) => {
  const body = req.body;
  if (body && Array.isArray(body.affiliates)) {
    const updated = centralStore.setAffiliates(body.affiliates);
    return res.json({ success: true, affiliates: updated });
  }
  if (!body || !body.nameTh || !body.taxId || !body.phone) {
    return res.status(400).json({ error: 'Company Thai name, Tax ID, and Phone are required' });
  }
  const saved = body.id ? centralStore.updateAffiliate(body) : centralStore.addAffiliate(body);
  res.json({ success: true, affiliate: saved, affiliates: centralStore.getAffiliates() });
});

app.post('/api/affiliates/delete', (req, res) => {
  const affiliateId = req.body?.id || req.body?.affiliateId;
  if (!affiliateId) {
    return res.status(400).json({ error: 'Affiliate ID is required' });
  }
  const deleted = centralStore.deleteAffiliate(affiliateId);
  res.json({ success: deleted, id: affiliateId, affiliates: centralStore.getAffiliates() });
});

app.delete('/api/affiliates/:id', (req, res) => {
  const affiliateId = req.params.id;
  if (!affiliateId) {
    return res.status(400).json({ error: 'Affiliate ID is required' });
  }
  const deleted = centralStore.deleteAffiliate(affiliateId);
  res.json({ success: deleted, id: affiliateId, affiliates: centralStore.getAffiliates() });
});

app.post('/api/affiliates/reset', (req, res) => {
  const reset = centralStore.resetAffiliates();
  res.json({ success: true, affiliates: reset });
});

// 9. Activity Logs Endpoints (Client-Isolated: Never broadcast across LAN)
app.get('/api/activity-logs', (req, res) => {
  const limit = parseInt((req.query.limit as string) || '20', 10);
  const clientIp = getClientIp(req);
  const clientHost = ((req.headers['x-workstation-hostname'] as string) || '').trim().toLowerCase();
  const deviceId = ((req.headers['x-device-id'] as string) || '').trim();
  const filtered = centralStore.getActivityLogs(limit, clientIp, clientHost, deviceId);
  res.json({ logs: filtered });
});

app.post('/api/activity-logs', (req, res) => {
  const body = req.body || {};
  const detectedIp = getClientIp(req);
  const headerDeviceId = (req.headers['x-device-id'] as string) || '';
  const logEntry = centralStore.addActivityLog({
    ...body,
    deviceId: body.deviceId || headerDeviceId,
    clientIp: body.clientIp || detectedIp,
  });
  res.json({ success: true, log: logEntry });
});

app.post('/api/portal-data/log-access', (req, res) => {
  const body = req.body || {};
  const detectedIp = getClientIp(req);
  const clientHost = ((req.headers['x-workstation-hostname'] as string) || '').trim().toLowerCase();
  const headerDeviceId = (req.headers['x-device-id'] as string) || '';
  const logEntry = centralStore.addActivityLog({
    ...body,
    deviceId: body.deviceId || headerDeviceId,
    clientIp: body.clientIp || detectedIp,
  });
  const filtered = centralStore.getActivityLogs(20, detectedIp, clientHost, body.deviceId || headerDeviceId);
  res.json({ success: true, recentLogs: filtered, log: logEntry });
});

app.get('/api/portal-data/recent-logs', (req, res) => {
  const clientIp = getClientIp(req);
  const clientHost = ((req.headers['x-workstation-hostname'] as string) || '').trim().toLowerCase();
  const deviceId = ((req.headers['x-device-id'] as string) || '').trim();
  const filtered = centralStore.getActivityLogs(20, clientIp, clientHost, deviceId);
  res.json({ success: true, recentLogs: filtered });
});

async function startServer() {
  const isProduction = process.env.NODE_ENV === 'production';

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`QISHENG Digital Portal server running on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
