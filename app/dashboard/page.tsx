'use client';

import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import { Download } from 'lucide-react';

export default function Dashboard() {
  const { data: session } = useSession();
  const [data, setData] = useState<any>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const load = () => {
    fetch('/api/labels').then(r => r.json()).then(setData).catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  async function downloadAgain(label: any) {
    setDownloadingId(label.id);
    try {
      const res = await fetch('/api/pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ labelId: label.id }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Download failed');
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Monroney-${label.year}-${label.make}-${label.model}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e: any) {
      alert(e.message || 'Could not download PDF');
    } finally {
      setDownloadingId(null);
    }
  }

  if (!session) {
    return <div className="p-10">Please <Link href="/builder" className="underline">sign in</Link> to view your labels.</div>;
  }

  const labels = data?.labels || [];

  return (
    <div className="max-w-4xl mx-auto p-8">
      <h1 className="text-2xl font-bold mb-1">My Labels</h1>
      <p className="text-sm text-neutral-600 mb-6">
        Credits remaining: <strong>{data?.credits ?? 0}</strong> — <Link href="/builder" className="underline">Build another</Link>
      </p>

      <div className="border rounded overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-neutral-100">
            <tr>
              <th className="text-left p-3">Date</th>
              <th className="text-left p-3">Vehicle</th>
              <th className="text-left p-3">VIN</th>
              <th className="text-right p-3">Total MSRP</th>
              <th className="w-12"></th>
            </tr>
          </thead>
          <tbody>
            {labels.length === 0 && (
              <tr><td colSpan={5} className="p-4 text-center text-neutral-500">No labels yet. Generate one from the builder.</td></tr>
            )}
            {labels.map((l: any) => (
              <tr key={l.id} className="border-t">
                <td className="p-3 text-xs text-neutral-500">{new Date(l.createdAt).toLocaleString()}</td>
                <td className="p-3">{l.year} {l.make} {l.model} {l.trim}</td>
                <td className="p-3 font-mono text-xs">{l.vin || '—'}</td>
                <td className="p-3 text-right font-mono">${l.totalMsrp?.toLocaleString?.() || l.totalMsrp}</td>
                <td className="p-2 text-right">
                  <button
                    onClick={() => downloadAgain(l)}
                    disabled={downloadingId === l.id}
                    className="inline-flex items-center gap-1 px-2 py-1 text-xs border rounded hover:bg-neutral-50 disabled:opacity-50"
                    title="Re-download (no extra credit)"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {downloadingId === l.id ? '...' : 'PDF'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-8 text-xs text-neutral-500">
        Re-downloads are free (already paid). Admin users see unlimited credits.
      </div>
    </div>
  );
}
