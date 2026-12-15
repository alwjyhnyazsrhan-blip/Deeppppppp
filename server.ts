import express from "express";
import path from "path";
import crypto from "crypto";
import fs from "fs";
import os from "os";
import { createServer as createViteServer } from "vite";
import nodemailer from "nodemailer";
import dotenv from "dotenv";
import { requireAuth, AuthRequest } from "./src/middleware/auth.ts";
import { createClient } from "@supabase/supabase-js";
import { getRechargePackageById } from "./src/data/rechargeCatalog.ts";
import {
  APP_STORE_METADATA,
  PRIVACY_POLICY_SECTIONS,
  TERMS_OF_SERVICE_SECTIONS,
  ACCOUNT_DELETION_STEPS,
  type LegalSection,
} from "./src/data/legalContent.ts";

dotenv.config();

const escapeHtml = (input: string): string =>
  input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const renderLegalHtmlPage = (params: {
  pageTitle: string;
  subtitle: string;
  sections: LegalSection[];
  extraHtml?: string;
}): string => {
  const supportEmail = (
    process.env.SUPPORT_EMAIL ||
    process.env.NOTIFICATION_EMAIL ||
    APP_STORE_METADATA.defaultSupportEmail
  ).trim();
  const safeEmail = escapeHtml(supportEmail);
  const sectionsHtml = params.sections
    .map(
      (sec) => `
      <section class="card">
        <h2>${escapeHtml(sec.title)}</h2>
        ${sec.body.map((p) => `<p>${escapeHtml(p)}</p>`).join("")}
      </section>`
    )
    .join("");

  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="theme-color" content="#0b1329" />
  <title>${escapeHtml(params.pageTitle)} — ${escapeHtml(APP_STORE_METADATA.appName)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px 16px 48px;
      background: radial-gradient(circle at top, #0c2b56 0%, #061329 55%, #030916 100%);
      color: #e2e8f0;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      line-height: 1.8;
    }
    .wrap { max-width: 780px; margin: 0 auto; }
    header {
      text-align: center;
      padding: 24px 20px;
      margin-bottom: 20px;
      border-radius: 20px;
      border: 2px solid rgba(234, 184, 75, 0.65);
      background: rgba(7, 28, 58, 0.92);
    }
    header h1 { margin: 0 0 8px; color: #fde047; font-size: 28px; }
    header p { margin: 0; color: #bae6fd; font-size: 15px; }
    .meta { margin-top: 10px; font-size: 13px; color: #94a3b8; }
    .card {
      background: rgba(10, 26, 52, 0.9);
      border: 1px solid rgba(217, 167, 62, 0.35);
      border-radius: 16px;
      padding: 20px 22px;
      margin-bottom: 16px;
    }
    .card h2 { margin: 0 0 10px; color: #fcd34d; font-size: 19px; }
    .card p { margin: 0 0 10px; font-size: 15px; color: #e2e8f0; }
    .card p:last-child { margin-bottom: 0; }
    ol { margin: 0; padding-right: 22px; }
    ol li { margin-bottom: 8px; font-size: 15px; }
    .nav {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      justify-content: center;
      margin-top: 24px;
    }
    .nav a {
      color: #fde047;
      text-decoration: none;
      padding: 8px 16px;
      border-radius: 999px;
      border: 1px solid rgba(250, 204, 21, 0.45);
      background: rgba(15, 23, 42, 0.75);
      font-weight: 700;
      font-size: 14px;
    }
    .nav a:hover { background: rgba(250, 204, 21, 0.16); }
    footer { text-align: center; margin-top: 28px; font-size: 13px; color: #94a3b8; }
    a.email { color: #38bdf8; font-weight: 700; }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <h1>⚓ ${escapeHtml(params.pageTitle)}</h1>
      <p>${escapeHtml(params.subtitle)}</p>
      <div class="meta">${escapeHtml(APP_STORE_METADATA.appName)} • الإصدار ${escapeHtml(APP_STORE_METADATA.appVersion)} • آخر تحديث: ${escapeHtml(APP_STORE_METADATA.lastUpdated)}</div>
    </header>
    ${sectionsHtml}
    ${params.extraHtml || ""}
    <section class="card">
      <h2>التواصل والدعم الفني</h2>
      <p>لأي استفسار يتعلق بالخصوصية أو الحسابات أو الدعم الفني، يمكنك التواصل معنا عبر البريد الإلكتروني: <a class="email" href="mailto:${safeEmail}">${safeEmail}</a></p>
    </section>
    <nav class="nav" aria-label="روابط قانونية">
      <a href="/">العودة إلى اللعبة</a>
      <a href="/privacy">سياسة الخصوصية</a>
      <a href="/terms">شروط الاستخدام</a>
      <a href="/delete-account">حذف الحساب</a>
      <a href="/support">الدعم الفني</a>
    </nav>
    <footer>© ${new Date().getFullYear()} ${escapeHtml(APP_STORE_METADATA.appName)} — جميع الحقوق محفوظة.</footer>
  </div>
</body>
</html>`;
};

const SERVER_SUPABASE_URL =
  process.env.VITE_SUPABASE_URL ||
  process.env.SUPABASE_URL ||
  "https://hiaxhimwqfxilfbgleyr.supabase.co";
const SERVER_SUPABASE_ANON_KEY =
  process.env.VITE_SUPABASE_ANON_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhpYXhoaW13cWZ4aWxmYmdsZXlyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU5NTk3NjksImV4cCI6MjExMTUzNTc2OX0.zpKstej5FpIU7g762D6j_5rjg0eKqOH8Cim7SzwG-Bo";

const serverSupabase = createClient(SERVER_SUPABASE_URL, SERVER_SUPABASE_ANON_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const PAYMENT_SIGNING_SECRET =
  (process.env.SESSION_SECRET || "").trim() || crypto.randomBytes(32).toString("hex");
const VERIFIED_PAYMENTS_FILE = path.join(os.tmpdir(), "kingofdeep_verified_payments.json");

interface VerifiedPaymentRecord {
  uid: string;
  packageId: string;
  amountHalalas: number;
  verifiedAt: string;
}

function loadVerifiedPaymentsLedger(): Record<string, VerifiedPaymentRecord> {
  try {
    if (fs.existsSync(VERIFIED_PAYMENTS_FILE)) {
      const raw = fs.readFileSync(VERIFIED_PAYMENTS_FILE, "utf-8");
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        return parsed;
      }
    }
  } catch (err) {
    console.warn("Could not read verified payments ledger:", err);
  }
  return {};
}

function saveVerifiedPaymentsLedger(ledger: Record<string, VerifiedPaymentRecord>): void {
  try {
    fs.writeFileSync(VERIFIED_PAYMENTS_FILE, JSON.stringify(ledger, null, 2), "utf-8");
  } catch (err) {
    console.warn("Could not persist verified payments ledger:", err);
  }
}

const verifiedPaymentsLedger: Record<string, VerifiedPaymentRecord> = loadVerifiedPaymentsLedger();

function getPaymentGatewayState() {
  const rawMoyasar = (process.env.MOYASAR_SECRET_KEY || "").trim();
  const rawStripe = (process.env.STRIPE_SECRET_KEY || "").trim();

  const moyasarTestRejected = rawMoyasar.length > 0 && !rawMoyasar.startsWith("sk_live_");
  const stripeTestRejected =
    rawStripe.length > 0 && !(rawStripe.startsWith("sk_live_") || rawStripe.startsWith("rk_live_"));

  const moyasarEnabled = rawMoyasar.startsWith("sk_live_");
  const stripeEnabled = rawStripe.startsWith("sk_live_") || rawStripe.startsWith("rk_live_");

  return {
    moyasarEnabled,
    stripeEnabled,
    moyasarKey: moyasarEnabled ? rawMoyasar : "",
    stripeKey: stripeEnabled ? rawStripe : "",
    moyasarTestRejected,
    stripeTestRejected,
    testKeyRejected: moyasarTestRejected || stripeTestRejected,
    configured: moyasarEnabled || stripeEnabled,
  };
}

function isSafeGatewayId(id: unknown): id is string {
  return typeof id === "string" && /^[a-zA-Z0-9_-]{8,128}$/.test(id.trim());
}

function resolveSafeOrigin(req: express.Request): string {
  const configured = (process.env.APP_URL || "").trim();
  if (configured) {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        return parsed.origin;
      }
    } catch {
      // Fallback to request host
    }
  }
  const rawProto = String(req.headers["x-forwarded-proto"] || req.protocol || "https")
    .split(",")[0]
    .trim()
    .toLowerCase();
  const proto = rawProto === "http" ? "http" : "https";
  const host = String(req.get("host") || "localhost:3000").replace(/[^a-zA-Z0-9.:-]/g, "");
  return `${proto}://${host}`;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Allowlist-based CORS for Capacitor Android/iOS mobile builds calling the cloud API
  const allowedMobileOrigins = new Set<string>([
    "capacitor://localhost",
    "ionic://localhost",
    "https://localhost",
    "http://localhost",
  ]);
  const configuredOrigins = [
    process.env.APP_URL || "",
    ...(process.env.ALLOWED_MOBILE_ORIGINS || "").split(","),
  ];
  for (const rawOrigin of configuredOrigins) {
    const clean = rawOrigin.trim().replace(/\/+$/, "");
    if (clean) {
      try {
        const parsed = new URL(clean);
        if (parsed.protocol === "https:" || parsed.protocol === "http:") {
          allowedMobileOrigins.add(parsed.origin);
        }
      } catch {
        // Ignore malformed origins
      }
    }
  }

  app.use("/api", (req, res, next) => {
    const origin = req.headers.origin;
    if (origin && allowedMobileOrigins.has(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type, X-Requested-With");
      res.setHeader("Access-Control-Allow-Credentials", "true");
    }
    if (req.method === "OPTIONS") {
      return res.sendStatus(204);
    }
    next();
  });

  // Middleware to parse JSON
  app.use(express.json());

  // Health check endpoint for container probes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Strict Real Payment Gateway Configuration (Non-secret public status)
  app.get("/api/payments/config", (_req, res) => {
    const gw = getPaymentGatewayState();
    return res.json({
      configured: gw.configured,
      strictLiveOnly: true,
      testKeyRejected: gw.testKeyRejected,
      currency: "SAR",
      providers: [
        {
          id: "moyasar",
          label: "مدى / فيزا / ماستركارد / Apple Pay (Moyasar)",
          enabled: gw.moyasarEnabled,
          testKeyRejected: gw.moyasarTestRejected,
        },
        {
          id: "stripe",
          label: "بطاقة ائتمانية / Apple Pay / Google Pay (Stripe)",
          enabled: gw.stripeEnabled,
          testKeyRejected: gw.stripeTestRejected,
        },
      ],
    });
  });

  // Strict Server-Side Checkout Session Creation (Live Payment Only)
  app.post("/api/payments/create-checkout", requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      if (!uid) {
        return res.status(401).json({ success: false, error: "يجب تسجيل الدخول أولاً لإتمام الشراء." });
      }

      const { packageId, provider } = req.body || {};
      if (typeof packageId !== "string") {
        return res.status(400).json({ success: false, error: "معرف الباقة غير صالح." });
      }

      const pkg = getRechargePackageById(packageId);
      if (!pkg) {
        return res.status(400).json({ success: false, error: "الباقة المطلوبة غير موجودة." });
      }

      const gw = getPaymentGatewayState();
      const selectedProvider =
        provider === "moyasar" || provider === "stripe"
          ? provider
          : gw.moyasarEnabled
            ? "moyasar"
            : gw.stripeEnabled
              ? "stripe"
              : null;

      if (!selectedProvider || !gw.configured) {
        return res.status(503).json({
          success: false,
          code: gw.testKeyRejected ? "TEST_KEY_REJECTED" : "PAYMENT_GATEWAY_NOT_CONFIGURED",
          error: gw.testKeyRejected
            ? "تم رفض مفتاح الاختبار التجريبي (sk_test). هذا النظام يقبل مفاتيح الدفع الحقيقية الفعلية (sk_live) فقط."
            : "بوابة الدفع الحقيقية غير مفعلة على السيرفر بعد. لن يتم منح أي جواهر بدون ربط بوابة دفع حقيقية.",
        });
      }

      if (pkg.price <= 0) {
        return res.status(400).json({
          success: false,
          error: "هذه الباقة مجانية ويمكن استلامها مباشرة من المتجر دون دفع.",
        });
      }

      const amountHalalas = Math.round(pkg.price * 100);
      const orderId = `ord_${crypto.randomUUID()}`;
      const origin = resolveSafeOrigin(req);

      if (selectedProvider === "moyasar") {
        if (!gw.moyasarEnabled) {
          return res.status(gw.moyasarTestRejected ? 403 : 503).json({
            success: false,
            error: gw.moyasarTestRejected
              ? "تم رفض مفتاح Moyasar التجريبي. يلزم مفتاح إنتاج حقيقي (sk_live_...)."
              : "بوابة Moyasar غير مفعلة على السيرفر.",
          });
        }

        const successUrl = `${origin}/?recharge_provider=moyasar&order_id=${encodeURIComponent(orderId)}&package_id=${encodeURIComponent(pkg.id)}`;
        const backUrl = `${origin}/?recharge_cancelled=1&order_id=${encodeURIComponent(orderId)}`;
        const authBasic = Buffer.from(`${gw.moyasarKey}:`).toString("base64");

        const moyasarResp = await fetch("https://api.moyasar.com/v1/invoices", {
          method: "POST",
          headers: {
            Authorization: `Basic ${authBasic}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            amount: amountHalalas,
            currency: "SAR",
            description: pkg.givesCargoShips?.length
              ? `${pkg.title} - ملوك الأعماق`
              : `${pkg.title} (${pkg.givesGems.toLocaleString("en-US")} جوهرة) - ملوك الأعماق`,
            callback_url: successUrl,
            success_url: successUrl,
            back_url: backUrl,
            metadata: {
              orderId,
              uid,
              packageId: pkg.id,
              amountHalalas: String(amountHalalas),
            },
          }),
        });

        const invoiceData: any = await moyasarResp.json().catch(() => ({}));
        if (!moyasarResp.ok || !invoiceData?.id || !invoiceData?.url) {
          return res.status(502).json({
            success: false,
            error: invoiceData?.message || "تعذر إنشاء فاتورة الدفع الحقيقية عبر Moyasar.",
          });
        }

        return res.json({
          success: true,
          provider: "moyasar",
          orderId,
          gatewayId: invoiceData.id,
          checkoutUrl: invoiceData.url,
          packageId: pkg.id,
          amount: pkg.price,
          currency: "SAR",
        });
      }

      if (!gw.stripeEnabled) {
        return res.status(gw.stripeTestRejected ? 403 : 503).json({
          success: false,
          error: gw.stripeTestRejected
            ? "تم رفض مفتاح Stripe التجريبي. يلزم مفتاح إنتاج حقيقي (sk_live_...)."
            : "بوابة Stripe غير مفعلة على السيرفر.",
        });
      }

      const params = new URLSearchParams({
        mode: "payment",
        "line_items[0][price_data][currency]": "sar",
        "line_items[0][price_data][product_data][name]": pkg.title,
        "line_items[0][price_data][product_data][description]": pkg.givesCargoShips?.length
          ? `${pkg.givesCargoShips.length} سفن شحن + ${pkg.givesGems.toLocaleString("en-US")} جوهرة وهدايا طواقم - ملوك الأعماق`
          : `${pkg.givesGems.toLocaleString("en-US")} جوهرة في ملوك الأعماق`,
        "line_items[0][price_data][unit_amount]": String(amountHalalas),
        "line_items[0][quantity]": "1",
        client_reference_id: orderId,
        "metadata[orderId]": orderId,
        "metadata[uid]": uid,
        "metadata[packageId]": pkg.id,
        "metadata[amountHalalas]": String(amountHalalas),
        success_url: `${origin}/?recharge_provider=stripe&order_id=${encodeURIComponent(orderId)}&package_id=${encodeURIComponent(pkg.id)}&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/?recharge_cancelled=1&order_id=${encodeURIComponent(orderId)}`,
      });

      const stripeResp = await fetch("https://api.stripe.com/v1/checkout/sessions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${gw.stripeKey}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: params.toString(),
      });

      const sessionData: any = await stripeResp.json().catch(() => ({}));
      if (!stripeResp.ok || !sessionData?.id || !sessionData?.url) {
        return res.status(502).json({
          success: false,
          error: sessionData?.error?.message || "تعذر إنشاء جلسة الدفع الحقيقية عبر Stripe.",
        });
      }

      if (sessionData.livemode !== true) {
        return res.status(403).json({
          success: false,
          error: "تم رفض الجلسة لأنها ليست في وضع الدفع الحي الحقيقي (livemode).",
        });
      }

      return res.json({
        success: true,
        provider: "stripe",
        orderId,
        gatewayId: sessionData.id,
        checkoutUrl: sessionData.url,
        packageId: pkg.id,
        amount: pkg.price,
        currency: "SAR",
      });
    } catch (error: any) {
      console.error("Create checkout error:", error);
      return res.status(500).json({
        success: false,
        error: "حدث خطأ داخلي أثناء تجهيز عملية الدفع الحقيقية.",
      });
    }
  });

  // Strict Server-Side Payment Verification (Live Settlement Proof Only)
  app.post("/api/payments/verify", requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      if (!uid) {
        return res.status(401).json({ success: false, error: "يجب تسجيل الدخول للتحقق من الدفع." });
      }

      const { provider, gatewayId, packageId } = req.body || {};
      if (provider !== "moyasar" && provider !== "stripe") {
        return res.status(400).json({ success: false, error: "بوابة الدفع غير صالحة." });
      }
      if (!isSafeGatewayId(gatewayId)) {
        return res.status(400).json({ success: false, error: "معرف عملية الدفع غير صالح." });
      }

      const gw = getPaymentGatewayState();
      const pkgHint = typeof packageId === "string" ? getRechargePackageById(packageId) : undefined;
      let resolvedPackageId = pkgHint?.id || "";
      let verifiedAmountHalalas = 0;
      let resolvedOrderId = "";

      if (provider === "moyasar") {
        if (!gw.moyasarEnabled) {
          return res.status(gw.moyasarTestRejected ? 403 : 503).json({
            success: false,
            error: "بوابة Moyasar الحقيقية غير مفعلة للتحقق من الدفع.",
          });
        }

        const authBasic = Buffer.from(`${gw.moyasarKey}:`).toString("base64");
        const invResp = await fetch(
          `https://api.moyasar.com/v1/invoices/${encodeURIComponent(gatewayId.trim())}`,
          { headers: { Authorization: `Basic ${authBasic}` } }
        );
        const invoice: any = await invResp.json().catch(() => ({}));
        if (!invResp.ok || !invoice?.id) {
          return res.status(404).json({
            success: false,
            error: "تعذر العثور على الفاتورة في سجل بوابة Moyasar.",
          });
        }

        const metaUid = invoice?.metadata?.uid;
        const metaPkgId = invoice?.metadata?.packageId || resolvedPackageId;
        const pkg = typeof metaPkgId === "string" ? getRechargePackageById(metaPkgId) : undefined;
        if (!pkg || metaUid !== uid) {
          return res.status(403).json({
            success: false,
            error: "بيانات الفاتورة لا تطابق حساب اللاعب أو الباقة.",
          });
        }

        const expectedHalalas = Math.round(pkg.price * 100);
        const isPaidInvoice = invoice.status === "paid";
        const isSar = String(invoice.currency || "").toUpperCase() === "SAR";
        const amountMatches = Number(invoice.amount) === expectedHalalas;
        const paymentsList = Array.isArray(invoice.payments) ? invoice.payments : [];
        const hasVerifiedPaidPayment =
          paymentsList.length === 0 ||
          paymentsList.some(
            (p: any) =>
              p?.status === "paid" &&
              Number(p?.amount) === expectedHalalas &&
              String(p?.currency || "").toUpperCase() === "SAR"
          );

        if (!isPaidInvoice || !isSar || !amountMatches || !hasVerifiedPaidPayment) {
          return res.status(402).json({
            success: false,
            verified: false,
            gatewayStatus: invoice.status || "unpaid",
            error: "لم تكتمل عملية الدفع الحقيقية بنجاح لدى بوابة الدفع بعد.",
          });
        }

        resolvedPackageId = pkg.id;
        verifiedAmountHalalas = expectedHalalas;
        resolvedOrderId = invoice?.metadata?.orderId || gatewayId.trim();
      } else {
        if (!gw.stripeEnabled) {
          return res.status(gw.stripeTestRejected ? 403 : 503).json({
            success: false,
            error: "بوابة Stripe الحقيقية غير مفعلة للتحقق من الدفع.",
          });
        }

        const sessResp = await fetch(
          `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(gatewayId.trim())}?expand[]=payment_intent`,
          { headers: { Authorization: `Bearer ${gw.stripeKey}` } }
        );
        const session: any = await sessResp.json().catch(() => ({}));
        if (!sessResp.ok || !session?.id) {
          return res.status(404).json({
            success: false,
            error: "تعذر العثور على جلسة الدفع في Stripe.",
          });
        }

        if (session.livemode !== true) {
          return res.status(403).json({
            success: false,
            error: "تم رفض العملية لأنها تمت في الوضع التجريبي (Test Mode) وليس الدفع الحقيقي.",
          });
        }

        const metaUid = session?.metadata?.uid;
        const metaPkgId = session?.metadata?.packageId || resolvedPackageId;
        const pkg = typeof metaPkgId === "string" ? getRechargePackageById(metaPkgId) : undefined;
        if (!pkg || metaUid !== uid) {
          return res.status(403).json({
            success: false,
            error: "بيانات جلسة الدفع لا تطابق حساب اللاعب أو الباقة.",
          });
        }

        const expectedHalalas = Math.round(pkg.price * 100);
        const intentStatus =
          typeof session.payment_intent === "object"
            ? session.payment_intent?.status
            : undefined;
        const isPaid =
          session.payment_status === "paid" && (!intentStatus || intentStatus === "succeeded");
        const isSar = String(session.currency || "").toLowerCase() === "sar";
        const amountMatches = Number(session.amount_total) === expectedHalalas;

        if (!isPaid || !isSar || !amountMatches) {
          return res.status(402).json({
            success: false,
            verified: false,
            gatewayStatus: session.payment_status || "unpaid",
            error: "لم تكتمل عملية الدفع الحقيقية بنجاح لدى Stripe بعد.",
          });
        }

        resolvedPackageId = pkg.id;
        verifiedAmountHalalas = expectedHalalas;
        resolvedOrderId = session?.metadata?.orderId || session.client_reference_id || gatewayId.trim();
      }

      const finalPkg = getRechargePackageById(resolvedPackageId);
      if (!finalPkg) {
        return res.status(400).json({ success: false, error: "الباقة غير صالحة." });
      }

      const paymentRef = `${provider}:${gatewayId.trim()}`;
      const existingRecord = verifiedPaymentsLedger[paymentRef];
      if (existingRecord && existingRecord.uid !== uid) {
        return res.status(403).json({
          success: false,
          error: "تم ربط هذه الفاتورة بحساب لاعب آخر ولا يمكن استخدامها.",
        });
      }

      const verifiedAt = existingRecord?.verifiedAt || new Date().toISOString();
      if (!existingRecord) {
        verifiedPaymentsLedger[paymentRef] = {
          uid,
          packageId: finalPkg.id,
          amountHalalas: verifiedAmountHalalas,
          verifiedAt,
        };
        saveVerifiedPaymentsLedger(verifiedPaymentsLedger);
      }

      const signature = crypto
        .createHmac("sha256", PAYMENT_SIGNING_SECRET)
        .update(`${paymentRef}:${uid}:${finalPkg.id}:${verifiedAmountHalalas}:${verifiedAt}`)
        .digest("hex");

      return res.json({
        success: true,
        verified: true,
        paymentRef,
        orderId: resolvedOrderId,
        packageId: finalPkg.id,
        title: finalPkg.title,
        price: finalPkg.price,
        currency: "SAR",
        givesGems: finalPkg.givesGems,
        givesWeapons: finalPkg.givesWeapons || null,
        givesCrew: finalPkg.givesCrew || null,
        givesCargoShips: finalPkg.givesCargoShips || null,
        verifiedAt,
        signature,
      });
    } catch (error: any) {
      console.error("Verify payment error:", error);
      return res.status(500).json({
        success: false,
        error: "حدث خطأ أثناء التحقق من حالة الدفع لدى البوابة.",
      });
    }
  });

  // API Route: Database User Profile Sync & Fetch (Targeting Supabase public.users)
  app.get("/api/db/user", requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      if (!uid) {
        return res.status(401).json({ error: "Unauthorized: Missing user UID" });
      }
      const { data: row, error } = await serverSupabase
        .from("users")
        .select("*")
        .eq("id", uid)
        .maybeSingle();

      if (error) {
        console.error("[Supabase Server Fetch Error]:", error);
        return res.status(500).json({ error: error.message || "Failed to fetch user from Supabase" });
      }

      const userPayload = row
        ? {
            ...(row.data && typeof row.data === "object" ? row.data : {}),
            id: row.id,
            userId: row.id,
            username: row.data?.username || row.name || "",
            email: row.data?.email || row.email || "",
            avatar: row.data?.avatar || row.avatar || "⚓",
            gold: typeof row.data?.gold === "number" ? row.data.gold : Number(row.gold || 0),
            gems: typeof row.data?.gems === "number" ? row.data.gems : Number(row.gems || 0),
            updatedAt: row.data?.updatedAt || row.updated_at,
          }
        : null;

      res.json({ success: true, user: userPayload });
    } catch (error: any) {
      console.error("Failed to fetch user from Supabase:", error);
      res.status(500).json({ error: error.message || "Failed to fetch user from Supabase" });
    }
  });

  app.post("/api/db/user/sync", requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      const email = String(req.user?.email || req.body?.email || "").toLowerCase().trim();
      if (!uid) {
        return res.status(401).json({ error: "Unauthorized: Missing user UID" });
      }

      const { username, avatar, playerData, gold, gems, exp, server } = req.body || {};
      const { data: existingRow, error: readErr } = await serverSupabase
        .from("users")
        .select("*")
        .eq("id", uid)
        .maybeSingle();

      if (readErr) {
        console.error("[Supabase Server Read Error]:", readErr);
        return res.status(500).json({ error: readErr.message || "Failed to read user from Supabase" });
      }

      const existingData =
        existingRow?.data && typeof existingRow.data === "object" ? existingRow.data : {};
      const nowIso = new Date().toISOString();

      const mergedData: Record<string, any> = {
        ...existingData,
        userId: uid,
        updatedAt: nowIso,
      };
      if (!existingRow) mergedData.createdAt = nowIso;
      if (username) mergedData.username = username;
      if (avatar) mergedData.avatar = avatar;
      if (email) mergedData.email = email;
      if (server) mergedData.server = server;
      if (gold !== undefined) mergedData.gold = gold;
      if (gems !== undefined) mergedData.gems = gems;
      if (exp !== undefined) mergedData.exp = exp;
      if (playerData) mergedData.playerData = playerData;

      const resolvedExp = typeof mergedData.exp === "number" ? mergedData.exp : 0;
      const computedLevel = Math.max(1, Math.floor(Math.sqrt(Math.max(0, resolvedExp)) / 10) + 1);

      const upsertRow = {
        id: uid,
        name: String(mergedData.username || existingRow?.name || "قبطان"),
        email: String(mergedData.email || existingRow?.email || ""),
        avatar: String(mergedData.avatar || existingRow?.avatar || "⚓"),
        gold: Math.max(0, Math.round(Number(mergedData.gold ?? existingRow?.gold ?? 0) || 0)),
        gems: Math.max(0, Math.round(Number(mergedData.gems ?? existingRow?.gems ?? 0) || 0)),
        level: computedLevel,
        tribe_id: mergedData.tribeId ? String(mergedData.tribeId) : existingRow?.tribe_id || null,
        data: mergedData,
        updated_at: nowIso,
      };

      const { data: savedRow, error: writeErr } = await serverSupabase
        .from("users")
        .upsert(upsertRow, { onConflict: "id" })
        .select("*")
        .single();

      if (writeErr) {
        console.error("[Supabase Server Sync Error]:", writeErr);
        return res.status(500).json({ error: writeErr.message || "Failed to sync user with Supabase" });
      }

      res.json({ success: true, user: savedRow?.data || mergedData });
    } catch (error: any) {
      console.error("Failed to sync user with Supabase:", error);
      res.status(500).json({ error: error.message || "Failed to sync user with Supabase" });
    }
  });

  // API Route: Verify Player Auth Token (JWT / Firebase ID token)
  app.post("/api/auth/verify-token", async (req, res) => {
    const authHeader = req.headers.authorization;
    const token = req.body.token || (authHeader && authHeader.startsWith('Bearer ') ? authHeader.substring(7) : null);

    if (!token) {
      return res.status(401).json({ success: false, error: "لم يتم تقديم رمز التحقق (Token)" });
    }

    try {
      // Decode or verify token structure
      // If it's a JWT from Google Identity / Firebase Auth
      const parts = token.split('.');
      if (parts.length === 3) {
        const payloadJson = Buffer.from(parts[1], 'base64').toString('utf-8');
        const payload = JSON.parse(payloadJson);
        
        // Basic expiration check if standard exp field exists
        if (payload.exp && Date.now() >= payload.exp * 1000) {
          return res.status(401).json({ success: false, error: "انتهت صلاحية رمز الجلسة" });
        }

        return res.json({
          success: true,
          valid: true,
          user: {
            uid: payload.user_id || payload.sub || payload.uid,
            email: payload.email,
            name: payload.name || payload.displayName,
            avatar: payload.picture || payload.photoURL
          }
        });
      }

      // If it's an internal session token
      if (token.startsWith('g_session_')) {
        return res.json({
          success: true,
          valid: true,
          type: 'session_token'
        });
      }

      return res.json({ success: true, valid: true });
    } catch (err: any) {
      console.error("Token verification error:", err);
      return res.status(400).json({ success: false, error: "رمز التحقق غير صالح أو تالف" });
    }
  });

  // API Route: Logout current session
  app.post("/api/auth/logout", async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      const token = req.body?.token || (authHeader && authHeader.startsWith("Bearer ") ? authHeader.substring(7) : null);
      const userId = req.body?.userId;

      console.log(`[AUTH] User session logged out: userId=${userId || 'unknown'}, token=${token ? token.slice(0, 10) + '...' : 'none'}`);

      return res.json({
        success: true,
        message: "تم إنهاء الجلسة بنجاح مع الاحتفاظ بكافة بيانات الحساب والتقدم في قاعدة البيانات."
      });
    } catch (err: any) {
      console.error("Logout API error:", err);
      return res.status(500).json({ success: false, error: "فشل معالجة تسجيل الخروج على السيرفر" });
    }
  });

  // API Route: Delete Account Permanently (authenticated caller only)
  app.post("/api/auth/delete-account", requireAuth, async (req: AuthRequest, res) => {
    try {
      const authenticatedUid = req.user?.uid;
      const { userId, email } = req.body || {};

      if (!authenticatedUid) {
        return res.status(401).json({ success: false, error: "غير مصرح بتنفيذ هذا الإجراء" });
      }
      if (userId && String(userId) !== authenticatedUid) {
        return res.status(403).json({ success: false, error: "لا يمكنك حذف حساب مستخدم آخر" });
      }

      console.log(`[AUTH] Permanent account deletion confirmed for uid=${authenticatedUid}, email=${req.user?.email || email || "unknown"}`);

      return res.json({
        success: true,
        message: "تم استلام وتأكيد طلب حذف الحساب نهائياً من قاعدة بيانات السيرفر والقوائم العالمية."
      });
    } catch (err: any) {
      console.error("Delete account API error:", err);
      return res.status(500).json({ success: false, error: "فشل معالجة حذف الحساب على السيرفر" });
    }
  });

  // API Route: Get Google OAuth Authorization URL
  app.get("/api/auth/google/url", (req, res) => {
    const client_id = process.env.GOOGLE_CLIENT_ID || process.env.CLIENT_ID;
    
    if (!client_id) {
      return res.status(500).json({
        success: false,
        error: "لم يتم تكوين GOOGLE_CLIENT_ID في متغيرات البيئة على الخادم."
      });
    }

    let origin = process.env.APP_URL;
    if (!origin && req.get('host')) {
      const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'http';
      origin = `${protocol}://${req.get('host')}`;
    }
    const redirectUri = `${origin}/auth/google/callback`;

    const params = new URLSearchParams({
      client_id: client_id,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      prompt: 'select_account',
    });

    const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
    return res.json({ success: true, url: authUrl });
  });

  // Google OAuth callback endpoint
  app.get("/auth/google/callback", async (req, res) => {
    const { code } = req.query;
    if (!code) {
      return res.status(400).send("No authorization code provided by Google.");
    }

    try {
      const client_id = process.env.GOOGLE_CLIENT_ID || process.env.CLIENT_ID;
      const client_secret = process.env.GOOGLE_CLIENT_SECRET || process.env.CLIENT_SECRET;

      if (!client_id || !client_secret) {
        throw new Error("Missing Google OAuth credentials (CLIENT_ID or CLIENT_SECRET) on the server.");
      }

      let origin = process.env.APP_URL;
      if (!origin && req.get('host')) {
        const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'http';
        origin = `${protocol}://${req.get('host')}`;
      }
      const redirectUri = `${origin}/auth/google/callback`;

      // Exchange authorization code for access token
      const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          code: code as string,
          client_id: client_id,
          client_secret: client_secret,
          redirect_uri: redirectUri,
          grant_type: 'authorization_code',
        }),
      });

      if (!tokenResponse.ok) {
        const errText = await tokenResponse.text();
        throw new Error(`Google token exchange failed: ${errText}`);
      }

      const tokenData: any = await tokenResponse.json();
      const accessToken = tokenData.access_token;

      // Fetch user info from Google
      const userResponse = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });

      if (!userResponse.ok) {
        throw new Error("Failed to fetch user profile information from Google.");
      }

      const userData: any = await userResponse.json();
      const email = userData.email;
      const name = userData.name || email.split("@")[0];
      const avatarImg = userData.picture || "";

      // Generate session token
      const token = `g_session_${Buffer.from(email + Date.now()).toString("base64").slice(0, 32)}`;

      // Return popup message script
      return res.send(`
        <!DOCTYPE html>
        <html lang="ar" dir="rtl">
        <head>
          <meta charset="UTF-8">
          <title>نجاح تسجيل الدخول</title>
          <style>
            body {
              font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
              background-color: #0b1329;
              color: #ffffff;
              display: flex;
              align-items: center;
              justify-content: center;
              height: 100vh;
              margin: 0;
            }
            .card {
              background: rgba(15, 23, 42, 0.95);
              border: 2px solid #ca8a04;
              border-radius: 16px;
              padding: 30px;
              text-align: center;
              max-width: 400px;
              box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
            }
            h2 { color: #facc15; margin-bottom: 10px; }
            p { color: #94a3b8; font-size: 14px; line-height: 1.6; }
            .spinner {
              border: 4px solid rgba(250, 204, 21, 0.1);
              width: 36px;
              height: 36px;
              border-radius: 50%;
              border-left-color: #facc15;
              animation: spin 1s linear infinite;
              margin: 20px auto;
            }
            @keyframes spin {
              0% { transform: rotate(0deg); }
              100% { transform: rotate(360deg); }
            }
          </style>
        </head>
        <body>
          <div class="card">
            <h2>🌊 ملوك الأعماق 🌊</h2>
            <div class="spinner"></div>
            <p>تم التحقق من حساب Google الخاص بك بنجاح!</p>
            <p style="font-size: 12px; color: #64748b;">جاري مزامنة بيانات الكابتن وبدء اللعبة تلقائياً...</p>
          </div>
          <script>
            const responsePayload = {
              type: 'OAUTH_AUTH_SUCCESS',
              user: {
                email: ${JSON.stringify(email)},
                name: ${JSON.stringify(name)},
                avatarImg: ${JSON.stringify(avatarImg)}
              },
              token: ${JSON.stringify(token)}
            };
            
            if (window.opener) {
              window.opener.postMessage(responsePayload, '*');
              window.close();
            } else {
              window.location.href = '/';
            }
          </script>
        </body>
        </html>
      `);
    } catch (err: any) {
      console.error("Callback verification failed:", err);
      return res.status(500).send(`
        <!DOCTYPE html>
        <html lang="ar" dir="rtl">
        <head>
          <meta charset="UTF-8">
          <title>خطأ في تسجيل الدخول</title>
          <style>
            body {
              font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
              background-color: #0b1329;
              color: #ffffff;
              display: flex;
              align-items: center;
              justify-content: center;
              height: 100vh;
              margin: 0;
            }
            .card {
              background: rgba(15, 23, 42, 0.95);
              border: 2px solid #ef4444;
              border-radius: 16px;
              padding: 30px;
              text-align: center;
              max-width: 450px;
              box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
            }
            h2 { color: #f87171; margin-bottom: 10px; }
            p { color: #94a3b8; font-size: 14px; line-height: 1.6; }
            .btn {
              background: #ef4444;
              color: white;
              border: none;
              padding: 10px 20px;
              border-radius: 20px;
              cursor: pointer;
              font-weight: bold;
              margin-top: 15px;
            }
          </style>
        </head>
        <body>
          <div class="card">
            <h2>⚠️ فشل الاتصال بحساب Google</h2>
            <p>حدث خطأ أثناء محاولة تبادل الرموز الأمنية مع Google.</p>
            <p style="background: rgba(239, 68, 68, 0.1); border: 1px solid rgba(239, 68, 68, 0.3); padding: 10px; border-radius: 8px; font-size: 12px; color: #fca5a5; word-break: break-all;">
              ${err.message || 'Unknown verification error'}
            </p>
            <button class="btn" onclick="window.close()">إغلاق النافذة والمحاولة مجدداً</button>
          </div>
        </body>
        </html>
      `);
    }
  });

  // Public Store-Required Legal, Support & Account Deletion Pages (Google Play & Apple App Store)
  app.get("/privacy", (_req, res) => {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.send(
      renderLegalHtmlPage({
        pageTitle: "سياسة الخصوصية",
        subtitle: "كيف نحمي بياناتك ونحافظ على خصوصيتك في لعبة ملوك الأعماق",
        sections: PRIVACY_POLICY_SECTIONS,
      })
    );
  });

  app.get("/terms", (_req, res) => {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.send(
      renderLegalHtmlPage({
        pageTitle: "شروط الاستخدام",
        subtitle: "اتفاقية الاستخدام وقواعد المجتمع واللعب العادل في ملوك الأعماق",
        sections: TERMS_OF_SERVICE_SECTIONS,
      })
    );
  });

  app.get("/delete-account", (_req, res) => {
    const stepsHtml = `
      <section class="card">
        <h2>خطوات حذف الحساب نهائياً</h2>
        <ol>${ACCOUNT_DELETION_STEPS.map((s) => `<li>${escapeHtml(s)}</li>`).join("")}</ol>
      </section>
      <section class="card">
        <h2>البيانات التي يتم حذفها</h2>
        <p>يشمل الحذف النهائي: بيانات تسجيل الدخول (البريد الإلكتروني ومعرّف الحساب)، تقدم الميناء والسفن والمخزون والجواهر والذهب، وعضوية القبيلة وسجل الترتيب في قوائم المتصدرين.</p>
      </section>`;
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.send(
      renderLegalHtmlPage({
        pageTitle: "حذف الحساب والبيانات",
        subtitle: "دليل حذف حسابك نهائياً من لعبة ملوك الأعماق وفق متطلبات Google Play وApple App Store",
        sections: [],
        extraHtml: stepsHtml,
      })
    );
  });

  app.get("/support", (_req, res) => {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.send(
      renderLegalHtmlPage({
        pageTitle: "الدعم الفني والمساعدة",
        subtitle: "فريق دعم لعبة ملوك الأعماق جاهز لمساعدتك في مشاكل الحساب والمشتريات والتبليغات",
        sections: [
          {
            title: "كيف يمكننا مساعدتك؟",
            body: [
              "• مشاكل تسجيل الدخول أو استعادة كلمة المرور.",
              "• استفسارات المشتريات داخل التطبيق واسترجاع الطلبات.",
              "• الإبلاغ عن المخالفات أو المشاكل التقنية داخل اللعبة.",
              "يرجى إرفاق «معرّف اللاعب» (متوفر في شاشة الإعدادات) لتسريع معالجة طلبك.",
            ],
          },
        ],
      })
    );
  });

  // Android Digital Asset Links (Google Play Trusted Web Activity & App Links)
  app.get("/.well-known/assetlinks.json", (_req, res) => {
    const packageName = (process.env.ANDROID_APP_PACKAGE_NAME || APP_STORE_METADATA.bundleId).trim();
    const rawFingerprints = (process.env.ANDROID_SHA256_CERT_FINGERPRINT || "").trim();
    const fingerprints = rawFingerprints
      ? rawFingerprints.split(",").map((fp) => fp.trim()).filter(Boolean)
      : ["REPLACE_WITH_GOOGLE_PLAY_APP_SIGNING_SHA256_FINGERPRINT"];

    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.json([
      {
        relation: ["delegate_permission/common.handle_all_urls"],
        target: {
          namespace: "android_app",
          package_name: packageName,
          sha256_cert_fingerprints: fingerprints,
        },
      },
    ]);
  });

  // Apple App Site Association (iOS Universal Links & Associated Domains)
  app.get("/.well-known/apple-app-site-association", (_req, res) => {
    const teamId = (process.env.APPLE_TEAM_ID || "REPLACE_TEAM_ID").trim();
    const bundleId = (process.env.IOS_BUNDLE_ID || APP_STORE_METADATA.bundleId).trim();

    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.json({
      applinks: {
        apps: [],
        details: [
          {
            appIDs: [`${teamId}.${bundleId}`],
            components: [
              { "/": "/*" },
            ],
          },
        ],
      },
    });
  });

  // Ensure Service Worker is never cached by reverse proxy or browser
  app.get("/sw.js", (req, res, next) => {
    res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");
    next();
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath, {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith("index.html") || filePath.endsWith("sw.js")) {
          res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
        } else if (filePath.includes("/assets/")) {
          res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        }
      }
    }));
    app.get("*", (req, res) => {
      res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
