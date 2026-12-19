import { Compass } from 'lucide-react';
import type { Infographic, InfographicNode } from '../types';
import { MathBlock, MathText } from './MathText';
import { AiGeneratedBadge, ChunkRefList, DemoBadge, SubjectBadge } from './States';

const TONE_CLASSES: Record<InfographicNode['tone'], string> = {
  terracotta: 'border-[#D95D39]/35 bg-[#D95D39]/[0.06]',
  teal: 'border-[#13795B]/35 bg-[#13795B]/[0.06]',
  cobalt: 'border-[#2B59C3]/35 bg-[#2B59C3]/[0.06]',
  amber: 'border-amber-500/35 bg-amber-50/70',
};

const TONE_FILL: Record<InfographicNode['tone'], string> = {
  terracotta: '#D95D39',
  teal: '#13795B',
  cobalt: '#2B59C3',
  amber: '#B45309',
};

export function InfographicRenderer({ board }: { board: Infographic }) {
  const nodes = board.nodes ?? [];
  const relationships =
    board.relationships && board.relationships.length > 0
      ? board.relationships
      : nodes.slice(0, -1).map((n, idx) => ({
          fromTitle: n.title,
          toTitle: nodes[idx + 1].title,
          label: board.layoutType === 'comparison' ? 'contrasts with' : 'leads to',
        }));

  const svgWidth = Math.max(640, nodes.length * 195);
  const svgHeight = 165;
  const nodeBoxW = 152;
  const nodeBoxH = 62;
  const gap = nodes.length > 1 ? (svgWidth - 40 - nodes.length * nodeBoxW) / (nodes.length - 1) : 0;

  return (
    <article className="study-card space-y-6 p-6 sm:p-8">
      <div className="border-b border-[#EFEAE0] pb-4">
        <div className="flex flex-wrap items-center gap-2">
          <SubjectBadge subject={board.subject} />
          {board.chapter && (
            <span className="rounded-md bg-[#F3EFE6] px-2.5 py-0.5 text-xs font-semibold text-[#2D3648]">
              {board.chapter}
            </span>
          )}
          <span className="rounded-md bg-[#F3EFE6] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#525C6E]">
            {board.layoutType}
          </span>
          {board.isDemo ? <DemoBadge /> : <AiGeneratedBadge />}
        </div>
        <h2 className="mt-3 text-xl font-extrabold text-[#141B29]">{board.title}</h2>
        <p className="mt-1 text-sm text-[#525C6E]">
          <MathText text={board.subtitle} />
        </p>
        <ChunkRefList chunkRefs={board.chunkRefs} provider={board.provider} />
      </div>

      {/* Reusable SVG Relationship Diagram Template */}
      {nodes.length > 0 && (
        <section
          aria-label="Concept relationship SVG diagram"
          className="rounded-2xl border border-[#E4DFD3] bg-[#FAF8F4] p-4"
        >
          <div className="mb-2 flex items-center justify-between text-[11px] font-bold uppercase tracking-wide text-[#525C6E]">
            <span>Concept Relationship Map (SVG Template)</span>
            <span className="font-mono">{nodes.length} nodes · {relationships.length} links</span>
          </div>
          <div className="overflow-x-auto">
            <svg
              viewBox={`0 0 ${svgWidth} ${svgHeight}`}
              className="h-auto w-full min-w-[560px]"
              role="img"
              aria-label={`Visual diagram for ${board.title}`}
            >
              <defs>
                <marker
                  id="infographic-arrow"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#525C6E" />
                </marker>
              </defs>

              {nodes.map((node, idx) => {
                const x = 20 + idx * (nodeBoxW + gap);
                const y = 32;
                const fill = TONE_FILL[node.tone] ?? '#2B59C3';
                const nextNode = nodes[idx + 1];
                const rel =
                  relationships.find(
                    (r) => r.fromTitle === node.title || (nextNode && r.toTitle === nextNode.title)
                  ) ?? relationships[idx];

                return (
                  <g key={node.id || idx}>
                    {idx < nodes.length - 1 && (
                      <>
                        <line
                          x1={x + nodeBoxW + 4}
                          y1={y + nodeBoxH / 2}
                          x2={x + nodeBoxW + Math.max(12, gap - 6)}
                          y2={y + nodeBoxH / 2}
                          stroke="#525C6E"
                          strokeWidth="1.75"
                          markerEnd="url(#infographic-arrow)"
                        />
                        {rel?.label && (
                          <text
                            x={x + nodeBoxW + gap / 2}
                            y={y + nodeBoxH / 2 - 10}
                            textAnchor="middle"
                            fontSize="9.5"
                            fontWeight="600"
                            fill="#525C6E"
                          >
                            {rel.label.slice(0, 22)}
                          </text>
                        )}
                      </>
                    )}
                    <rect
                      x={x}
                      y={y}
                      width={nodeBoxW}
                      height={nodeBoxH}
                      rx="12"
                      fill="#FFFFFF"
                      stroke={fill}
                      strokeWidth="2"
                    />
                    <rect
                      x={x}
                      y={y}
                      width={nodeBoxW}
                      height="6"
                      rx="3"
                      fill={fill}
                    />
                    <text
                      x={x + 12}
                      y={y + 26}
                      fontSize="11.5"
                      fontWeight="700"
                      fill="#141B29"
                    >
                      {node.title.slice(0, 20)}
                    </text>
                    {node.metric && (
                      <text
                        x={x + 12}
                        y={y + 44}
                        fontSize="10"
                        fontWeight="600"
                        fill={fill}
                      >
                        {node.metric.slice(0, 22)}
                      </text>
                    )}
                  </g>
                );
              })}

              {relationships.length > 0 && (
                <text x="20" y="142" fontSize="10" fill="#525C6E">
                  {relationships
                    .slice(0, 3)
                    .map((r) => `${r.fromTitle} → ${r.toTitle} (${r.label})`)
                    .join('  •  ')
                    .slice(0, 115)}
                </text>
              )}
            </svg>
          </div>
        </section>
      )}

      {/* Visual Node Cards */}
      <div className="grid gap-4 sm:grid-cols-2">
        {nodes.map((node) => (
          <div
            key={node.id}
            className={`rounded-2xl border p-5 ${TONE_CLASSES[node.tone]}`}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-[#141B29]">{node.title}</h3>
              {node.metric && (
                <span className="rounded-full border border-[#E4DFD3] bg-white px-2.5 py-0.5 font-mono text-xs font-bold text-[#141B29]">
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

      {/* Explicit Relationship Pills */}
      {relationships.length > 0 && (
        <div className="space-y-2">
          <div className="text-xs font-bold uppercase tracking-wide text-[#525C6E]">
            Key Concept Relationships
          </div>
          <div className="flex flex-wrap gap-2">
            {relationships.map((rel, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] px-3 py-2 text-xs text-[#141B29]"
              >
                <strong>{rel.fromTitle}</strong>{' '}
                <span className="text-[#2B59C3]">→ ({rel.label}) →</span>{' '}
                <strong>{rel.toTitle}</strong>
              </div>
            ))}
          </div>
        </div>
      )}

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
  );
}
