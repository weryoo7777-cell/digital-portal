import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import os from 'os';
import http from 'http';
import fs from 'fs';
import {defineConfig, Plugin} from 'vite';
import { centralStore } from './src/server/centralStore.ts';
import {
  saveQuotationBase64,
  handleQuotationChunkUpload,
  resolveQuotationFileForServing,
  cleanupQuotationFileIfUnreferenced
} from './src/server/quotationUploadHelper.ts';

function parseBody(req: http.IncomingMessage): Promise<any> {
  if ((req as any).body && typeof (req as any).body === 'object') {
    return Promise.resolve((req as any).body);
  }
  if (req.readableEnded) {
    return Promise.resolve({});
  }
  return new Promise((resolve) => {
    let resolved = false;
    const done = (val: any) => {
      if (!resolved) {
        resolved = true;
        resolve(val);
      }
    };
    const timer = setTimeout(() => done({}), 10000);

    let body = '';
    req.on('data', chunk => {
      body += chunk;
    });
    req.on('end', () => {
      clearTimeout(timer);
      try {
        done(body ? JSON.parse(body) : {});
      } catch {
        done({});
      }
    });
    req.on('error', () => {
      clearTimeout(timer);
      done({});
    });
  });
}

const corporateApiMiddleware = async (
  req: http.IncomingMessage,
  res: http.ServerResponse,
  next: () => void
) => {
  if (!req.url?.startsWith('/api/')) {
    return next();
  }

        const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');

        const customClientIp = ((req.headers['x-client-ip'] as string) || '').trim();
        const rawForwarded = (req.headers['x-forwarded-for'] as string) || '';
        const clientIp = (
          customClientIp ||
          rawForwarded.split(',')[0].trim() || 
          (req.headers['x-real-ip'] as string) || 
          req.socket.remoteAddress || 
          '127.0.0.1'
        ).replace('::ffff:', '');
        const clientHost = ((req.headers['x-workstation-hostname'] as string) || '').trim().toLowerCase();
        const deviceId = ((req.headers['x-device-id'] as string) || '').trim();

        // 1. Central Portal Sync Endpoint (GET /api/portal-data) (Client-Isolated: never broadcast other machines' logs)
        if (url.pathname === '/api/portal-data' && req.method === 'GET') {
          res.statusCode = 200;
          const data = centralStore.getPortalData(clientIp, clientHost, deviceId);
          return res.end(JSON.stringify(data));
        }

        // 2. Apps Management Endpoints
        if (url.pathname === '/api/apps') {
          if (req.method === 'GET') {
            res.statusCode = 200;
            return res.end(JSON.stringify({ apps: centralStore.getApps() }));
          }
          if (req.method === 'POST') {
            const body = await parseBody(req);
            if (!body || !body.name) {
              res.statusCode = 400;
              return res.end(JSON.stringify({ error: 'App name is required' }));
            }
            const saved = centralStore.addApp(body);
            res.statusCode = 200;
            return res.end(JSON.stringify({ success: true, app: saved }));
          }
          if (req.method === 'PUT') {
            const body = await parseBody(req);
            if (!body || !body.id) {
              res.statusCode = 400;
              return res.end(JSON.stringify({ error: 'App ID is required' }));
            }
            const updated = centralStore.updateApp(body);
            res.statusCode = 200;
            return res.end(JSON.stringify({ success: true, app: updated }));
          }
        }

        if (url.pathname === '/api/apps/delete' && req.method === 'POST') {
          const body = await parseBody(req);
          const appId = body?.id || body?.appId;
          if (!appId) {
            res.statusCode = 400;
            return res.end(JSON.stringify({ error: 'App ID is required' }));
          }
          const deleted = centralStore.deleteApp(appId);
          res.statusCode = 200;
          return res.end(JSON.stringify({ success: deleted, id: appId }));
        }

        // 3. Announcements Management Endpoints
        if (url.pathname === '/api/announcements') {
          if (req.method === 'GET') {
            res.statusCode = 200;
            return res.end(JSON.stringify(centralStore.getAnnouncements()));
          }
          if (req.method === 'POST') {
            const body = await parseBody(req);
            if (!body || !body.title || !body.summary) {
              res.statusCode = 400;
              return res.end(JSON.stringify({ error: 'Title and summary are required' }));
            }
            const saved = centralStore.addAnnouncement(body);
            res.statusCode = 200;
            return res.end(JSON.stringify({ success: true, announcement: saved }));
          }
          if (req.method === 'PUT') {
            const body = await parseBody(req);
            if (!body || !body.id) {
              res.statusCode = 400;
              return res.end(JSON.stringify({ error: 'Announcement ID is required' }));
            }
            const updated = centralStore.updateAnnouncement(body);
            res.statusCode = 200;
            return res.end(JSON.stringify({ success: true, announcement: updated }));
          }
        }

        if (url.pathname === '/api/announcements/delete' && req.method === 'POST') {
          const body = await parseBody(req);
          const annId = body?.id || body?.announcementId;
          if (!annId) {
            res.statusCode = 400;
            return res.end(JSON.stringify({ error: 'Announcement ID is required' }));
          }
          const deleted = centralStore.deleteAnnouncement(annId);
          res.statusCode = 200;
          return res.end(JSON.stringify({ success: deleted, id: annId }));
        }

        // 3.5 Vendor Contacts Management Endpoints
        if (url.pathname === '/api/vendor-contacts') {
          if (req.method === 'GET') {
            res.statusCode = 200;
            return res.end(JSON.stringify({ vendors: centralStore.getVendorContacts() }));
          }
          if (req.method === 'POST') {
            const body = await parseBody(req);
            if (body && Array.isArray(body.vendors)) {
              centralStore.setVendorContacts(body.vendors);
              res.statusCode = 200;
              return res.end(JSON.stringify({ success: true, vendors: centralStore.getVendorContacts() }));
            }
            if (!body || !body.name || !body.phone) {
              res.statusCode = 400;
              return res.end(JSON.stringify({ error: 'Vendor name and phone are required' }));
            }
            const saved = body.id ? centralStore.updateVendor(body) : centralStore.addVendor(body);
            res.statusCode = 200;
            return res.end(JSON.stringify({ success: true, vendor: saved }));
          }
        }

        if (url.pathname === '/api/vendor-contacts/delete' && req.method === 'POST') {
          const body = await parseBody(req);
          const vendorId = body?.id || body?.vendorId;
          if (!vendorId) {
            res.statusCode = 400;
            return res.end(JSON.stringify({ error: 'Vendor ID is required' }));
          }
          const deleted = centralStore.deleteVendor(vendorId);
          res.statusCode = 200;
          return res.end(JSON.stringify({ success: deleted, id: vendorId }));
        }

        if (url.pathname === '/api/vendor-contacts/reset' && req.method === 'POST') {
          const reset = centralStore.resetVendors();
          res.statusCode = 200;
          return res.end(JSON.stringify({ success: true, vendors: reset }));
        }

        // 3.6 Quotation Uploads & Files
        if (url.pathname === '/api/quotations/upload' && req.method === 'POST') {
          const body = await parseBody(req);
          const result = saveQuotationBase64(body);
          res.statusCode = result.statusCode;
          return res.end(JSON.stringify(result.body));
        }

        if (url.pathname === '/api/quotations/upload-chunk' && req.method === 'POST') {
          const body = await parseBody(req);
          const result = handleQuotationChunkUpload(body);
          res.statusCode = result.statusCode;
          return res.end(JSON.stringify(result.body));
        }

        if (url.pathname.startsWith('/api/quotations/files/') && req.method === 'GET') {
          const rawName = decodeURIComponent(url.pathname.slice('/api/quotations/files/'.length));
          const fileInfo = resolveQuotationFileForServing(rawName);
          if (!fileInfo) {
            res.statusCode = 404;
            return res.end(JSON.stringify({ error: 'Quotation file not found' }));
          }
          res.statusCode = 200;
          res.setHeader('Content-Type', fileInfo.contentType);
          res.setHeader('Content-Disposition', `inline; filename="${fileInfo.safeName}"`);
          return res.end(fs.readFileSync(fileInfo.filePath));
        }

        const quotationRouteMatch = url.pathname.match(/^\/api\/vendor-contacts\/([^/]+)\/quotations(?:\/(delete|[^/]+))?$/);
        if (quotationRouteMatch) {
          const vendorId = decodeURIComponent(quotationRouteMatch[1]);
          const sub = quotationRouteMatch[2] ? decodeURIComponent(quotationRouteMatch[2]) : undefined;

          if (!sub && req.method === 'POST') {
            const quotation = await parseBody(req);
            if (!vendorId || !quotation || (!quotation.quotationNo && !quotation.title && !quotation.fileUrl && !quotation.externalUrl)) {
              res.statusCode = 400;
              return res.end(JSON.stringify({ error: 'Vendor ID and quotation file, link, or details are required' }));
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
              res.statusCode = 404;
              return res.end(JSON.stringify({ error: 'Vendor not found' }));
            }
            if (result.status === 'duplicate') {
              res.statusCode = 409;
              return res.end(JSON.stringify({
                success: false,
                code: 'DUPLICATE_FILENAME',
                error: `มีไฟล์ชื่อ "${result.duplicateFileName}" อยู่ในรายการแล้ว ไม่สามารถอัปโหลดไฟล์ชื่อซ้ำกันได้`
              }));
            }
            res.statusCode = 200;
            return res.end(JSON.stringify({ success: true, vendor: result.vendor, quotation: result.quotation }));
          }

          if ((sub === 'delete' && req.method === 'POST') || (sub && sub !== 'delete' && req.method === 'DELETE')) {
            const body = req.method === 'POST' ? await parseBody(req) : {};
            const quotationId = sub !== 'delete' ? sub : (body?.id || body?.quotationId);
            if (!vendorId || !quotationId) {
              res.statusCode = 400;
              return res.end(JSON.stringify({ error: 'Vendor ID and Quotation ID are required' }));
            }
            const result = centralStore.deleteVendorQuotation(vendorId, quotationId);
            if (!result) {
              res.statusCode = 404;
              return res.end(JSON.stringify({ error: 'Vendor or quotation not found' }));
            }
            cleanupQuotationFileIfUnreferenced(result.deletedFileUrl);
            res.statusCode = 200;
            return res.end(JSON.stringify({ success: true, vendor: result.vendor, id: quotationId }));
          }
        }

        // 3.7 Corporate Air Conditioners Endpoints
        if (url.pathname === '/api/air-conditioners') {
          if (req.method === 'GET') {
            res.statusCode = 200;
            return res.end(JSON.stringify({ success: true, airConditioners: centralStore.getAirConditioners() }));
          }
          if (req.method === 'POST') {
            const body = await parseBody(req);
            if (!body || !body.id) {
              res.statusCode = 400;
              return res.end(JSON.stringify({ error: 'Air conditioner ID is required' }));
            }
            const saved = centralStore.saveAirConditioner(body);
            res.statusCode = 200;
            return res.end(JSON.stringify({ success: true, asset: saved, airConditioners: centralStore.getAirConditioners() }));
          }
        }

        if (url.pathname === '/api/air-conditioners/reset' && req.method === 'POST') {
          const reset = centralStore.resetAirConditioners();
          res.statusCode = 200;
          return res.end(JSON.stringify({ success: true, airConditioners: reset }));
        }

        // 3.7.5 Corporate Company Holidays Endpoints
        if (url.pathname === '/api/holidays') {
          if (req.method === 'GET') {
            const companyHolidays = centralStore.getCompanyHolidays();
            res.statusCode = 200;
            return res.end(JSON.stringify({ success: true, companyHolidays, holidays: companyHolidays }));
          }
          if (req.method === 'POST') {
            const body = await parseBody(req);
            if (body && Array.isArray(body.holidays)) {
              const updated = centralStore.setCompanyHolidays(body.holidays);
              res.statusCode = 200;
              return res.end(JSON.stringify({ success: true, companyHolidays: updated, holidays: updated }));
            }
            const year = Number(body?.year) || 2026;
            const month = Number(body?.month);
            const date = Number(body?.date);
            const occasionTh = String(body?.occasionTh || '').trim();
            const maxDay = month >= 1 && month <= 12 ? new Date(year, month, 0).getDate() : 31;

            if (!month || month < 1 || month > 12 || !date || date < 1 || date > maxDay || !occasionTh) {
              res.statusCode = 400;
              return res.end(JSON.stringify({ error: 'Valid year, month, date, and holiday name are required' }));
            }

            const result = centralStore.saveCompanyHoliday({
              ...body,
              year,
              month,
              date,
              occasionTh
            });
            if (result.status === 'duplicate_date') {
              res.statusCode = 409;
              return res.end(JSON.stringify({
                success: false,
                code: 'DUPLICATE_HOLIDAY_DATE',
                error: `วันที่ ${date}/${month}/${year} มีวันหยุดองค์กร "${result.existing.occasionTh}" อยู่แล้ว ไม่สามารถซ้ำซ้อนกันได้`
              }));
            }
            res.statusCode = 200;
            return res.end(JSON.stringify({ success: true, holiday: result.holiday, companyHolidays: result.holidays, holidays: result.holidays }));
          }
        }

        if (url.pathname === '/api/holidays/delete' && req.method === 'POST') {
          const body = await parseBody(req);
          const id = body?.id;
          if (!id) {
            res.statusCode = 400;
            return res.end(JSON.stringify({ error: 'Holiday ID is required' }));
          }
          const updated = centralStore.deleteCompanyHoliday(id);
          if (!updated) {
            res.statusCode = 404;
            return res.end(JSON.stringify({ error: 'Holiday not found' }));
          }
          res.statusCode = 200;
          return res.end(JSON.stringify({ success: true, id, companyHolidays: updated, holidays: updated }));
        }

        if (url.pathname.startsWith('/api/holidays/') && req.method === 'DELETE') {
          const id = decodeURIComponent(url.pathname.slice('/api/holidays/'.length));
          const updated = centralStore.deleteCompanyHoliday(id);
          if (!updated) {
            res.statusCode = 404;
            return res.end(JSON.stringify({ error: 'Holiday not found' }));
          }
          res.statusCode = 200;
          return res.end(JSON.stringify({ success: true, id, companyHolidays: updated, holidays: updated }));
        }

        if (url.pathname === '/api/holidays/reset' && req.method === 'POST') {
          const reset = centralStore.resetCompanyHolidays();
          res.statusCode = 200;
          return res.end(JSON.stringify({ success: true, companyHolidays: reset, holidays: reset }));
        }

        // 3.8 Affiliates Endpoints
        if (url.pathname === '/api/affiliates') {
          if (req.method === 'GET') {
            res.statusCode = 200;
            return res.end(JSON.stringify({ success: true, affiliates: centralStore.getAffiliates() }));
          }
          if (req.method === 'POST') {
            const body = await parseBody(req);
            if (body && Array.isArray(body.affiliates)) {
              const updated = centralStore.setAffiliates(body.affiliates);
              res.statusCode = 200;
              return res.end(JSON.stringify({ success: true, affiliates: updated }));
            }
            if (!body || !body.nameTh || !body.taxId || !body.phone) {
              res.statusCode = 400;
              return res.end(JSON.stringify({ error: 'Company Thai name, Tax ID, and Phone are required' }));
            }
            const saved = body.id ? centralStore.updateAffiliate(body) : centralStore.addAffiliate(body);
            res.statusCode = 200;
            return res.end(JSON.stringify({ success: true, affiliate: saved, affiliates: centralStore.getAffiliates() }));
          }
        }

        if (url.pathname === '/api/affiliates/delete' && req.method === 'POST') {
          const body = await parseBody(req);
          const affiliateId = body?.id || body?.affiliateId;
          if (!affiliateId) {
            res.statusCode = 400;
            return res.end(JSON.stringify({ error: 'Affiliate ID is required' }));
          }
          const deleted = centralStore.deleteAffiliate(affiliateId);
          res.statusCode = 200;
          return res.end(JSON.stringify({ success: deleted, id: affiliateId, affiliates: centralStore.getAffiliates() }));
        }

        if (url.pathname === '/api/affiliates/reset' && req.method === 'POST') {
          const reset = centralStore.resetAffiliates();
          res.statusCode = 200;
          return res.end(JSON.stringify({ success: true, affiliates: reset }));
        }

        // 4. Central Activity Logs Endpoints
        if (url.pathname === '/api/activity-logs') {
          if (req.method === 'GET') {
            const limit = parseInt(url.searchParams.get('limit') || '20', 10);
            const filtered = centralStore.getActivityLogs(limit, clientIp, clientHost, deviceId);
            res.statusCode = 200;
            return res.end(JSON.stringify({ logs: filtered }));
          }
          if (req.method === 'POST') {
            const body = await parseBody(req);
            const logEntry = centralStore.addActivityLog({
              ...body,
              deviceId: body.deviceId || deviceId,
              clientIp: body.clientIp || clientIp
            });
            res.statusCode = 200;
            return res.end(JSON.stringify({ success: true, log: logEntry }));
          }
        }

        // 5. Admin PIN Verification & Updating
        if (url.pathname === '/api/auth/verify-pin' && req.method === 'POST') {
          const body = await parseBody(req);
          const valid = centralStore.verifyPin(body?.pin || '');
          res.statusCode = 200;
          return res.end(JSON.stringify({ valid }));
        }

        if (url.pathname === '/api/auth/change-pin' && req.method === 'POST') {
          const body = await parseBody(req);
          const result = centralStore.changePin(body?.currentPin || '', body?.newPin || '');
          res.statusCode = result.success ? 200 : 400;
          return res.end(JSON.stringify(result));
        }

        // 6. Client Hardware / Network Info
        if (url.pathname === '/api/client-info') {
          const rawForwarded = (req.headers['x-forwarded-for'] as string) || '';
          const clientIp = (
            rawForwarded.split(',')[0].trim() || 
            (req.headers['x-real-ip'] as string) || 
            (req.headers['cf-connecting-ip'] as string) || 
            req.socket.remoteAddress || 
            '127.0.0.1'
          ).replace('::ffff:', '');
          const userAgent = (req.headers['user-agent'] as string) || 'Mozilla/5.0';
          const platformHint = (req.headers['sec-ch-ua-platform'] as string) || '';
          const hostHeader = (req.headers.host || '').toLowerCase();
          
          const isLocalhost = 
            hostHeader.includes('localhost') || 
            hostHeader.includes('127.0.0.1') || 
            clientIp === '127.0.0.1' || 
            clientIp === '::1';

          res.statusCode = 200;
          return res.end(JSON.stringify({
            status: 'success',
            isLocalhost,
            clientIp,
            userAgent,
            platformHint: platformHint.replace(/"/g, ''),
            timestamp: new Date().toISOString(),
          }));
        }

        // 7. System Health Monitor
        if (url.pathname === '/api/system-health') {
          res.statusCode = 200;
          return res.end(JSON.stringify({
            status: 'healthy',
            services: [
              { id: 'gw', name: 'Corporate Gateway (MikroTik CCR2004)', status: 'online', latency: 2, uptime: '99.99%' },
              { id: 'ad', name: 'Active Directory / Entra ID Sync', status: 'online', latency: 4, uptime: '99.98%' },
              { id: 'erp', name: 'Express & Central ERP Server', status: 'online', latency: 5, uptime: '99.95%' },
              { id: 'ocr', name: 'DataForge OCR Engine Cluster', status: 'online', latency: 18, uptime: '99.89%' },
              { id: 'rd', name: 'RD e-Filing Thai Tax Gateway', status: 'online', latency: 42, uptime: '99.70%' },
              { id: 'vpn', name: 'HQ WireGuard/IPsec VPN Hub', status: 'online', latency: 6, uptime: '99.99%' }
            ],
            checkedAt: new Date().toISOString()
          }));
        }

        // 8. SSO Auth Status
        if (url.pathname === '/api/auth/sso') {
          res.statusCode = 200;
          return res.end(JSON.stringify({
            authenticated: true,
            provider: 'Microsoft Entra ID (Azure AD)',
            tenantId: 'qisheng-corp-prod-tenant',
            ssoSession: 'valid'
          }));
        }

        res.statusCode = 404;
        return res.end(JSON.stringify({ error: 'Endpoint not found' }));
};

function corporateApiPlugin(): Plugin {
  return {
    name: 'corporate-api-plugin',
    configureServer(server) {
      if (server.config.server.middlewareMode) {
        return;
      }
      server.middlewares.use(corporateApiMiddleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(corporateApiMiddleware);
    }
  };
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), corporateApiPlugin()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      host: '0.0.0.0',
      port: parseInt(process.env.PORT || '3000', 10),
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {
        ignored: [
          '**/central-portal-store.json',
          '**/src/data/centralPortalStorage.json',
          '**/data/affiliates.json',
          '**/data/quotations/**'
        ],
      },
    },
  };
});

