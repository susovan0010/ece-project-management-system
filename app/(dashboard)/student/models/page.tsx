"use client";

import { useEffect, useState } from "react";
import {
  deleteStudentModelAction,
  getStudentModelsAction,
  saveStudentModelAction,
} from "@/app/actions/showcase";
import { CheckCircle2, CircuitBoard, ExternalLink, Loader2, Pencil, Plus, Trash2 } from "lucide-react";

type StudentGroupInfo = {
  id: string;
  number: number;
  batchId: string;
  supervisorName: string;
  topic: { id: string; code: string; title: string } | null;
  studentNames: string;
};

type StudentModelItem = {
  id: string;
  title: string;
  platform: string;
  objective: string;
  functionality: string;
  componentsUsed: string;
  simulationResults: string | null;
  demoUrl: string | null;
  supervisorName: string | null;
  studentNames: string | null;
  canEdit: boolean;
  canDelete: boolean;
  createdBySupervisor: boolean;
  createdAt: string;
};

const PLATFORMS = [
  "FPGA",
  "ATMEL / AVR",
  "Raspberry Pi",
  "RISC-V",
  "ESP32 / Arduino",
  "STM32 / ARM",
  "VLSI / ASIC",
  "Other",
];

const EMPTY_FORM = {
  id: "",
  title: "",
  platform: "FPGA",
  objective: "",
  functionality: "",
  componentsUsed: "",
  simulationResults: "",
  demoUrl: "",
};

export default function StudentModelsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [groupInfo, setGroupInfo] = useState<StudentGroupInfo | null>(null);
  const [models, setModels] = useState<StudentModelItem[]>([]);
  const [form, setForm] = useState(EMPTY_FORM);

  async function loadData() {
    setLoading(true);
    setError(null);
    const res = await getStudentModelsAction();
    if (res.error) {
      setError(res.error);
    } else {
      setGroupInfo(res.groupInfo ?? null);
      setModels(res.models ?? []);
    }
    setLoading(false);
  }

  useEffect(() => {
    loadData();
  }, []);

  function startEdit(m: StudentModelItem) {
    setForm({
      id: m.id,
      title: m.title,
      platform: m.platform,
      objective: m.objective,
      functionality: m.functionality,
      componentsUsed: m.componentsUsed,
      simulationResults: m.simulationResults || "",
      demoUrl: m.demoUrl || "",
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

    const res = await saveStudentModelAction({
      id: form.id || undefined,
      title: form.title,
      platform: form.platform,
      objective: form.objective,
      functionality: form.functionality,
      componentsUsed: form.componentsUsed,
      simulationResults: form.simulationResults || undefined,
      demoUrl: form.demoUrl || undefined,
    });

    setSaving(false);
    if (res.error) {
      setError(res.error);
    } else {
      setMessage(res.message || "Working model confirmed and synced with your supervisor.");
      setForm(EMPTY_FORM);
      await loadData();
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Remove this working model entry?")) return;
    setError(null);
    setMessage(null);
    const res = await deleteStudentModelAction(id);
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
              <CircuitBoard className="h-6 w-6 text-indigo-600" />
              Working Models &amp; Hardware Prototypes
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Document your group&apos;s hardware demonstration models (FPGA, ATMEL/AVR, Raspberry Pi, RISC-V,
              ESP32, etc.). Confirmed entries are automatically visible to your groupmates and Supervisor.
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

      {/* Add / Edit Model Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-5"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <Plus className="h-5 w-5 text-indigo-600" />
            {form.id ? "Edit Working Model" : "Add & Confirm Working Model"}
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
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Model Name / Title *
            </label>
            <input
              type="text"
              required
              disabled={!groupInfo}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g., FPGA-based 128-bit AES Hardware Accelerator"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Hardware / Architecture Platform *
            </label>
            <select
              disabled={!groupInfo}
              value={form.platform}
              onChange={(e) => setForm({ ...form, platform: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
            >
              {PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Objective *
            </label>
            <textarea
              required
              rows={2}
              disabled={!groupInfo}
              value={form.objective}
              onChange={(e) => setForm({ ...form, objective: e.target.value })}
              placeholder="What engineering objective does this hardware/working model achieve?"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Functionality &amp; Working Principle *
            </label>
            <textarea
              required
              rows={2}
              disabled={!groupInfo}
              value={form.functionality}
              onChange={(e) => setForm({ ...form, functionality: e.target.value })}
              placeholder="Explain how the model operates end-to-end (inputs, processing pipeline, outputs)..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Components Used (Boards, ICs, Sensors, Peripherals) *
            </label>
            <input
              type="text"
              required
              disabled={!groupInfo}
              value={form.componentsUsed}
              onChange={(e) => setForm({ ...form, componentsUsed: e.target.value })}
              placeholder="e.g., Xilinx Artix-7 Basys3, ATmega328P, ESP32-S3, DHT22, LoRa SX1278"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Simulation / Experimental Results (Optional)
            </label>
            <textarea
              rows={2}
              disabled={!groupInfo}
              value={form.simulationResults}
              onChange={(e) => setForm({ ...form, simulationResults: e.target.value })}
              placeholder="Summarize timing, power, LUT utilization, accuracy, or benchmark results..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Demo / GitHub / Video URL (Optional)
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
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="submit"
            disabled={saving || !groupInfo}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {form.id ? "Update & Confirm Model" : "Confirm & Sync Working Model"}
          </button>
        </div>
      </form>

      {/* Group Models List */}
      <div className="space-y-4">
        <h2 className="text-lg font-bold text-slate-900">
          Your Group&apos;s Working Models ({models.length})
        </h2>

        {loading ? (
          <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-white py-12 text-sm text-slate-500">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-indigo-600" />
            Loading working models...
          </div>
        ) : models.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white py-12 text-center text-sm text-slate-500">
            No working models documented for your group yet. Fill out the form above or check back once your supervisor adds one.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {models.map((m) => (
              <div
                key={m.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                        {m.platform}
                      </span>
                      {m.createdBySupervisor && (
                        <span className="rounded bg-purple-50 border border-purple-200 px-2 py-0.5 text-[11px] font-semibold text-purple-800">
                          Tagged by Supervisor
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      {m.canEdit && (
                        <button
                          type="button"
                          onClick={() => startEdit(m)}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          title="Edit"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      )}
                      {m.canDelete && (
                        <button
                          type="button"
                          onClick={() => handleDelete(m.id)}
                          className="rounded p-1.5 text-rose-500 hover:bg-rose-50 hover:text-rose-700"
                          title="Delete"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <h3 className="text-lg font-bold text-slate-900">{m.title}</h3>

                  <div className="text-xs text-slate-700 space-y-1.5">
                    <div>
                      <span className="font-bold text-slate-900">Objective:</span> {m.objective}
                    </div>
                    <div>
                      <span className="font-bold text-slate-900">Functionality:</span> {m.functionality}
                    </div>
                    <div>
                      <span className="font-bold text-slate-900">Components Used:</span> {m.componentsUsed}
                    </div>
                    {m.simulationResults && (
                      <div>
                        <span className="font-bold text-slate-900">Simulation Results:</span>{" "}
                        {m.simulationResults}
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-600 flex items-center justify-between">
                  <span className="truncate">
                    {m.supervisorName ? `Supervisor: ${m.supervisorName}` : "Demonstration Model"}
                  </span>
                  {m.demoUrl && (
                    <a
                      href={m.demoUrl}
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
