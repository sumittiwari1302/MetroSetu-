import { useState, type FormEvent } from 'react';
import { AlertTriangle, CheckCircle2, Copy, ShieldCheck } from 'lucide-react';
import { calculateAutoFare, type AutoFareResponse } from '@/api/fare';
import { AlertBanner, Button, Card, Input } from '@/components/ui';
import { useRouter } from '@/router/RouterContext';

export function FareShieldPage() {
  const { prefill } = useRouter();
  const [pickup, setPickup] = useState(prefill.origin ?? 'Wakad Chowk Metro Station');
  const [drop, setDrop] = useState(prefill.destination ?? 'Dange Chowk');
  const [distanceKm, setDistanceKm] = useState('3.5');
  const [quotedFareInr, setQuotedFareInr] = useState(
    prefill.quotedFareInr !== undefined ? String(prefill.quotedFareInr) : '120',
  );
  const [isNightTariff, setIsNightTariff] = useState(false);
  const [luggageCount, setLuggageCount] = useState('0');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AutoFareResponse | null>(null);
  const [copied, setCopied] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setCopied(false);

    const dist = Number(distanceKm);
    if (!Number.isFinite(dist) || dist <= 0) {
      setError('Please enter a valid road distance greater than 0 km.');
      return;
    }

    const quoted = quotedFareInr.trim() ? Number(quotedFareInr) : undefined;
    if (quoted !== undefined && (!Number.isFinite(quoted) || quoted <= 0)) {
      setError('Driver quoted fare must be greater than ₹0.');
      return;
    }

    const luggage = Number(luggageCount || '0');
    if (!Number.isInteger(luggage) || luggage < 0) {
      setError('Luggage count must be a non-negative whole number.');
      return;
    }

    setLoading(true);
    try {
      const data = await calculateAutoFare({
        distanceKm: dist,
        ...(quoted !== undefined ? { quotedFareInr: quoted } : {}),
        isNightTariff,
        luggageCount: luggage,
      });
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to calculate fare.');
    } finally {
      setLoading(false);
    }
  };

  const complaintText = result?.comparison?.isOvercharged
    ? `Subject: Auto-Rickshaw Overcharging Complaint (${pickup} to ${drop})\n\nTo Pune RTA / Traffic Police,\nI was quoted ₹${result.comparison.quotedFareInr} for a ${result.input.distanceKm} km auto-rickshaw trip from ${pickup} to ${drop}. Based on the configured Pune RTA metered tariff (${result.tariff.source}), the estimated metered fare is ₹${result.breakdown.totalEstimatedFareInr} (an overcharge of ₹${result.comparison.overchargeAmountInr}). Please take appropriate action.`
    : '';

  const handleCopyComplaint = async () => {
    if (!complaintText || typeof navigator === 'undefined' || !navigator.clipboard) {
      return;
    }
    await navigator.clipboard.writeText(complaintText);
    setCopied(true);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6">
        <span className="inline-block rounded-full bg-[#FFF1F6] px-3 py-1 text-xs font-semibold text-[#E83E8C]">
          Deterministic Pune RTA Tariff Calculator
        </span>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-[#252525] sm:text-3xl">
          Auto Fare Shield
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-[#64748B]">
          Verify metered auto-rickshaw fares using deterministic backend calculations from our
          configured Pune RTA tariff dataset. AI never invents fare amounts.
        </p>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5" padding="lg">
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Pickup Location"
              value={pickup}
              onChange={(e) => setPickup(e.target.value)}
              placeholder="e.g. Wakad Chowk Metro Station"
            />
            <Input
              label="Drop Location"
              value={drop}
              onChange={(e) => setDrop(e.target.value)}
              placeholder="e.g. Dange Chowk"
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="Road Distance (km)"
                type="number"
                step="0.1"
                min="0.1"
                max="200"
                value={distanceKm}
                onChange={(e) => setDistanceKm(e.target.value)}
                required
              />
              <Input
                label="Driver Quoted Fare (₹)"
                type="number"
                step="1"
                min="1"
                value={quotedFareInr}
                onChange={(e) => setQuotedFareInr(e.target.value)}
                placeholder="Optional"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:items-end">
              <Input
                label="Luggage Items"
                type="number"
                min="0"
                max="20"
                step="1"
                value={luggageCount}
                onChange={(e) => setLuggageCount(e.target.value)}
              />
              <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-control border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-[#252525]">
                <input
                  type="checkbox"
                  checked={isNightTariff}
                  onChange={(e) => setIsNightTariff(e.target.checked)}
                  className="h-4 w-4 accent-[#E83E8C]"
                />
                <span>Night Tariff (00:00–05:00)</span>
              </label>
            </div>

            {error ? (
              <AlertBanner tone="error" title="Invalid input">
                {error}
              </AlertBanner>
            ) : null}

            <Button type="submit" variant="primary" fullWidth loading={loading}>
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>Calculate Fare</span>
            </Button>
          </form>
        </Card>

        <div className="space-y-4 lg:col-span-7">
          {!result ? (
            <Card className="flex h-full flex-col items-center justify-center py-12 text-center">
              <ShieldCheck className="h-10 w-10 text-[#E83E8C]" aria-hidden="true" />
              <h2 className="mt-3 text-lg font-bold text-[#252525]">
                Enter trip details to verify fare
              </h2>
              <p className="mt-1 max-w-md text-sm text-[#64748B]">
                We compare the driver&apos;s quoted fare against the deterministic Pune RTA metered
                estimate and highlight any overcharge.
              </p>
            </Card>
          ) : (
            <>
              <Card padding="lg">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                      Estimated Metered Fare
                    </p>
                    <p className="mt-1 text-3xl font-bold text-[#252525]">
                      ₹{result.breakdown.totalEstimatedFareInr}
                    </p>
                  </div>

                  {result.comparison ? (
                    <div
                      className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-semibold ${
                        result.comparison.isOvercharged
                          ? 'bg-red-100 text-red-900'
                          : 'bg-emerald-100 text-emerald-900'
                      }`}
                    >
                      {result.comparison.isOvercharged ? (
                        <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      )}
                      <span>
                        {result.comparison.isOvercharged
                          ? `Overcharged by ₹${result.comparison.overchargeAmountInr} (+${result.comparison.overchargePercentage}%)`
                          : 'Quoted fare is fair'}
                      </span>
                    </div>
                  ) : null}
                </div>

                <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                  <div className="rounded-xl bg-[#F8FAFC] p-3">
                    <dt className="text-xs text-[#64748B]">Base ({result.breakdown.baseDistanceKm} km)</dt>
                    <dd className="mt-0.5 font-semibold text-[#252525]">
                      ₹{result.breakdown.baseFareInr}
                    </dd>
                  </div>
                  <div className="rounded-xl bg-[#F8FAFC] p-3">
                    <dt className="text-xs text-[#64748B]">
                      Extra ({result.breakdown.additionalDistanceKm} km)
                    </dt>
                    <dd className="mt-0.5 font-semibold text-[#252525]">
                      ₹{result.breakdown.additionalDistanceFareInr}
                    </dd>
                  </div>
                  <div className="rounded-xl bg-[#F8FAFC] p-3">
                    <dt className="text-xs text-[#64748B]">Night Surcharge</dt>
                    <dd className="mt-0.5 font-semibold text-[#252525]">
                      ₹{result.breakdown.nightSurchargeInr}
                    </dd>
                  </div>
                  <div className="rounded-xl bg-[#F8FAFC] p-3">
                    <dt className="text-xs text-[#64748B]">Luggage Fee</dt>
                    <dd className="mt-0.5 font-semibold text-[#252525]">
                      ₹{result.breakdown.luggageFeeInr}
                    </dd>
                  </div>
                </dl>

                <p className="mt-4 text-xs leading-5 text-[#64748B]">{result.disclaimer}</p>
              </Card>

              {complaintText ? (
                <Card padding="md" className="border-amber-200 bg-amber-50/50">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#252525]">
                      Ready-to-Use Complaint Draft
                    </h3>
                    <Button type="button" variant="outline" size="sm" onClick={handleCopyComplaint}>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{copied ? 'Copied' : 'Copy Draft'}</span>
                    </Button>
                  </div>
                  <pre className="mt-2 whitespace-pre-wrap rounded-xl border border-slate-200 bg-white p-3 font-sans text-xs leading-5 text-[#252525]">
                    {complaintText}
                  </pre>
                </Card>
              ) : null}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
