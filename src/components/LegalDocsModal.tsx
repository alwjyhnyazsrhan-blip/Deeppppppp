import React, { useState } from 'react';
import { BookOpen, FileText, HelpCircle, Scale, ShieldCheck, X } from 'lucide-react';
import {
  ACCOUNT_DELETION_STEPS,
  APP_STORE_METADATA,
  OPEN_SOURCE_LICENSES,
  PRIVACY_POLICY_SECTIONS,
  TERMS_OF_SERVICE_SECTIONS,
} from '../data/legalContent';

export type LegalDocTab = 'privacy' | 'terms' | 'support' | 'licenses';

interface LegalDocsModalProps {
  initialTab: LegalDocTab;
  onClose: () => void;
}

const TABS: Array<{ id: LegalDocTab; label: string; icon: React.ReactNode }> = [
  { id: 'privacy', label: 'الخصوصية', icon: <ShieldCheck size={28} strokeWidth={2.4} /> },
  { id: 'terms', label: 'الشروط', icon: <FileText size={28} strokeWidth={2.4} /> },
  { id: 'support', label: 'الدعم والحذف', icon: <HelpCircle size={28} strokeWidth={2.4} /> },
  { id: 'licenses', label: 'التراخيص', icon: <Scale size={28} strokeWidth={2.4} /> },
];

export const LegalDocsModal: React.FC<LegalDocsModalProps> = ({ initialTab, onClose }) => {
  const [activeTab, setActiveTab] = useState<LegalDocTab>(initialTab);

  return (
    <div
      dir="rtl"
      onClick={onClose}
      className="fixed inset-0 z-[100020] flex items-center justify-center bg-black/80 p-6 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[86vh] w-full max-w-[880px] flex-col overflow-hidden rounded-[34px] border-[4px] border-[#EAB84B] bg-[#061C3A] text-white shadow-[0_24px_60px_rgba(0,0,0,0.92)]"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b-[3px] border-[#D9A73E]/50 bg-[#04142B] px-7 py-5">
          <div className="flex items-center gap-4">
            <div className="flex h-[68px] w-[68px] shrink-0 items-center justify-center rounded-[20px] border-[2.5px] border-[#FACC15] bg-[#0B2D57] text-[#FDE047]">
              <BookOpen size={36} strokeWidth={2.4} />
            </div>
            <div>
              <h3 className="m-0 text-[36px] font-black text-[#FDE047]">
                المستندات القانونية والدعم
              </h3>
              <div className="mt-0.5 text-[22px] font-bold text-[#93C5FD]">
                {APP_STORE_METADATA.appName} • الإصدار {APP_STORE_METADATA.appVersion} • آخر تحديث {APP_STORE_METADATA.lastUpdated}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="flex h-[66px] w-[66px] shrink-0 items-center justify-center rounded-full border-[3px] border-[#D9A73E] bg-[#0B2A52] text-[#FDE047] transition-all hover:bg-[#12396B] active:scale-95 cursor-pointer"
          >
            <X size={34} strokeWidth={3} />
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-4 gap-3 border-b-[2px] border-[#D9A73E]/30 bg-[#051833] px-6 py-4">
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center justify-center gap-2 rounded-[18px] border-[2.5px] px-3 py-3 text-[25px] font-black transition-all cursor-pointer ${
                  isActive
                    ? 'border-[#FEF08A] bg-gradient-to-b from-[#FACC15] to-[#CA8A04] text-[#1E1202] shadow-md'
                    : 'border-[#D9A73E]/45 bg-[#0B2A52] text-[#E2F0FF] hover:bg-[#12396B]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-7 py-6 space-y-5">
          {activeTab === 'privacy' &&
            PRIVACY_POLICY_SECTIONS.map((sec) => (
              <section
                key={sec.title}
                className="rounded-[22px] border-[2px] border-[#D9A73E]/40 bg-[#04142B]/90 p-5"
              >
                <h4 className="m-0 mb-3 text-[28px] font-black text-[#FDE047]">{sec.title}</h4>
                <div className="space-y-3">
                  {sec.body.map((paragraph, idx) => (
                    <p key={idx} className="m-0 text-[24px] font-semibold leading-relaxed text-[#E2F0FF]">
                      {paragraph}
                    </p>
                  ))}
                </div>
              </section>
            ))}

          {activeTab === 'terms' &&
            TERMS_OF_SERVICE_SECTIONS.map((sec) => (
              <section
                key={sec.title}
                className="rounded-[22px] border-[2px] border-[#D9A73E]/40 bg-[#04142B]/90 p-5"
              >
                <h4 className="m-0 mb-3 text-[28px] font-black text-[#FDE047]">{sec.title}</h4>
                <div className="space-y-3">
                  {sec.body.map((paragraph, idx) => (
                    <p key={idx} className="m-0 text-[24px] font-semibold leading-relaxed text-[#E2F0FF]">
                      {paragraph}
                    </p>
                  ))}
                </div>
              </section>
            ))}

          {activeTab === 'support' && (
            <>
              <section className="rounded-[22px] border-[2px] border-[#D9A73E]/40 bg-[#04142B]/90 p-5">
                <h4 className="m-0 mb-3 text-[28px] font-black text-[#FDE047]">
                  خطوات حذف الحساب نهائياً
                </h4>
                <ol className="m-0 space-y-2.5 pr-7 text-[24px] font-semibold leading-relaxed text-[#E2F0FF] list-decimal">
                  {ACCOUNT_DELETION_STEPS.map((step, idx) => (
                    <li key={idx}>{step}</li>
                  ))}
                </ol>
              </section>

              <section className="rounded-[22px] border-[2px] border-[#D9A73E]/40 bg-[#04142B]/90 p-5">
                <h4 className="m-0 mb-3 text-[28px] font-black text-[#FDE047]">
                  التواصل مع الدعم الفني
                </h4>
                <p className="m-0 text-[24px] font-semibold leading-relaxed text-[#E2F0FF]">
                  للمساعدة في الحسابات أو المشتريات أو التبليغات، تواصل معنا عبر البريد الإلكتروني:
                </p>
                <p dir="ltr" className="mt-3 mb-0 text-right font-mono text-[26px] font-bold text-[#38BDF8] select-text">
                  {APP_STORE_METADATA.defaultSupportEmail}
                </p>
                <div className="mt-4 flex flex-wrap gap-3 text-[22px] font-bold text-[#93C5FD]">
                  <span>الروابط العامة للمتاجر:</span>
                  <span dir="ltr" className="font-mono text-[#FDE68A]">/privacy</span>
                  <span>•</span>
                  <span dir="ltr" className="font-mono text-[#FDE68A]">/terms</span>
                  <span>•</span>
                  <span dir="ltr" className="font-mono text-[#FDE68A]">/delete-account</span>
                  <span>•</span>
                  <span dir="ltr" className="font-mono text-[#FDE68A]">/support</span>
                </div>
              </section>
            </>
          )}

          {activeTab === 'licenses' && (
            <section className="rounded-[22px] border-[2px] border-[#D9A73E]/40 bg-[#04142B]/90 p-5">
              <h4 className="m-0 mb-4 text-[28px] font-black text-[#FDE047]">
                تراخيص المكتبات مفتوحة المصدر
              </h4>
              <div className="space-y-3">
                {OPEN_SOURCE_LICENSES.map((item) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between gap-4 rounded-[16px] border border-[#D9A73E]/30 bg-[#082246] px-5 py-3.5"
                  >
                    <div>
                      <div dir="ltr" className="text-right font-mono text-[25px] font-extrabold text-white">
                        {item.name}
                      </div>
                      <div className="text-[22px] font-semibold text-[#BAE6FD]">{item.purpose}</div>
                    </div>
                    <span className="shrink-0 rounded-full border border-[#FACC15]/60 bg-[#FACC15]/15 px-4 py-1 font-mono text-[22px] font-black text-[#FDE047]">
                      {item.license}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Footer */}
        <div className="border-t-[2px] border-[#D9A73E]/35 bg-[#04142B] px-7 py-4">
          <button
            type="button"
            onClick={onClose}
            className="flex h-[84px] w-full items-center justify-center rounded-full border-[3.5px] border-[#FEF08A] bg-gradient-to-b from-[#FACC15] to-[#D97706] text-[32px] font-black text-[#1E1202] transition-all hover:brightness-105 active:scale-[0.99] cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>
  );
};
