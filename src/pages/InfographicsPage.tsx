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
import { Trash2 } from 'lucide-react';
import { InfographicRenderer } from '../components/InfographicRenderer';
import { EmptyState, PageHeader } from '../components/States';
import { useStudy } from '../context/StudyContext';

export function InfographicsPage() {
  const { infographics, mistakes, deleteSavedArtifact } = useStudy();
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
          description="Generate one in AI Studio or reset demo data in Settings to restore visual boards."
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Visual Breakdown"
        title="Diagnostic Infographics"
        description="Structured SVG relationship maps and visual boards contrasting paired exam topics and mark-loss patterns."
        actions={
          !board.isDemo && (
            <button
              type="button"
              onClick={() => deleteSavedArtifact(board.id, 'infographic')}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>Delete Generated Board</span>
            </button>
          )
        }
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
            <div className="mt-0.5 text-[11px] opacity-80">
              {item.topic}
              {!item.isDemo ? ' · AI' : ''}
            </div>
          </button>
        ))}
      </section>

      <InfographicRenderer board={board} />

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
