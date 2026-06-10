'use client';

import { useEffect, useState } from 'react';

export default function Admin() {
  const [options, setOptions] = useState<any[]>([]);
  const [form, setForm] = useState({ code: '', name: '', price: 0, oem: 'GM', category: '', yearFrom: '', yearTo: '', applicableMakes: '' });
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/options');
      if (res.ok) {
        const data = await res.json();
        setOptions(data.options || []);
      } else {
        // Fallback to seed for non-admins / demo
        const { SEED_OPTIONS } = await import('@/lib/pricing');
        setOptions(SEED_OPTIONS);
        setMsg('Showing seed data (sign in as admin@maroney.test for live DB management)');
      }
    } catch {
      const { SEED_OPTIONS } = await import('@/lib/pricing');
      setOptions(SEED_OPTIONS);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function addOption(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMsg(null);
    try {
      const res = await fetch('/api/admin/options', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to add option');
      }
      setForm({ code: '', name: '', price: 0, oem: 'GM', category: '', yearFrom: '', yearTo: '', applicableMakes: '' });
      await load();
      setMsg('Option added successfully (available immediately in builder via /api/options)');
    } catch (e: any) {
      setMsg(e.message || 'Error adding option (are you signed in as admin?)');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-4xl mx-auto p-8">
      <h1 className="text-2xl font-bold">Admin • Options &amp; Pricing</h1>
      <p className="text-sm text-neutral-600 mt-1 mb-6">
        Manage factory options (persisted in DB). Only admins can write. Seed data is used as fallback for demo.
      </p>

      <form onSubmit={addOption} className="flex flex-wrap gap-2 mb-6">
        <input placeholder="Code (e.g. Z71)" value={form.code} onChange={e => setForm({ ...form, code: e.target.value })} className="border px-3 py-2 rounded w-28 font-mono" required />
        <input placeholder="Display name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="border px-3 py-2 rounded flex-1 min-w-[180px]" required />
        <input type="number" placeholder="Price (USD)" value={form.price} onChange={e => setForm({ ...form, price: parseInt(e.target.value) || 0 })} className="border px-3 py-2 rounded w-20" required />
        <input placeholder="OEM" value={form.oem} onChange={e => setForm({ ...form, oem: e.target.value })} className="border px-3 py-2 rounded w-16" />
        <input placeholder="Category (Powertrain, Comfort...)" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} className="border px-3 py-2 rounded w-40 text-xs" />
        <input placeholder="Year From" value={form.yearFrom} onChange={e => setForm({ ...form, yearFrom: e.target.value })} className="border px-2 py-2 rounded w-16 text-xs" />
        <input placeholder="Year To" value={form.yearTo} onChange={e => setForm({ ...form, yearTo: e.target.value })} className="border px-2 py-2 rounded w-16 text-xs" />
        <button type="submit" disabled={loading} className="bg-black text-white px-6 rounded disabled:opacity-60 text-sm">
          {loading ? '...' : 'Add Option'}
        </button>
      </form>

      {msg && <div className="mb-4 text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded">{msg}</div>}

      <div className="border rounded">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-neutral-50">
              <th className="p-2 text-left">OEM</th>
              <th className="p-2 text-left">Code</th>
              <th className="p-2 text-left">Name</th>
              <th className="p-2 text-left">Category</th>
              <th className="p-2 text-right">Price</th>
              <th className="p-2 text-left text-xs">Years / Makes</th>
            </tr>
          </thead>
          <tbody>
            {options.length === 0 && (
              <tr><td colSpan={6} className="p-4 text-center text-neutral-500">No options loaded.</td></tr>
            )}
            {options.map((o, i) => (
              <tr key={o.id || i} className="border-t">
                <td className="p-2">{o.oem || 'GM'}</td>
                <td className="p-2 font-mono">{o.code}</td>
                <td className="p-2">{o.name}</td>
                <td className="p-2 text-xs text-neutral-600">{o.category || '—'}</td>
                <td className="p-2 text-right font-mono">{o.price}</td>
                <td className="p-2 text-xs text-neutral-500">{o.yearFrom || ''}{o.yearTo ? `-${o.yearTo}` : ''} {o.applicableMakes ? o.applicableMakes : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-4 text-xs text-neutral-500">
        After adding, options appear immediately in /builder (via public /api/options + DB). New labels now snapshot full option details (price/name/cat) at creation time for historical reprint accuracy. Use year/makes filters for relevance.
      </div>
    </div>
  );
}
