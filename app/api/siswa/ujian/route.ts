import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getExam, saveAttempt } from "@/lib/ujian";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || session.role !== "siswa") {
    return NextResponse.json({ error: "Masuk sebagai siswa dulu." }, { status: 401 });
  }

  let body: { examId?: string; answers?: Record<string, string> };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }

  const exam = getExam(body.examId ?? "");
  if (!exam) {
    return NextResponse.json({ error: "Ujian tidak ditemukan." }, { status: 404 });
  }

  const answers: Record<string, string> = {};
  for (const question of exam.questions) {
    const chosen = body.answers?.[question.id];
    answers[question.id] = typeof chosen === "string" ? chosen : "";
  }

  const attempt = await saveAttempt(session.username, exam, answers);
  const review = exam.questions.map((question) => ({
    id: question.id,
    prompt: question.prompt,
    choices: question.choices,
    answer: question.answer,
    chosen: answers[question.id] ?? "",
  }));

  return NextResponse.json({
    score: attempt.score,
    total: attempt.total,
    finishedAt: attempt.finishedAt,
    review,
  });
}
