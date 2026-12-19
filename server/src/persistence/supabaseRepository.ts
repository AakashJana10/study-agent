import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { ServerConfig } from '../config/env.js';
import { AppError } from '../utils/errors.js';
import type {
  AuthContextUser,
  ChunkRef,
  CreateSourceUploadInput,
  LossReasonName,
  StoredChunk,
  StoredGeneratedContent,
  StoredMistake,
  StoredQuiz,
  StoredRevisionSchedule,
  StoredSource,
  StoredTestAttempt,
  StudyRepository,
  SubjectName,
} from './types.js';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuid(value: string | null | undefined): value is string {
  return typeof value === 'string' && UUID_REGEX.test(value);
}

export class SupabaseStudyRepository implements StudyRepository {
  private readonly url: string;
  private readonly anonKey: string;
  private readonly bucket: string;

  constructor(config: ServerConfig) {
    this.url = config.supabase.url;
    this.anonKey = config.supabase.anonKey;
    this.bucket = config.supabase.storageBucket;
  }

  // Always scope client calls with the caller's verified JWT so PostgreSQL RLS policies enforce auth.uid() = user_id.
  private getUserClient(user: AuthContextUser): SupabaseClient {
    if (!user.accessToken) {
      throw new AppError(401, 'UNAUTHORIZED', 'Missing Supabase access token.');
    }
    return createClient(this.url, this.anonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
      global: {
        headers: {
          Authorization: `Bearer ${user.accessToken}`,
        },
      },
    });
  }

  private mapSourceRow(row: Record<string, unknown>): StoredSource {
    return {
      id: String(row.id),
      userId: String(row.user_id),
      title: String(row.title),
      kind: row.kind as StoredSource['kind'],
      subject: row.subject as SubjectName,
      topics: Array.isArray(row.topics) ? (row.topics as string[]) : [],
      summary: String(row.summary ?? ''),
      mimeType: row.mime_type ? String(row.mime_type) : null,
      fileSizeBytes:
        typeof row.file_size_bytes === 'number' ? row.file_size_bytes : null,
      storagePath: row.storage_path ? String(row.storage_path) : null,
      extractedTextLength: Number(row.extracted_text_length ?? 0),
      pageCount: typeof row.page_count === 'number' ? row.page_count : null,
      chunkCount: Number(row.chunk_count ?? 0),
      selected: Boolean(row.selected),
      createdAt: String(row.created_at),
      isDemo: false,
    };
  }

  public async listSources(user: AuthContextUser): Promise<StoredSource[]> {
    const db = this.getUserClient(user);
    const { data, error } = await db
      .from('sources')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) {
      throw new AppError(500, 'DB_READ_FAILED', 'Failed to list sources.');
    }
    return (data ?? []).map((r) => this.mapSourceRow(r));
  }

  public async getSourceWithChunks(
    user: AuthContextUser,
    sourceId: string
  ): Promise<{ source: StoredSource; chunks: StoredChunk[] } | null> {
    if (!isUuid(sourceId)) return null;
    const db = this.getUserClient(user);
    const { data: src, error: srcErr } = await db
      .from('sources')
      .select('*')
      .eq('id', sourceId)
      .maybeSingle();

    if (srcErr) {
      throw new AppError(500, 'DB_READ_FAILED', 'Failed to load source.');
    }
    if (!src) return null;

    const { data: chunkRows, error: chkErr } = await db
      .from('source_chunks')
      .select('*')
      .eq('source_id', sourceId)
      .order('chunk_index', { ascending: true });

    if (chkErr) {
      throw new AppError(500, 'DB_READ_FAILED', 'Failed to load source chunks.');
    }

    return {
      source: this.mapSourceRow(src),
      chunks: (chunkRows ?? []).map((c) => ({
        id: String(c.id),
        userId: String(c.user_id),
        sourceId: String(c.source_id),
        chunkIndex: Number(c.chunk_index),
        pageNumber: typeof c.page_number === 'number' ? c.page_number : null,
        charStart: Number(c.char_start),
        charEnd: Number(c.char_end),
        content: String(c.content),
      })),
    };
  }

  public async createSourceWithUpload(
    user: AuthContextUser,
    input: CreateSourceUploadInput
  ): Promise<{ source: StoredSource; chunks: StoredChunk[] }> {
    const db = this.getUserClient(user);
    const storagePath = `${user.userId}/${input.id}/${input.safeFilename}`;

    const { error: uploadError } = await db.storage
      .from(this.bucket)
      .upload(storagePath, input.fileBuffer, {
        contentType: input.mimeType,
        upsert: false,
      });

    if (uploadError) {
      throw new AppError(
        502,
        'STORAGE_UPLOAD_FAILED',
        'Failed to store uploaded study document.'
      );
    }

    const { data: insertedSource, error: srcErr } = await db
      .from('sources')
      .insert({
        id: input.id,
        user_id: user.userId,
        title: input.title,
        kind: input.kind,
        subject: input.subject,
        topics: input.topics,
        summary: input.summary,
        mime_type: input.mimeType,
        file_size_bytes: input.fileSizeBytes,
        storage_path: storagePath,
        extracted_text_length: input.extractedTextLength,
        page_count: input.pageCount,
        chunk_count: input.chunks.length,
        selected: true,
      })
      .select()
      .single();

    if (srcErr || !insertedSource) {
      await db.storage.from(this.bucket).remove([storagePath]);
      throw new AppError(500, 'DB_WRITE_FAILED', 'Failed to save source record.');
    }

    const chunkPayload = input.chunks.map((c) => ({
      user_id: user.userId,
      source_id: input.id,
      chunk_index: c.chunkIndex,
      page_number: c.pageNumber,
      char_start: c.charStart,
      char_end: c.charEnd,
      content: c.content,
    }));

    const { data: insertedChunks, error: chkErr } = await db
      .from('source_chunks')
      .insert(chunkPayload)
      .select();

    if (chkErr) {
      await db.from('sources').delete().eq('id', input.id);
      await db.storage.from(this.bucket).remove([storagePath]);
      throw new AppError(500, 'DB_WRITE_FAILED', 'Failed to save source chunks.');
    }

    return {
      source: this.mapSourceRow(insertedSource),
      chunks: (insertedChunks ?? []).map((c) => ({
        id: String(c.id),
        userId: String(c.user_id),
        sourceId: String(c.source_id),
        chunkIndex: Number(c.chunk_index),
        pageNumber: typeof c.page_number === 'number' ? c.page_number : null,
        charStart: Number(c.char_start),
        charEnd: Number(c.char_end),
        content: String(c.content),
      })),
    };
  }

  public async toggleSourceSelection(
    user: AuthContextUser,
    sourceId: string
  ): Promise<StoredSource | null> {
    if (!isUuid(sourceId)) return null;
    const db = this.getUserClient(user);
    const { data: current } = await db
      .from('sources')
      .select('selected')
      .eq('id', sourceId)
      .maybeSingle();
    if (!current) return null;

    const { data: updated, error } = await db
      .from('sources')
      .update({ selected: !current.selected })
      .eq('id', sourceId)
      .select()
      .single();

    if (error || !updated) return null;
    return this.mapSourceRow(updated);
  }

  public async deleteSource(
    user: AuthContextUser,
    sourceId: string
  ): Promise<boolean> {
    if (!isUuid(sourceId)) return false;
    const db = this.getUserClient(user);
    const { data: existing } = await db
      .from('sources')
      .select('storage_path')
      .eq('id', sourceId)
      .maybeSingle();
    if (!existing) return false;

    const { error } = await db.from('sources').delete().eq('id', sourceId);
    if (error) {
      throw new AppError(500, 'DB_DELETE_FAILED', 'Failed to delete source.');
    }
    if (existing.storage_path) {
      await db.storage.from(this.bucket).remove([String(existing.storage_path)]);
    }
    return true;
  }

  public async saveGeneratedContent(
    user: AuthContextUser,
    input: Omit<StoredGeneratedContent, 'id' | 'userId' | 'createdAt' | 'isDemo'>
  ): Promise<StoredGeneratedContent> {
    const db = this.getUserClient(user);
    const { data, error } = await db
      .from('generated_content')
      .insert({
        user_id: user.userId,
        source_id: isUuid(input.sourceId) ? input.sourceId : null,
        content_type: input.contentType,
        subject: input.subject,
        topic: input.topic,
        title: input.title,
        provider: input.provider,
        model_id: input.modelId,
        chunk_refs: input.chunkRefs,
        payload: input.payload,
      })
      .select()
      .single();

    if (error || !data) {
      throw new AppError(500, 'DB_WRITE_FAILED', 'Failed to save generated study content.');
    }

    return {
      id: String(data.id),
      userId: String(data.user_id),
      sourceId: data.source_id ? String(data.source_id) : null,
      contentType: data.content_type as StoredGeneratedContent['contentType'],
      subject: data.subject as SubjectName,
      topic: String(data.topic),
      title: String(data.title),
      provider: data.provider as StoredGeneratedContent['provider'],
      modelId: String(data.model_id),
      chunkRefs: (data.chunk_refs ?? []) as ChunkRef[],
      payload: (data.payload ?? {}) as Record<string, unknown>,
      createdAt: String(data.created_at),
      isDemo: false,
    };
  }

  public async listGeneratedContent(
    user: AuthContextUser
  ): Promise<StoredGeneratedContent[]> {
    const db = this.getUserClient(user);
    const { data, error } = await db
      .from('generated_content')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) {
      throw new AppError(500, 'DB_READ_FAILED', 'Failed to list generated content.');
    }
    return (data ?? []).map((row) => ({
      id: String(row.id),
      userId: String(row.user_id),
      sourceId: row.source_id ? String(row.source_id) : null,
      contentType: row.content_type as StoredGeneratedContent['contentType'],
      subject: row.subject as SubjectName,
      topic: String(row.topic),
      title: String(row.title),
      provider: row.provider as StoredGeneratedContent['provider'],
      modelId: String(row.model_id),
      chunkRefs: (row.chunk_refs ?? []) as ChunkRef[],
      payload: (row.payload ?? {}) as Record<string, unknown>,
      createdAt: String(row.created_at),
      isDemo: false,
    }));
  }

  public async updateGeneratedContent(
    user: AuthContextUser,
    contentId: string,
    patch: Partial<Pick<StoredGeneratedContent, 'title' | 'topic' | 'payload'>>
  ): Promise<StoredGeneratedContent | null> {
    if (!isUuid(contentId)) return null;
    const db = this.getUserClient(user);
    const updateFields: Record<string, unknown> = {};
    if (patch.title !== undefined) updateFields.title = patch.title;
    if (patch.topic !== undefined) updateFields.topic = patch.topic;
    if (patch.payload !== undefined) updateFields.payload = patch.payload;

    const { data, error } = await db
      .from('generated_content')
      .update(updateFields)
      .eq('id', contentId)
      .select()
      .maybeSingle();

    if (error) {
      throw new AppError(500, 'DB_WRITE_FAILED', 'Failed to update generated content.');
    }
    if (!data) return null;

    return {
      id: String(data.id),
      userId: String(data.user_id),
      sourceId: data.source_id ? String(data.source_id) : null,
      contentType: data.content_type as StoredGeneratedContent['contentType'],
      subject: data.subject as SubjectName,
      topic: String(data.topic),
      title: String(data.title),
      provider: data.provider as StoredGeneratedContent['provider'],
      modelId: String(data.model_id),
      chunkRefs: (data.chunk_refs ?? []) as ChunkRef[],
      payload: (data.payload ?? {}) as Record<string, unknown>,
      createdAt: String(data.created_at),
      isDemo: false,
    };
  }

  public async deleteGeneratedContent(
    user: AuthContextUser,
    contentId: string
  ): Promise<boolean> {
    if (!isUuid(contentId)) return false;
    const db = this.getUserClient(user);
    const { data: existing } = await db
      .from('generated_content')
      .select('id')
      .eq('id', contentId)
      .maybeSingle();
    if (!existing) return false;
    const { error } = await db
      .from('generated_content')
      .delete()
      .eq('id', contentId);
    if (error) {
      throw new AppError(500, 'DB_DELETE_FAILED', 'Failed to delete generated content.');
    }
    return true;
  }

  public async saveQuiz(
    user: AuthContextUser,
    input: Omit<StoredQuiz, 'id' | 'userId' | 'createdAt' | 'isDemo'>
  ): Promise<StoredQuiz> {
    const db = this.getUserClient(user);
    const { data, error } = await db
      .from('quizzes')
      .insert({
        user_id: user.userId,
        source_id: isUuid(input.sourceId) ? input.sourceId : null,
        title: input.title,
        subject: input.subject,
        topic: input.topic,
        description: input.description,
        difficulty: input.difficulty,
        estimated_minutes: input.estimatedMinutes,
        provider: input.provider,
        model_id: input.modelId,
        chunk_refs: input.chunkRefs,
        questions: input.questions,
      })
      .select()
      .single();

    if (error || !data) {
      throw new AppError(500, 'DB_WRITE_FAILED', 'Failed to save generated quiz.');
    }

    return {
      id: String(data.id),
      userId: String(data.user_id),
      sourceId: data.source_id ? String(data.source_id) : null,
      title: String(data.title),
      subject: data.subject as SubjectName,
      topic: String(data.topic),
      description: String(data.description ?? ''),
      difficulty: data.difficulty as StoredQuiz['difficulty'],
      estimatedMinutes: Number(data.estimated_minutes),
      provider: data.provider as StoredQuiz['provider'],
      modelId: String(data.model_id),
      chunkRefs: (data.chunk_refs ?? []) as ChunkRef[],
      questions: (data.questions ?? []) as StoredQuiz['questions'],
      createdAt: String(data.created_at),
      isDemo: false,
    };
  }

  public async listQuizzes(user: AuthContextUser): Promise<StoredQuiz[]> {
    const db = this.getUserClient(user);
    const { data, error } = await db
      .from('quizzes')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) {
      throw new AppError(500, 'DB_READ_FAILED', 'Failed to list quizzes.');
    }
    return (data ?? []).map((row) => ({
      id: String(row.id),
      userId: String(row.user_id),
      sourceId: row.source_id ? String(row.source_id) : null,
      title: String(row.title),
      subject: row.subject as SubjectName,
      topic: String(row.topic),
      description: String(row.description ?? ''),
      difficulty: row.difficulty as StoredQuiz['difficulty'],
      estimatedMinutes: Number(row.estimated_minutes),
      provider: row.provider as StoredQuiz['provider'],
      modelId: String(row.model_id),
      chunkRefs: (row.chunk_refs ?? []) as ChunkRef[],
      questions: (row.questions ?? []) as StoredQuiz['questions'],
      createdAt: String(row.created_at),
      isDemo: false,
    }));
  }

  public async updateQuiz(
    user: AuthContextUser,
    quizId: string,
    patch: Partial<Pick<StoredQuiz, 'title' | 'topic' | 'description' | 'questions'>>
  ): Promise<StoredQuiz | null> {
    if (!isUuid(quizId)) return null;
    const db = this.getUserClient(user);
    const updateFields: Record<string, unknown> = {};
    if (patch.title !== undefined) updateFields.title = patch.title;
    if (patch.topic !== undefined) updateFields.topic = patch.topic;
    if (patch.description !== undefined) updateFields.description = patch.description;
    if (patch.questions !== undefined) updateFields.questions = patch.questions;

    const { data, error } = await db
      .from('quizzes')
      .update(updateFields)
      .eq('id', quizId)
      .select()
      .maybeSingle();

    if (error) {
      throw new AppError(500, 'DB_WRITE_FAILED', 'Failed to update quiz.');
    }
    if (!data) return null;

    return {
      id: String(data.id),
      userId: String(data.user_id),
      sourceId: data.source_id ? String(data.source_id) : null,
      title: String(data.title),
      subject: data.subject as SubjectName,
      topic: String(data.topic),
      description: String(data.description ?? ''),
      difficulty: data.difficulty as StoredQuiz['difficulty'],
      estimatedMinutes: Number(data.estimated_minutes),
      provider: data.provider as StoredQuiz['provider'],
      modelId: String(data.model_id),
      chunkRefs: (data.chunk_refs ?? []) as ChunkRef[],
      questions: (data.questions ?? []) as StoredQuiz['questions'],
      createdAt: String(data.created_at),
      isDemo: false,
    };
  }

  public async deleteQuiz(user: AuthContextUser, quizId: string): Promise<boolean> {
    if (!isUuid(quizId)) return false;
    const db = this.getUserClient(user);
    const { data: existing } = await db
      .from('quizzes')
      .select('id')
      .eq('id', quizId)
      .maybeSingle();
    if (!existing) return false;
    const { error } = await db.from('quizzes').delete().eq('id', quizId);
    if (error) {
      throw new AppError(500, 'DB_DELETE_FAILED', 'Failed to delete quiz.');
    }
    return true;
  }

  public async createAttempt(
    user: AuthContextUser,
    input: Omit<StoredTestAttempt, 'id' | 'userId' | 'createdAt' | 'isDemo'>
  ): Promise<StoredTestAttempt> {
    const db = this.getUserClient(user);
    const { data: attemptRow, error: attErr } = await db
      .from('test_attempts')
      .insert({
        user_id: user.userId,
        quiz_id: isUuid(input.quizId) ? input.quizId : null,
        title: input.title,
        mode: input.mode,
        subject: input.subject,
        started_at: input.startedAt,
        completed_at: input.completedAt,
        duration_seconds: input.durationSeconds,
        total_marks: input.totalMarks,
        scored_marks: input.scoredMarks,
        correct_count: input.correctCount,
        incorrect_count: input.incorrectCount,
        unanswered_count: input.unansweredCount,
      })
      .select()
      .single();

    if (attErr || !attemptRow) {
      throw new AppError(500, 'DB_WRITE_FAILED', 'Failed to record test attempt.');
    }

    if (input.questionResults.length > 0) {
      const responseRows = input.questionResults.map((r) => ({
        user_id: user.userId,
        attempt_id: attemptRow.id,
        question_id: r.questionId,
        selected_option_id: r.selectedOptionId,
        is_correct: r.isCorrect,
        time_spent_seconds: r.timeSpentSeconds,
        marks_awarded: r.marksAwarded,
        loss_reason: r.lossReason ?? null,
      }));
      const { error: respErr } = await db
        .from('question_responses')
        .insert(responseRows);
      if (respErr) {
        throw new AppError(500, 'DB_WRITE_FAILED', 'Failed to save question responses.');
      }
    }

    return {
      id: String(attemptRow.id),
      userId: String(attemptRow.user_id),
      quizId: attemptRow.quiz_id ? String(attemptRow.quiz_id) : null,
      title: String(attemptRow.title),
      mode: attemptRow.mode as 'practice' | 'mock',
      subject: attemptRow.subject as StoredTestAttempt['subject'],
      startedAt: String(attemptRow.started_at),
      completedAt: String(attemptRow.completed_at),
      durationSeconds: Number(attemptRow.duration_seconds),
      totalMarks: Number(attemptRow.total_marks),
      scoredMarks: Number(attemptRow.scored_marks),
      correctCount: Number(attemptRow.correct_count),
      incorrectCount: Number(attemptRow.incorrect_count),
      unansweredCount: Number(attemptRow.unanswered_count),
      questionResults: input.questionResults,
      createdAt: String(attemptRow.created_at),
      isDemo: false,
    };
  }

  public async listAttempts(user: AuthContextUser): Promise<StoredTestAttempt[]> {
    const db = this.getUserClient(user);
    const { data: attempts, error } = await db
      .from('test_attempts')
      .select('*, question_responses(*)')
      .order('created_at', { ascending: false });

    if (error) {
      throw new AppError(500, 'DB_READ_FAILED', 'Failed to load test attempts.');
    }

    return (attempts ?? []).map((row) => ({
      id: String(row.id),
      userId: String(row.user_id),
      quizId: row.quiz_id ? String(row.quiz_id) : null,
      title: String(row.title),
      mode: row.mode as 'practice' | 'mock',
      subject: row.subject as StoredTestAttempt['subject'],
      startedAt: String(row.started_at),
      completedAt: String(row.completed_at),
      durationSeconds: Number(row.duration_seconds),
      totalMarks: Number(row.total_marks),
      scoredMarks: Number(row.scored_marks),
      correctCount: Number(row.correct_count),
      incorrectCount: Number(row.incorrect_count),
      unansweredCount: Number(row.unanswered_count),
      questionResults: Array.isArray(row.question_responses)
        ? row.question_responses.map((qr: Record<string, unknown>) => ({
            id: String(qr.id),
            questionId: String(qr.question_id),
            selectedOptionId: qr.selected_option_id
              ? String(qr.selected_option_id)
              : null,
            isCorrect: Boolean(qr.is_correct),
            timeSpentSeconds: Number(qr.time_spent_seconds ?? 0),
            marksAwarded: Number(qr.marks_awarded ?? 0),
            lossReason: qr.loss_reason
              ? (qr.loss_reason as LossReasonName)
              : undefined,
          }))
        : [],
      createdAt: String(row.created_at),
      isDemo: false,
    }));
  }

  public async createMistake(
    user: AuthContextUser,
    input: Omit<StoredMistake, 'id' | 'userId' | 'loggedAt' | 'reviewCount' | 'isDemo'>
  ): Promise<StoredMistake> {
    const db = this.getUserClient(user);
    const { data, error } = await db
      .from('mistakes')
      .insert({
        user_id: user.userId,
        attempt_id: isUuid(input.attemptId) ? input.attemptId : null,
        source_id: isUuid(input.sourceId) ? input.sourceId : null,
        question_id: input.questionId,
        subject: input.subject,
        topic: input.topic,
        question_prompt: input.questionPrompt,
        your_answer: input.yourAnswer,
        correct_answer: input.correctAnswer,
        loss_reason: input.lossReason,
        diagnosis_note: input.diagnosisNote,
        fix_rule: input.fixRule,
        status: input.status,
      })
      .select()
      .single();

    if (error || !data) {
      throw new AppError(500, 'DB_WRITE_FAILED', 'Failed to save mistake.');
    }

    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    await db.from('revision_schedules').insert({
      user_id: user.userId,
      mistake_id: data.id,
      target_type: 'mistake',
      target_ref_id: String(data.id),
      interval_days: 1,
      ease_factor: 2.5,
      due_at: tomorrow,
      completed: false,
    });

    return {
      id: String(data.id),
      userId: String(data.user_id),
      attemptId: data.attempt_id ? String(data.attempt_id) : null,
      sourceId: data.source_id ? String(data.source_id) : null,
      questionId: String(data.question_id),
      subject: data.subject as SubjectName,
      topic: String(data.topic),
      questionPrompt: String(data.question_prompt),
      yourAnswer: String(data.your_answer),
      correctAnswer: String(data.correct_answer),
      lossReason: data.loss_reason as LossReasonName,
      diagnosisNote: String(data.diagnosis_note),
      fixRule: String(data.fix_rule),
      status: data.status as StoredMistake['status'],
      reviewCount: Number(data.review_count ?? 0),
      loggedAt: String(data.logged_at).slice(0, 10),
      isDemo: false,
    };
  }

  public async updateMistake(
    user: AuthContextUser,
    mistakeId: string,
    patch: Partial<Pick<StoredMistake, 'status' | 'lossReason' | 'diagnosisNote'>>
  ): Promise<StoredMistake | null> {
    if (!isUuid(mistakeId)) return null;
    const db = this.getUserClient(user);
    const { data: existing } = await db
      .from('mistakes')
      .select('review_count')
      .eq('id', mistakeId)
      .maybeSingle();
    if (!existing) return null;

    const updateFields: Record<string, unknown> = {};
    if (patch.status) {
      updateFields.status = patch.status;
      updateFields.review_count = Number(existing.review_count ?? 0) + 1;
    }
    if (patch.lossReason) updateFields.loss_reason = patch.lossReason;
    if (patch.diagnosisNote !== undefined) {
      updateFields.diagnosis_note = patch.diagnosisNote;
    }

    const { data, error } = await db
      .from('mistakes')
      .update(updateFields)
      .eq('id', mistakeId)
      .select()
      .single();

    if (error || !data) return null;

    return {
      id: String(data.id),
      userId: String(data.user_id),
      attemptId: data.attempt_id ? String(data.attempt_id) : null,
      sourceId: data.source_id ? String(data.source_id) : null,
      questionId: String(data.question_id),
      subject: data.subject as SubjectName,
      topic: String(data.topic),
      questionPrompt: String(data.question_prompt),
      yourAnswer: String(data.your_answer),
      correctAnswer: String(data.correct_answer),
      lossReason: data.loss_reason as LossReasonName,
      diagnosisNote: String(data.diagnosis_note),
      fixRule: String(data.fix_rule),
      status: data.status as StoredMistake['status'],
      reviewCount: Number(data.review_count ?? 0),
      loggedAt: String(data.logged_at).slice(0, 10),
      isDemo: false,
    };
  }

  public async listMistakes(user: AuthContextUser): Promise<StoredMistake[]> {
    const db = this.getUserClient(user);
    const { data, error } = await db
      .from('mistakes')
      .select('*')
      .order('logged_at', { ascending: false });
    if (error) {
      throw new AppError(500, 'DB_READ_FAILED', 'Failed to list mistakes.');
    }
    return (data ?? []).map((row) => ({
      id: String(row.id),
      userId: String(row.user_id),
      attemptId: row.attempt_id ? String(row.attempt_id) : null,
      sourceId: row.source_id ? String(row.source_id) : null,
      questionId: String(row.question_id),
      subject: row.subject as SubjectName,
      topic: String(row.topic),
      questionPrompt: String(row.question_prompt),
      yourAnswer: String(row.your_answer),
      correctAnswer: String(row.correct_answer),
      lossReason: row.loss_reason as LossReasonName,
      diagnosisNote: String(row.diagnosis_note),
      fixRule: String(row.fix_rule),
      status: row.status as StoredMistake['status'],
      reviewCount: Number(row.review_count ?? 0),
      loggedAt: String(row.logged_at).slice(0, 10),
      isDemo: false,
    }));
  }

  public async createRevisionSchedule(
    user: AuthContextUser,
    input: Omit<StoredRevisionSchedule, 'id' | 'userId' | 'createdAt'>
  ): Promise<StoredRevisionSchedule> {
    const db = this.getUserClient(user);
    const { data, error } = await db
      .from('revision_schedules')
      .insert({
        user_id: user.userId,
        mistake_id: isUuid(input.mistakeId) ? input.mistakeId : null,
        target_type: input.targetType,
        target_ref_id: input.targetRefId,
        interval_days: input.intervalDays,
        ease_factor: input.easeFactor,
        due_at: input.dueAt,
        last_reviewed_at: input.lastReviewedAt,
        completed: input.completed,
      })
      .select()
      .single();

    if (error || !data) {
      throw new AppError(500, 'DB_WRITE_FAILED', 'Failed to save revision schedule.');
    }

    return {
      id: String(data.id),
      userId: String(data.user_id),
      mistakeId: data.mistake_id ? String(data.mistake_id) : null,
      targetType: data.target_type as StoredRevisionSchedule['targetType'],
      targetRefId: String(data.target_ref_id),
      intervalDays: Number(data.interval_days),
      easeFactor: Number(data.ease_factor),
      dueAt: String(data.due_at),
      lastReviewedAt: data.last_reviewed_at ? String(data.last_reviewed_at) : null,
      completed: Boolean(data.completed),
      createdAt: String(data.created_at),
    };
  }

  public async completeRevisionSchedule(
    user: AuthContextUser,
    scheduleId: string
  ): Promise<StoredRevisionSchedule | null> {
    if (!isUuid(scheduleId)) return null;
    const db = this.getUserClient(user);
    const { data: existing } = await db
      .from('revision_schedules')
      .select('*')
      .eq('id', scheduleId)
      .maybeSingle();
    if (!existing) return null;

    const now = new Date();
    const nextInterval = Math.min(30, Number(existing.interval_days ?? 1) * 2);
    const nextDue = new Date(
      now.getTime() + nextInterval * 24 * 60 * 60 * 1000
    ).toISOString();

    const { data, error } = await db
      .from('revision_schedules')
      .update({
        interval_days: nextInterval,
        last_reviewed_at: now.toISOString(),
        due_at: nextDue,
        completed: nextInterval >= 16,
      })
      .eq('id', scheduleId)
      .select()
      .single();

    if (error || !data) return null;

    return {
      id: String(data.id),
      userId: String(data.user_id),
      mistakeId: data.mistake_id ? String(data.mistake_id) : null,
      targetType: data.target_type as StoredRevisionSchedule['targetType'],
      targetRefId: String(data.target_ref_id),
      intervalDays: Number(data.interval_days),
      easeFactor: Number(data.ease_factor),
      dueAt: String(data.due_at),
      lastReviewedAt: data.last_reviewed_at ? String(data.last_reviewed_at) : null,
      completed: Boolean(data.completed),
      createdAt: String(data.created_at),
    };
  }

  public async listRevisionSchedules(
    user: AuthContextUser
  ): Promise<StoredRevisionSchedule[]> {
    const db = this.getUserClient(user);
    const { data, error } = await db
      .from('revision_schedules')
      .select('*')
      .order('due_at', { ascending: true });
    if (error) {
      throw new AppError(500, 'DB_READ_FAILED', 'Failed to list revision schedules.');
    }
    return (data ?? []).map((row) => ({
      id: String(row.id),
      userId: String(row.user_id),
      mistakeId: row.mistake_id ? String(row.mistake_id) : null,
      targetType: row.target_type as StoredRevisionSchedule['targetType'],
      targetRefId: String(row.target_ref_id),
      intervalDays: Number(row.interval_days),
      easeFactor: Number(row.ease_factor),
      dueAt: String(row.due_at),
      lastReviewedAt: row.last_reviewed_at ? String(row.last_reviewed_at) : null,
      completed: Boolean(row.completed),
      createdAt: String(row.created_at),
    }));
  }
}
