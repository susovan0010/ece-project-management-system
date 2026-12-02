"use client";

import { useEffect, useState } from "react";
import {
  deleteStudentProductAction,
  getStudentProductsAction,
  saveStudentProductAction,
} from "@/app/actions/showcase";
import { CheckCircle2, Cpu, ExternalLink, Loader2, Pencil, Plus, Trash2 } from "lucide-react";

type StudentGroupInfo = {
  id: string;
  number: number;
  batchId: string;
  supervisorName: string;
  topic: { id: string; code: string; title: string } | null;
  studentNames: string;
};

type StudentProductItem = {
  id: string;
  title: string;
  description: string;
  category: string;
  trlLevel: number;
  demoUrl: string | null;
  patentStatus: string | null;
  supervisorName: string | null;
  studentNames: string | null;
  canEdit: boolean;
  canDelete: boolean;
  createdBySupervisor: boolean;
  createdAt: string;
};

const EMPTY_FORM = {
  id: "",
  title: "",
  description: "",
  category: "Hardware Prototype",
  trlLevel: 7,
  demoUrl: "",
  patentStatus: "",
};

export default function StudentProductPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [groupInfo, setGroupInfo] = useState<StudentGroupInfo | null>(null);
  const [products, setProducts] = useState<StudentProductItem[]>([]);
  const [form, setForm] = useState(EMPTY_FORM);

  async function loadData() {
    setLoading(true);
    setError(null);
    const res = await getStudentProductsAction();
    if (res.error) {
      setError(res.error);
    } else {
      setGroupInfo(res.groupInfo ?? null);
      setProducts(res.products ?? []);
    }
    setLoading(false);
  }

  useEffect(() => {
    loadData();
  }, []);

  function startEdit(p: StudentProductItem) {
    setForm({
      id: p.id,
      title: p.title,
      description: p.description,
      category: p.category,
      trlLevel: p.trlLevel,
      demoUrl: p.demoUrl || "",
      patentStatus: p.patentStatus || "",
    });
    setMessage(null);
    setError(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);

    const res = await saveStudentProductAction({
      id: form.id || undefined,
      title: form.title,
      description: form.description,
      category: form.category,
      trlLevel: Number(form.trlLevel),
      demoUrl: form.demoUrl || undefined,
      patentStatus: form.patentStatus || undefined,
    });

    setSaving(false);
    if (res.error) {
      setError(res.error);
    } else {
      setMessage(res.message || "Product confirmed and synced with your supervisor.");
      setForm(EMPTY_FORM);
      await loadData();
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Remove this Product entry?")) return;
    setError(null);
    setMessage(null);
    const res = await deleteStudentProductAction(id);
    if (res.error) {
      setError(res.error);
    } else {
      setMessage(res.message || "Removed.");
      await loadData();
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
              <Cpu className="h-6 w-6 text-indigo-600" />
              Project Product &amp; Commercialization
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Document a finished or deployable product built by your capstone group. Entries confirmed here
              are automatically synced with your groupmates, your Supervisor, and the Department Showcase.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-700 shrink-0">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Synced with Group &amp; Supervisor
          </span>
        </div>

        {groupInfo && (
          <div className="mt-4 rounded-xl border border-indigo-100 bg-indigo-50/70 p-4 text-xs text-indigo-950 space-y-1">
            <div className="font-bold">
              Batch {groupInfo.batchId} &bull; Group #{groupInfo.number} &bull; Supervisor: {groupInfo.supervisorName}
            </div>
            {groupInfo.topic && (
              <div className="text-indigo-800">
                <span className="font-mono font-bold">{groupInfo.topic.code}</span> &mdash; {groupInfo.topic.title}
              </div>
            )}
            {groupInfo.studentNames && (
              <div className="text-[11px] text-indigo-700">Members: {groupInfo.studentNames}</div>
            )}
          </div>
        )}

        {error && (
          <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
            {error}
          </div>
        )}
        {message && (
          <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
            {message}
          </div>
        )}
      </div>

      {/* Add / Edit Product Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-5"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <Plus className="h-5 w-5 text-indigo-600" />
            {form.id ? "Edit Product Entry" : "Describe & Confirm Your Product"}
          </h2>
          {form.id && (
            <button
              type="button"
              onClick={() => setForm(EMPTY_FORM)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Product Name / Title *
            </label>
            <input
              type="text"
              required
              disabled={!groupInfo}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g., Smart Edge-AI Flood Monitoring Node"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
            <select
              disabled={!groupInfo}
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
            >
              <option value="Hardware Prototype">Hardware Prototype</option>
              <option value="IoT / Embedded System">IoT / Embedded System</option>
              <option value="VLSI / Chip Design">VLSI / Chip Design</option>
              <option value="AI / Software Platform">AI / Software Platform</option>
              <option value="Hybrid Hardware-Software">Hybrid Hardware-Software</option>
              <option value="Signal Processing / Communication">Signal Processing / Communication</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Technology Readiness Level (TRL 1–9)
            </label>
            <input
              type="number"
              min={1}
              max={9}
              disabled={!groupInfo}
              value={form.trlLevel}
              onChange={(e) => setForm({ ...form, trlLevel: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Patent / IP Status (Optional)
            </label>
            <input
              type="text"
              disabled={!groupInfo}
              value={form.patentStatus}
              onChange={(e) => setForm({ ...form, patentStatus: e.target.value })}
              placeholder="e.g., Filed, Published, Granted, None"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Demo / Video / Documentation URL (Optional)
            </label>
            <input
              type="text"
              disabled={!groupInfo}
              value={form.demoUrl}
              onChange={(e) => setForm({ ...form, demoUrl: e.target.value })}
              placeholder="https://..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Product Description &amp; Real-World Impact *
            </label>
            <textarea
              required
              rows={3}
              disabled={!groupInfo}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Describe what the product does, how it works, key specifications, and real-world applicability..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="submit"
            disabled={saving || !groupInfo}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {form.id ? "Update & Confirm Product" : "Confirm & Sync Product"}
          </button>
        </div>
      </form>

      {/* Group Products List */}
      <div className="space-y-4">
        <h2 className="text-lg font-bold text-slate-900">
          Your Group&apos;s Product Entries ({products.length})
        </h2>

        {loading ? (
          <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-white py-12 text-sm text-slate-500">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-indigo-600" />
            Loading group products...
          </div>
        ) : products.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white py-12 text-center text-sm text-slate-500">
            No products documented for your group yet. Fill out the form above or check back once your supervisor adds one.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {products.map((p) => (
              <div
                key={p.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 rounded bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3 w-3" />
                        Product Ready
                      </span>
                      <span className="rounded bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700">
                        {p.category}
                      </span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                        TRL {p.trlLevel}
                      </span>
                      {p.createdBySupervisor && (
                        <span className="rounded bg-purple-50 border border-purple-200 px-2 py-0.5 text-[11px] font-semibold text-purple-800">
                          Tagged by Supervisor
                        </span>
                      )}
                      {p.patentStatus && (
                        <span className="rounded bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">
                          IP: {p.patentStatus}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      {p.canEdit && (
                        <button
                          type="button"
                          onClick={() => startEdit(p)}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          title="Edit"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      )}
                      {p.canDelete && (
                        <button
                          type="button"
                          onClick={() => handleDelete(p.id)}
                          className="rounded p-1.5 text-rose-500 hover:bg-rose-50 hover:text-rose-700"
                          title="Delete"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <h3 className="mt-2.5 text-lg font-bold text-slate-900">{p.title}</h3>
                  <p className="mt-1.5 text-sm text-slate-600 whitespace-pre-wrap">{p.description}</p>
                </div>

                <div className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-600 flex items-center justify-between">
                  <span className="truncate">
                    {p.supervisorName ? `Supervisor: ${p.supervisorName}` : "Group Product"}
                  </span>
                  {p.demoUrl && (
                    <a
                      href={p.demoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:text-indigo-800 shrink-0 ml-2"
                    >
                      Demo / Docs <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
