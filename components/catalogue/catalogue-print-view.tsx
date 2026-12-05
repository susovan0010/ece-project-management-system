'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { ApprovedCatalogueData } from '@/lib/catalogue';
import { Check, Copy, Printer, ArrowLeft, ShieldCheck } from 'lucide-react';

interface CataloguePrintViewProps {
  data: ApprovedCatalogueData;
  sortBy: 'TOPIC' | 'SUPERVISOR';
  isAuthenticated: boolean;
  userRole?: string;
  shareToken?: string | null;
  autoPrint?: boolean;
}

const SUPERVISOR_PALETTE = [
  { border: '#2563eb', bg: '#eff6ff', text: '#1e40af' },
  { border: '#0d9488', bg: '#f0fdfa', text: '#115e59' },
  { border: '#7c3aed', bg: '#f5f3ff', text: '#5b21b6' },
  { border: '#d97706', bg: '#fffbeb', text: '#92400e' },
  { border: '#db2777', bg: '#fdf2f8', text: '#9d174d' },
  { border: '#059669', bg: '#ecfdf5', text: '#065f46' },
  { border: '#4f46e5', bg: '#eef2ff', text: '#3730a3' },
  { border: '#dc2626', bg: '#fef2f2', text: '#991b1b' },
];

export default function CataloguePrintView({
  data,
  sortBy,
  isAuthenticated,
  userRole,
  shareToken,
  autoPrint = false,
}: CataloguePrintViewProps) {
  const [copiedPortal, setCopiedPortal] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  useEffect(() => {
    if (autoPrint) {
      const t = setTimeout(() => window.print(), 250);
      return () => clearTimeout(t);
    }
  }, [autoPrint]);

  const supervisorColorMap = new Map<string, (typeof SUPERVISOR_PALETTE)[number]>();
  let paletteIdx = 0;
  for (const r of data.rows) {
    const supKey = (r.supervisor || 'Department Committee').trim();
    if (!supervisorColorMap.has(supKey)) {
      supervisorColorMap.set(supKey, SUPERVISOR_PALETTE[paletteIdx % SUPERVISOR_PALETTE.length]);
      paletteIdx++;
    }
  }

  const halfIdx = Math.ceil(data.supervisorSummary.length / 2);
  const leftSupervisors = data.supervisorSummary.slice(0, halfIdx);
  const rightSupervisors = data.supervisorSummary.slice(halfIdx);

  function handleCopyPortalLink() {
    const url = `${window.location.origin}/catalogue?sortBy=${sortBy}`;
    navigator.clipboard.writeText(url);
    setCopiedPortal(true);
    setTimeout(() => setCopiedPortal(false), 2500);
  }

  function handleCopyShareLink() {
    if (!shareToken) return;
    const url = `${window.location.origin}/catalogue/${shareToken}`;
    navigator.clipboard.writeText(url);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2500);
  }

  return (
    <div className="min-h-screen bg-slate-100 print:bg-white py-6 print:py-0 px-4 print:px-0">
      <style jsx global>{`
        @media print {
          * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body {
            background: #ffffff !important;
            margin: 12mm !important;
          }
        }
      `}</style>

      {/* Non-printable Action Toolbar */}
      <div className="print:hidden max-w-5xl mx-auto mb-5 bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {isAuthenticated && userRole === 'ADMIN' && (
            <Link
              href="/admin/confirmed"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Confirmed Topics
            </Link>
          )}
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
            <ShieldCheck className="h-3.5 w-3.5" />
            Read-Only &bull; Zero PII Catalogue
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAuthenticated && (
            <>
              <Link
                href={`/catalogue?sortBy=${sortBy === 'TOPIC' ? 'SUPERVISOR' : 'TOPIC'}`}
                className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Sort: {sortBy === 'TOPIC' ? 'Topic-wise (Switch to Supervisor)' : 'Supervisor-wise (Switch to Topic)'}
              </Link>
              <button
                type="button"
                onClick={handleCopyPortalLink}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {copiedPortal ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedPortal ? 'Copied Portal Link!' : 'Copy Portal Link (Login)'}
              </button>
            </>
          )}

          {shareToken && (
            <button
              type="button"
              onClick={handleCopyShareLink}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-indigo-300 bg-indigo-50 text-xs font-semibold text-indigo-800 hover:bg-indigo-100"
            >
              {copiedShare ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedShare ? 'Copied Public Link!' : 'Copy Share Link'}
            </button>
          )}

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm"
          >
            <Printer className="h-3.5 w-3.5" />
            Print / Save as PDF
          </button>
        </div>
      </div>

      {/* Printable Document Container */}
      <div className="max-w-5xl mx-auto bg-white print:shadow-none shadow-md rounded-2xl print:rounded-none p-8 print:p-0 text-slate-800">
        {/* PAGE 1: Executive Summary & Capacity Definition */}
        <section className="break-after-page pb-8 print:pb-0">
          <div className="text-center border-b-2 border-slate-900 pb-4 mb-6">
            <h1 className="text-lg font-extrabold text-slate-900 uppercase tracking-tight">
              Heritage Institute of Technology, Kolkata
            </h1>
            <h2 className="text-sm font-bold text-blue-600 mt-1">
              Department of Electronics and Communication Engineering
            </h2>
            <p className="text-xs font-semibold text-slate-500 mt-1">
              Official Approved Capstone Project Topic Catalogue &mdash; B.Tech ECE ({data.batchId})
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 my-6">
            <div className="rounded-xl border border-slate-300 bg-slate-50 p-4 text-center">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Registered Supervisors
              </div>
              <div className="text-3xl font-extrabold text-slate-900 mt-1">
                {data.submittedSupervisorsCount}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                All active Faculty &amp; Admins
              </div>
            </div>

            <div className="rounded-xl border border-slate-300 bg-slate-50 p-4 text-center">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Projects in Catalogue
              </div>
              <div className="text-3xl font-extrabold text-slate-900 mt-1">{data.realTopicsCount}</div>
              <div className="text-[11px] text-slate-500 mt-1">
                Submitted{data.count > data.realTopicsCount ? ` + ${data.count - data.realTopicsCount} pending slots` : ''}
              </div>
            </div>

            <div className="rounded-xl border-2 border-indigo-400 bg-indigo-50 p-4 text-center">
              <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-800">
                Total Group Capacity
              </div>
              <div className="text-3xl font-extrabold text-indigo-950 mt-1">
                {data.totalSubmittedCapacity}
              </div>
              <div className="text-[11px] text-indigo-700 mt-1">
                Sum of all registered supervisor caps
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-blue-300 border-l-4 border-l-blue-600 bg-blue-50/80 p-5 my-6">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-blue-900 mb-2">
              Understanding Supervisor Capacity (Cap) &amp; Minimum Submission Criteria
            </h3>
            <p className="text-xs text-slate-800 leading-relaxed">
              A faculty supervisor may offer multiple project topics (for example, 4 or 5 topics) in this
              catalogue to give students a broader choice of research and engineering domains. However, each
              supervisor has an approved <strong>Group Capacity (Cap)</strong> (for example,{' '}
              <strong>Cap: 3</strong>). This means that out of all the topics offered by that supervisor, they
              will accept and supervise <strong>at most that number of student groups</strong> (e.g., 3 groups).
            </p>
            <p className="text-xs text-slate-800 leading-relaxed mt-2">
              The <strong>Total Group Capacity ({data.totalSubmittedCapacity} Groups)</strong> is the
              summation of the individual capacities of all{' '}
              <strong>{data.submittedSupervisorsCount} registered supervisors (Faculty &amp; Admins)</strong>{' '}
              listed on the next page. Every supervisor is required to submit a minimum of{' '}
              <strong>2 project topics</strong>; supervisors with 0 or 1 submitted topic appear with placeholder
              entries advising allotted students to discuss and finalize their project with the supervisor.
            </p>
          </div>
        </section>

        {/* PAGE 2: Two-Column Supervisor-Wise Capacity Table */}
        <section className="break-after-page pt-4 print:pt-0 pb-8 print:pb-0">
          <div className="text-center border-b-2 border-slate-900 pb-3 mb-4">
            <h2 className="text-base font-extrabold text-slate-900 uppercase">
              Supervisor-Wise Capacity &amp; Topic Distribution
            </h2>
            <p className="text-[11px] font-semibold text-slate-500 mt-0.5">
              B.Tech ECE ({data.batchId}) &bull; {data.submittedSupervisorsCount} Participating Supervisors
              &bull; {data.count} Projects Offered &bull; Total Capacity: {data.totalSubmittedCapacity} Groups
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 print:grid-cols-2 gap-3 items-start">
            {[
              { list: leftSupervisors, offset: 0 },
              { list: rightSupervisors, offset: halfIdx },
            ].map((col, colIdx) => (
              <table key={colIdx} className="w-full border-collapse text-[10px]">
                <thead>
                  <tr className="bg-slate-800 text-white text-left">
                    <th className="py-1.5 px-2 w-7">#</th>
                    <th className="py-1.5 px-2">Supervisor Name</th>
                    <th className="py-1.5 px-2 text-center w-12">Topics</th>
                    <th className="py-1.5 px-2 text-center w-10">Cap</th>
                  </tr>
                </thead>
                <tbody>
                  {col.list.map((s, idx) => {
                    const supColor =
                      supervisorColorMap.get(s.name.trim()) || SUPERVISOR_PALETTE[0];
                    return (
                      <tr
                        key={`${colIdx}-${idx}`}
                        className="border-b border-slate-200 even:bg-slate-50"
                      >
                        <td className="py-1 px-2 text-slate-600">{col.offset + idx + 1}</td>
                        <td className="py-1 px-2">
                          <span
                            className="inline-block rounded px-1.5 py-0.5 text-[9.5px] font-bold"
                            style={{
                              backgroundColor: supColor.bg,
                              color: supColor.text,
                              border: `1px solid ${supColor.border}`,
                            }}
                          >
                            {s.name}
                          </span>
                        </td>
                        <td
                          className={`py-1 px-2 text-center font-semibold ${
                            s.topicsCount < 2 ? 'text-amber-700' : ''
                          }`}
                        >
                          {s.topicsCount}
                        </td>
                        <td className="py-1 px-2 text-center font-bold">{s.capacity}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ))}
          </div>

          <div className="mt-3 rounded-lg border-2 border-indigo-700 bg-indigo-100 px-4 py-2 flex flex-wrap justify-between items-center text-xs font-extrabold text-indigo-950">
            <span>Total: {data.submittedSupervisorsCount} Registered Supervisors</span>
            <span>
              {data.realTopicsCount} Submitted ({data.count} Listed incl. Min-2 Slots)
            </span>
            <span>Total Group Capacity: {data.totalSubmittedCapacity} Groups</span>
          </div>
        </section>

        {/* PAGE 3+: Detailed Approved Project Cards */}
        <section className="pt-4 print:pt-0">
          <div className="text-center border-b-2 border-slate-900 pb-3 mb-4">
            <h2 className="text-base font-extrabold text-slate-900 uppercase">
              Approved Project Topics &mdash; Detailed Catalogue
            </h2>
            <p className="text-[11px] font-semibold text-slate-500 mt-0.5">
              Department of Electronics &amp; Communication Engineering, HITK &bull; B.Tech ECE (
              {data.batchId})
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 mb-4 flex flex-wrap justify-around text-[10.5px] text-slate-700">
            <div>
              <strong>Total Topics:</strong> {data.count}
            </div>
            <div>
              <strong>NBA Compliance:</strong> Washington Accord WP &amp; WK Mapped
            </div>
            <div>
              <strong>UN SDGs:</strong> Targets 1 through 17 Addressed
            </div>
          </div>

          <div className="space-y-3">
            {data.rows.map((r, rowIdx) => {
              const supKey = (r.supervisor || 'Department Committee').trim();
              const supColor = supervisorColorMap.get(supKey) || SUPERVISOR_PALETTE[0];
              return (
                <div
                  key={`${r.code}-${r.supervisor}-${rowIdx}`}
                  className={`rounded-xl p-3.5 break-inside-avoid ${
                    r.isPlaceholder ? 'bg-amber-50/40' : 'bg-white'
                  }`}
                  style={{
                    border: r.isPlaceholder
                      ? `2px dashed #d97706`
                      : `2px solid ${supColor.border}`,
                    borderLeft: r.isPlaceholder
                      ? `6px solid #d97706`
                      : `6px solid ${supColor.border}`,
                  }}
                >
                  <div className="flex items-baseline justify-between gap-2 mb-1">
                    <span className="font-mono font-bold text-blue-700 text-xs">{r.code}</span>
                    <span
                      className={`font-bold text-[10px] px-2 py-0.5 rounded ${
                        r.isPlaceholder
                          ? 'bg-amber-100 text-amber-900 border border-amber-300'
                          : 'bg-slate-200 text-slate-800'
                      }`}
                    >
                      {r.isPlaceholder ? 'PENDING SUBMISSION • MIN 2 CRITERION' : `${r.category} | ${r.source}`}
                    </span>
                  </div>

                  <h3 className="font-bold text-sm text-slate-900 mb-1.5">{r.title}</h3>

                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600 mb-2">
                    <span>
                      <strong>Assigned Supervisor:</strong>
                    </span>
                    <span
                      className="inline-block px-2 py-0.5 rounded font-bold text-[10.5px]"
                      style={{
                        backgroundColor: supColor.bg,
                        color: supColor.text,
                        border: `1.5px solid ${supColor.border}`,
                      }}
                    >
                      {r.supervisor}
                      {r.supervisorCapacity != null ? ` • Capacity: ${r.supervisorCapacity}` : ''}
                    </span>
                    <span>|</span>
                    <span>
                      <strong>Domain:</strong> {r.domain}
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-700 text-justify leading-relaxed mb-2">
                    {r.description}
                  </p>

                  <div className="text-[10px] font-bold text-indigo-800">
                    <span>
                      <strong>Accreditation:</strong> {r.complexityWp}
                    </span>{' '}
                    &nbsp;|&nbsp;{' '}
                    <span>
                      <strong>SDG Alignment:</strong> {r.sdgs}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
