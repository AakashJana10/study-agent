import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Compass } from 'lucide-react';
import { MathBlock, MathText } from '../components/MathText';
import { EmptyState, PageHeader, SubjectBadge } from '../components/States';
import { useStudy } from '../context/StudyContext';
import type { InfographicNode } from '../types';

const TONE_CLASSES: Record<InfographicNode['tone'], string> = {
  terracotta: 'border-[#D95D39]/35 bg-[#D95D39]/[0.06]',
  teal: 'border-[#13795B]/35 bg-[#13795B]/[0.06]',
  cobalt: 'border-[#2B59C3]/35 bg-[#2B59C3]/[0.06]',
  amber: 'border-amber-500/35 bg-amber-50/70',
};

export function InfographicsPage() {
  const { infographics, mistakes } = useStudy();
  const [selectedId, setSelectedId] = useState(infographics[0]?.id ?? '');

  const board = infographics.find((i) => i.id === selectedId) ?? infographics[0];

  const liveDistribution = [
    'Conceptual Gap',
    'Formula Recall',
    'Calculation Slip',
    'Misread Prompt',
    'Time Pressure',
  ].map((reason) => ({
    reason,
    count: mistakes.filter((m) => m.lossReason === reason).length,
  }));

  if (!board) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Visual Diagrams"
          title="Infographics"
          description="Visual comparisons and mark-loss taxonomy diagrams."
        />
        <EmptyState
          title="No infographics available"
          description="Reset demo data in Settings to restore visual boards."
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Visual Breakdown"
        title="Diagnostic Infographics"
        description="Structured visual boards contrasting paired exam topics and showing exactly where marks slip."
      />

      <section className="study-card flex flex-wrap gap-2 p-4" aria-label="Select infographic">
        {infographics.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSelectedId(item.id)}
            className={`rounded-xl border px-4 py-2 text-left text-xs font-semibold transition ${
              item.id === board.id
                ? 'border-[#141B29] bg-[#141B29] text-white'
                : 'border-[#E4DFD3] bg-[#FAF8F4] text-[#141B29]'
            }`}
          >
            <div>{item.title}</div>
            <div className="mt-0.5 text-[11px] opacity-80">{item.topic}</div>
          </button>
        ))}
      </section>

      <article className="study-card space-y-6 p-6 sm:p-8">
        <div className="border-b border-[#EFEAE0] pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <SubjectBadge subject={board.subject} />
            <span className="rounded-md bg-[#F3EFE6] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#525C6E]">
              {board.layoutType}
            </span>
          </div>
          <h2 className="mt-3 text-xl font-extrabold text-[#141B29]">
            {board.title}
          </h2>
          <p className="mt-1 text-sm text-[#525C6E]">{board.subtitle}</p>
        </div>

        {/* Visual Node Cards */}
        <div className="grid gap-4 sm:grid-cols-2">
          {board.nodes.map((node) => (
            <div
              key={node.id}
              className={`rounded-2xl border p-5 ${TONE_CLASSES[node.tone]}`}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-bold text-[#141B29]">
                  {node.title}
                </h3>
                {node.metric && (
                  <span className="rounded-full bg-white px-2.5 py-0.5 font-mono text-xs font-bold text-[#141B29] border border-[#E4DFD3]">
                    {node.metric}
                  </span>
                )}
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[#2D3648]">
                <MathText text={node.detail} />
              </p>
              {node.formulaLatex && (
                <div className="mt-3 rounded-xl border border-[#E4DFD3] bg-white p-2.5">
                  <MathBlock latex={node.formulaLatex} />
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Optional Comparison Matrix */}
        {board.comparisonRows && board.comparisonRows.length > 0 && (
          <div className="overflow-x-auto rounded-2xl border border-[#E4DFD3]">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="bg-[#F3EFE6] text-xs font-bold uppercase text-[#141B29]">
                <tr>
                  <th className="px-4 py-3">Criterion</th>
                  <th className="px-4 py-3">
                    <MathText text={board.leftColumnTitle ?? 'Model A'} />
                  </th>
                  <th className="px-4 py-3">
                    <MathText text={board.rightColumnTitle ?? 'Model B'} />
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4DFD3] bg-white">
                {board.comparisonRows.map((row, idx) => (
                  <tr key={idx}>
                    <td className="px-4 py-3 font-semibold text-[#141B29]">
                      {row.criterion}
                    </td>
                    <td className="px-4 py-3 text-[#2D3648]">
                      <MathText text={row.leftValue} />
                    </td>
                    <td className="px-4 py-3 text-[#2D3648]">
                      <MathText text={row.rightValue} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-start gap-2.5 rounded-2xl border border-[#141B29]/15 bg-[#FAF8F4] p-4 text-sm text-[#141B29]">
          <Compass className="mt-0.5 h-5 w-5 shrink-0 text-[#D95D39]" aria-hidden="true" />
          <div>
            <strong>Key Rule: </strong>
            <MathText text={board.callout} />
          </div>
        </div>
      </article>

      {/* Live Mistake Telemetry Visual */}
      <section className="study-card p-5" aria-label="Live mark-loss visual chart">
        <h2 className="text-base font-bold text-[#141B29]">
          Your Live Mistake Notebook Footprint
        </h2>
        <p className="text-xs text-[#525C6E]">
          Updates automatically as you tag errors in Practice or Mock Tests
        </p>
        <div className="mt-4 h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={liveDistribution}
              layout="vertical"
              margin={{ top: 4, right: 20, left: 28, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#EDE8DC" />
              <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
              <YAxis
                type="category"
                dataKey="reason"
                width={110}
                tick={{ fontSize: 11, fill: '#141B29' }}
              />
              <Tooltip />
              <Bar dataKey="count" fill="#D95D39" radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}
