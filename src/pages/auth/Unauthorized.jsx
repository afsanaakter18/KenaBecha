import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';

export default function Unauthorized() {
  const { language } = useLanguage();
  const isBn = language === 'bn';

  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center text-center p-6 space-y-4">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 border border-rose-200">
        <ShieldAlert className="h-7 w-7" />
      </div>
      <h1 className="text-xl font-bold text-slate-900">
        {isBn ? 'অনুমতি নেই' : 'Access Denied'}
      </h1>
      <p className="text-sm text-slate-500 max-w-md">
        {isBn
          ? 'এই পৃষ্ঠাটি দেখার জন্য আপনার অ্যাকাউন্টের অনুমতি নেই।'
          : 'Your account role does not have permission to access this page.'}
      </p>
      <Link
        to="/dashboard"
        className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
      >
        {isBn ? 'ড্যাশবোর্ডে ফিরে যান' : 'Back to Dashboard'}
      </Link>
    </div>
  );
}
