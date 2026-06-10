import Link from 'next/link';
import { FileText, Shield, Award, Truck } from 'lucide-react';

export default function Home() {
  return (
    <div className="min-h-screen bg-[#0a0c10] text-white">
      <div className="max-w-5xl mx-auto px-6 pt-16 pb-24">
        <div className="flex items-center gap-3 mb-6">
          <div className="font-black text-4xl tracking-[-2px]">MARONEY</div>
          <div className="text-[10px] px-2.5 py-1 bg-white/10 rounded tracking-[3px] font-mono">LABEL</div>
        </div>

        <h1 className="text-6xl md:text-7xl font-bold tracking-[-3.5px] leading-[0.92] max-w-4xl">
          Pixel-perfect<br />OEM Monroney labels.<br />Forensic accurate.
        </h1>

        <p className="mt-6 max-w-xl text-xl text-white/70">
          Production-ready SaaS that generates print-ready, OEM-forensic window stickers. 
          Same components for live preview and high-resolution PDF. 100% independent.
        </p>

        <div className="mt-8 flex gap-3">
          <Link href="/builder" className="inline-flex items-center gap-2 bg-white text-black px-6 py-3 rounded-lg font-semibold">
            <FileText className="w-4 h-4" /> Open Label Builder
          </Link>
          <a href="#how" className="inline-flex items-center gap-2 border border-white/40 hover:bg-white/5 px-6 py-3 rounded-lg">How it works</a>
        </div>

        <div className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
          {[
            { icon: Shield, title: "Forensic Fidelity", desc: "Exact grids, kerning, EPA box, VIN barcode quiet zones, safety ratings, and period-correct option codes." },
            { icon: Award, title: "Print-Ready PDF", desc: "React component rendered via headless browser at high DPI. Matches the live preview 1:1." },
            { icon: Truck, title: "Multi-OEM Ready", desc: "GM (Chevrolet / GMC / Silverado / Tahoe) first. Architecture supports Ford, Ram, Chrysler templates." },
          ].map((f, i) => (
            <div key={i} className="border border-white/15 p-5 rounded-xl">
              <f.icon className="w-5 h-5 mb-3 text-white/60" />
              <div className="font-semibold mb-1">{f.title}</div>
              <div className="text-white/60">{f.desc}</div>
            </div>
          ))}
        </div>

        <div id="how" className="mt-16">
          <div className="uppercase tracking-[3px] text-xs text-white/50 mb-3">HOW IT WORKS</div>
          <ol className="space-y-3 text-lg max-w-2xl text-white/80">
            <li><span className="font-mono text-white/40 w-6 inline-block">01</span> Enter VIN or manually configure year/make/model/trim/options.</li>
            <li><span className="font-mono text-white/40 w-6 inline-block">02</span> Live preview updates in real time using the exact PDF component.</li>
            <li><span className="font-mono text-white/40 w-6 inline-block">03</span> Sign in (demo: any email), purchase credits via Stripe, or use included demo balance.</li>
            <li><span className="font-mono text-white/40 w-6 inline-block">04</span> Generate. Download high-resolution, print-ready PDF with correct dealer block and legal disclaimer.</li>
          </ol>
        </div>

        <div className="mt-12 text-[10px] text-white/40">
          IMPORTANT: All output is explicitly marked as NOVELTY REPLICA. This platform is not affiliated with General Motors, Ford, Stellantis, or any OEM. For display, restoration, and collectible use only.
        </div>

        <div className="mt-8">
          <Link href="/builder" className="text-sm underline">Start building a label →</Link>
        </div>
      </div>

      <div className="border-t border-white/10 py-5 text-center text-[10px] text-white/40">
        Fully independent • No Base44 • Next.js + Prisma + Stripe + Puppeteer • Vercel deploy ready
      </div>
    </div>
  );
}
