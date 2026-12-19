import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckSquare,
  ChevronDown,
  ChevronUp,
  FileText,
  FileUp,
  FolderPlus,
  Search,
  Sparkles,
  Square,
  Trash2,
} from 'lucide-react';
import { AuthGate } from '../components/AuthGate';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  SubjectBadge,
} from '../components/States';
import { useOptionalAuth } from '../context/AuthContext';
import { useStudy } from '../context/StudyContext';
import type { SourceChunk, SourceKind, SubjectArea } from '../types';

export function SourcesPage() {
  const auth = useOptionalAuth();
  const {
    sources,
    toggleSourceSelection,
    addSource,
    deleteSource,
    uploadSourceFile,
    fetchSourceChunks,
    backendConnected,
    backendInfo,
    serverSourceIds,
  } = useStudy();

  const needsSignInForUpload = Boolean(
    (auth?.isSupabaseConfigured || backendInfo?.persistenceMode === 'supabase') &&
      !auth?.user
  );

  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState<SubjectArea | 'All'>('All');
  const [activeForm, setActiveForm] = useState<'none' | 'upload' | 'manual'>('none');

  // Upload form state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadSubject, setUploadSubject] = useState<SubjectArea>('Physics');
  const [uploadTopics, setUploadTopics] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);

  // Manual source state
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState<SubjectArea>('Physics');
  const [kind, setKind] = useState<SourceKind>('notes');
  const [topicsInput, setTopicsInput] = useState('');
  const [summary, setSummary] = useState('');

  // Chunk inspection state
  const [expandedSourceId, setExpandedSourceId] = useState<string | null>(null);
  const [chunksBySource, setChunksBySource] = useState<Record<string, SourceChunk[]>>({});
  const [loadingChunksFor, setLoadingChunksFor] = useState<string | null>(null);

  const filtered = useMemo(
    () =>
      sources.filter((src) => {
        if (subjectFilter !== 'All' && src.subject !== subjectFilter) return false;
        if (search.trim()) {
          const q = search.toLowerCase();
          return (
            src.title.toLowerCase().includes(q) ||
            src.summary.toLowerCase().includes(q) ||
            src.topics.some((t) => t.toLowerCase().includes(q))
          );
        }
        return true;
      }),
    [sources, subjectFilter, search]
  );

  const selectedCount = sources.filter((s) => s.selected).length;

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadError(null);
    setUploadNotice(null);

    if (!selectedFile) {
      setUploadError('Choose a PDF, TXT, or Markdown file to upload.');
      return;
    }
    if (needsSignInForUpload) {
      setUploadError('Sign in with your Supabase account before uploading documents.');
      return;
    }

    const ext = selectedFile.name.split('.').pop()?.toLowerCase() ?? '';
    if (!['pdf', 'txt', 'md', 'markdown'].includes(ext)) {
      setUploadError('Only .pdf, .txt, .md, and .markdown files are allowed.');
      return;
    }
    if (selectedFile.size > 5 * 1024 * 1024) {
      setUploadError('File exceeds the 5 MB upload limit.');
      return;
    }

    setUploading(true);
    try {
      const result = await uploadSourceFile({
        file: selectedFile,
        subject: uploadSubject,
        title: uploadTitle.trim() || undefined,
        topics: uploadTopics.trim() || undefined,
      });
      setChunksBySource((prev) => ({
        ...prev,
        [result.source.id]: result.chunks,
      }));
      setUploadNotice(
        `Uploaded "${result.source.title}" and extracted ${result.chunks.length} chunk(s).`
      );
      setSelectedFile(null);
      setUploadTitle('');
      setUploadTopics('');
      setActiveForm('none');
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : 'Failed to upload and extract document.'
      );
    } finally {
      setUploading(false);
    }
  };

  const handleAddSource = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    addSource({
      title: title.trim(),
      kind,
      subject,
      topics: topicsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      summary: summary.trim() || 'Student-added study material for practice and notes.',
      selected: true,
    });
    setTitle('');
    setTopicsInput('');
    setSummary('');
    setActiveForm('none');
  };

  const handleInspectChunks = async (sourceId: string) => {
    if (expandedSourceId === sourceId) {
      setExpandedSourceId(null);
      return;
    }
    setExpandedSourceId(sourceId);
    if (!chunksBySource[sourceId] && backendConnected && serverSourceIds.includes(sourceId)) {
      setLoadingChunksFor(sourceId);
      try {
        const chunks = await fetchSourceChunks(sourceId);
        setChunksBySource((prev) => ({ ...prev, [sourceId]: chunks }));
      } catch {
        setChunksBySource((prev) => ({ ...prev, [sourceId]: [] }));
      } finally {
        setLoadingChunksFor(null);
      }
    }
  };

  const handleDeleteSource = async (sourceId: string) => {
    try {
      await deleteSource(sourceId);
      if (expandedSourceId === sourceId) {
        setExpandedSourceId(null);
      }
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Failed to delete source.'
      );
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Study Materials"
        title="Syllabus & Question Sources"
        description="Upload text-based PDF, TXT, or Markdown study material for server-side extraction and chunking, or select existing demo sheets for AI Studio."
        actions={
          <>
            <button
              type="button"
              onClick={() =>
                setActiveForm((v) => (v === 'upload' ? 'none' : 'upload'))
              }
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#2B59C3] px-4 py-2 text-sm font-bold text-white hover:bg-[#1E449E]"
            >
              <FileUp className="h-4 w-4" aria-hidden="true" />
              <span>Upload PDF / TXT / MD</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setActiveForm((v) => (v === 'manual' ? 'none' : 'manual'))
              }
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#141B29] px-4 py-2 text-sm font-bold text-white hover:bg-[#232D42]"
            >
              <FolderPlus className="h-4 w-4" aria-hidden="true" />
              <span>Add Quick Note</span>
            </button>
            <Link
              to="/ai-studio"
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#D95D39] px-4 py-2 text-sm font-bold text-white hover:bg-[#B84422]"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>Use {selectedCount} in Studio</span>
            </Link>
          </>
        }
      />

      {uploadNotice && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-[#13795B]/30 bg-[#13795B]/10 px-4 py-3 text-xs font-semibold text-[#13795B]"
        >
          {uploadNotice}
        </div>
      )}

      {needsSignInForUpload && (
        <AuthGate
          compact
          title="Sign in to upload & persist private study documents"
          description="Supabase authentication is active. Sign in to store uploaded PDFs and chunks in your personal workspace."
        />
      )}

      {activeForm === 'upload' && (
        <form
          onSubmit={handleUploadSubmit}
          className="study-card space-y-4 p-5"
          aria-label="Upload PDF, TXT, or Markdown study source"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#141B29]">
              Upload Study Document (PDF, TXT, Markdown)
            </h2>
            <span className="font-mono text-xs text-[#525C6E]">
              Max 5 MB · Scanned image-only PDFs rejected
            </span>
          </div>

          {!backendConnected && (
            <div
              role="note"
              className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950"
            >
              Express backend server is currently offline. Start both frontend and backend with{' '}
              <code className="font-mono font-semibold">npm run dev:all</code> to extract PDF, TXT, and Markdown files on the server, or use{' '}
              <strong>Add Quick Note</strong> offline.
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block text-xs font-semibold text-[#525C6E] sm:col-span-2">
              Choose File (.pdf, .txt, .md)
              <input
                type="file"
                accept=".pdf,.txt,.md,.markdown,application/pdf,text/plain,text/markdown"
                onChange={(e) => {
                  setSelectedFile(e.target.files?.[0] ?? null);
                  setUploadError(null);
                }}
                className="mt-1 block w-full rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] px-3 py-2 text-xs text-[#141B29]"
              />
            </label>
            <label className="block text-xs font-semibold text-[#525C6E]">
              Subject
              <select
                value={uploadSubject}
                onChange={(e) => setUploadSubject(e.target.value as SubjectArea)}
                className="mt-1 w-full rounded-xl border border-[#E4DFD3] bg-white px-3 py-2 text-sm text-[#141B29]"
              >
                <option value="Physics">Physics</option>
                <option value="Mathematics">Mathematics</option>
                <option value="Chemistry">Chemistry</option>
                <option value="Biology">Biology</option>
              </select>
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-[#525C6E]">
              Optional Title
              <input
                type="text"
                value={uploadTitle}
                onChange={(e) => setUploadTitle(e.target.value)}
                placeholder="Defaults to filename"
                className="mt-1 w-full rounded-xl border border-[#E4DFD3] bg-white px-3 py-2 text-sm text-[#141B29]"
              />
            </label>
            <label className="block text-xs font-semibold text-[#525C6E]">
              Topics (comma-separated)
              <input
                type="text"
                value={uploadTopics}
                onChange={(e) => setUploadTopics(e.target.value)}
                placeholder="Electrostatics, Gauss Law"
                className="mt-1 w-full rounded-xl border border-[#E4DFD3] bg-white px-3 py-2 text-sm text-[#141B29]"
              />
            </label>
          </div>

          {uploading && (
            <LoadingState
              title="Extracting and chunking document on server…"
              description="Validating file signature, extracting text safely, and preserving chunk references."
            />
          )}

          {uploadError && (
            <ErrorState
              title="Upload could not be processed"
              description={uploadError}
              onRetry={() => setUploadError(null)}
              retryLabel="Dismiss"
            />
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setActiveForm('none')}
              className="rounded-xl border border-[#E4DFD3] bg-white px-4 py-2 text-xs font-bold text-[#141B29]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploading || needsSignInForUpload}
              className="rounded-xl bg-[#2B59C3] px-5 py-2 text-xs font-bold text-white disabled:opacity-50"
            >
              {uploading ? 'Uploading…' : 'Upload & Extract'}
            </button>
          </div>
        </form>
      )}

      {activeForm === 'manual' && (
        <form
          onSubmit={handleAddSource}
          className="study-card space-y-4 p-5"
          aria-label="Add custom text source"
        >
          <h2 className="text-base font-bold text-[#141B29]">
            Add Written Syllabus or Note Source
          </h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block text-xs font-semibold text-[#525C6E] sm:col-span-2">
              Source Title
              <input
                required
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Thermodynamics Second Law Summary"
                className="mt-1 w-full rounded-xl border border-[#E4DFD3] bg-white px-3 py-2 text-sm text-[#141B29]"
              />
            </label>
            <label className="block text-xs font-semibold text-[#525C6E]">
              Subject
              <select
                value={subject}
                onChange={(e) => setSubject(e.target.value as SubjectArea)}
                className="mt-1 w-full rounded-xl border border-[#E4DFD3] bg-white px-3 py-2 text-sm text-[#141B29]"
              >
                <option value="Physics">Physics</option>
                <option value="Mathematics">Mathematics</option>
                <option value="Chemistry">Chemistry</option>
                <option value="Biology">Biology</option>
              </select>
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-[#525C6E]">
              Source Type
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as SourceKind)}
                className="mt-1 w-full rounded-xl border border-[#E4DFD3] bg-white px-3 py-2 text-sm text-[#141B29]"
              >
                <option value="notes">Personal Notes</option>
                <option value="syllabus">Syllabus / Formula Sheet</option>
                <option value="question-bank">Question Bank</option>
                <option value="pdf">Written PDF Excerpt</option>
              </select>
            </label>
            <label className="block text-xs font-semibold text-[#525C6E]">
              Topics (comma-separated)
              <input
                type="text"
                value={topicsInput}
                onChange={(e) => setTopicsInput(e.target.value)}
                placeholder="Carnot Cycle, Entropy, PV Work"
                className="mt-1 w-full rounded-xl border border-[#E4DFD3] bg-white px-3 py-2 text-sm text-[#141B29]"
              />
            </label>
          </div>
          <label className="block text-xs font-semibold text-[#525C6E]">
            Summary / Key Concepts
            <textarea
              rows={2}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Paste key formulas or chapter scope..."
              className="mt-1 w-full rounded-xl border border-[#E4DFD3] bg-white px-3 py-2 text-sm text-[#141B29]"
            />
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setActiveForm('none')}
              className="rounded-xl border border-[#E4DFD3] bg-white px-4 py-2 text-sm font-semibold text-[#141B29]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#141B29] px-5 py-2 text-sm font-bold text-white"
            >
              Add Source
            </button>
          </div>
        </form>
      )}

      {/* Search & Filter */}
      <section className="study-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#525C6E]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search study sources"
            placeholder="Search sources by title or topic…"
            className="min-h-[40px] w-full rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] pl-9 pr-3 text-sm text-[#141B29]"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(['All', 'Physics', 'Mathematics', 'Chemistry', 'Biology'] as const).map((sub) => (
            <button
              key={sub}
              type="button"
              onClick={() => setSubjectFilter(sub)}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${
                subjectFilter === sub
                  ? 'border-[#141B29] bg-[#141B29] text-white'
                  : 'border-[#E4DFD3] bg-white text-[#525C6E]'
              }`}
            >
              {sub}
            </button>
          ))}
        </div>
      </section>

      {filtered.length === 0 ? (
        <EmptyState
          title="No sources found"
          description="No study sources match your current search or subject filter."
          actionLabel="Clear Filters"
          onAction={() => {
            setSearch('');
            setSubjectFilter('All');
          }}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((source) => {
            const isExpanded = expandedSourceId === source.id;
            const loadedChunks = chunksBySource[source.id];
            const isServerBacked = serverSourceIds.includes(source.id);
            return (
              <article
                key={source.id}
                className={`study-card flex flex-col justify-between p-5 transition ${
                  source.selected ? 'ring-1 ring-[#13795B]/40' : 'opacity-90'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <SubjectBadge subject={source.subject} />
                      <span className="inline-flex items-center gap-1 rounded-md bg-[#F3EFE6] px-2 py-0.5 text-xs font-medium text-[#525C6E]">
                        <FileText className="h-3 w-3" aria-hidden="true" />
                        {source.kind}
                      </span>
                      {source.isDemo ? (
                        <span className="rounded-md border border-[#E4DFD3] px-2 py-0.5 text-[11px] font-semibold text-[#525C6E]">
                          Demo
                        </span>
                      ) : isServerBacked ? (
                        <span className="rounded-md border border-[#13795B]/30 bg-[#13795B]/10 px-2 py-0.5 text-[11px] font-semibold text-[#13795B]">
                          Uploaded
                        </span>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleSourceSelection(source.id)}
                        aria-pressed={source.selected}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold ${
                          source.selected
                            ? 'border-[#13795B] bg-[#13795B]/10 text-[#13795B]'
                            : 'border-[#E4DFD3] bg-white text-[#525C6E]'
                        }`}
                      >
                        {source.selected ? (
                          <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Square className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{source.selected ? 'Active' : 'Include'}</span>
                      </button>
                      {!source.isDemo && (
                        <button
                          type="button"
                          onClick={() => handleDeleteSource(source.id)}
                          aria-label={`Delete ${source.title}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#E4DFD3] bg-white text-[#525C6E] hover:border-rose-300 hover:text-rose-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>

                  <h2 className="mt-3 text-base font-bold text-[#141B29]">
                    {source.title}
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#525C6E]">
                    {source.summary}
                  </p>
                </div>

                <div className="mt-4 space-y-3 border-t border-[#EFEAE0] pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      {source.topics.map((topic) => (
                        <span
                          key={topic}
                          className="rounded-full border border-[#E4DFD3] bg-[#FAF8F4] px-2.5 py-0.5 text-[11px] font-medium text-[#2D3648]"
                        >
                          {topic}
                        </span>
                      ))}
                    </div>
                    <div className="flex items-center gap-2 font-mono text-[11px] text-[#525C6E]">
                      {source.pageCount ? <span>{source.pageCount} pp</span> : null}
                      {source.chunkCount ? <span>· {source.chunkCount} chunks</span> : null}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    {backendConnected && isServerBacked ? (
                      <button
                        type="button"
                        onClick={() => handleInspectChunks(source.id)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#2B59C3] hover:underline"
                      >
                        {isExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{isExpanded ? 'Hide Extracted Chunks' : 'Inspect Chunks'}</span>
                      </button>
                    ) : (
                      <span />
                    )}

                    <Link
                      to={`/ai-studio?sourceId=${encodeURIComponent(source.id)}`}
                      onClick={() => {
                        if (!source.selected) toggleSourceSelection(source.id);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#D95D39] hover:underline"
                    >
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Open in Studio →</span>
                    </Link>
                  </div>

                  {isExpanded && (
                    <div className="space-y-2 rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] p-3">
                      {loadingChunksFor === source.id ? (
                        <p className="text-xs text-[#525C6E]">Loading chunks…</p>
                      ) : loadedChunks && loadedChunks.length > 0 ? (
                        loadedChunks.map((chk) => (
                          <div
                            key={chk.id}
                            className="rounded-lg border border-[#E4DFD3] bg-white p-2.5 text-xs"
                          >
                            <div className="font-mono text-[11px] font-bold text-[#2B59C3]">
                              Chunk #{chk.chunkIndex}
                              {chk.pageNumber ? ` · Page ${chk.pageNumber}` : ''}
                            </div>
                            <p className="mt-1 text-[#2D3648] line-clamp-3">
                              {chk.content}
                            </p>
                          </div>
                        ))
                      ) : (
                        <p className="text-xs text-[#525C6E]">
                          No stored server chunks for this demo item.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
