import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { UjianRoom } from "@/components/UjianRoom";
import { getSession } from "@/lib/auth";
import { getExam, publicQuestions, readAttempts } from "@/lib/ujian";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const exam = getExam(id);
  return { title: exam?.title ?? "Ujian" };
}

export default async function UjianPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const exam = getExam(id);
  if (!exam) notFound();
  const session = await getSession();
  const attempts = await readAttempts(session?.username ?? "");
  const attempt = attempts.find((item) => item.examId === exam.id) ?? null;
  const initialResult = attempt
    ? {
        score: attempt.score,
        total: attempt.total,
        review: exam.questions.map((question) => ({
          id: question.id,
          prompt: question.prompt,
          choices: question.choices,
          answer: question.answer,
          chosen: attempt.answers[question.id] ?? "",
        })),
      }
    : null;

  return (
    <div>
      <Link href="/siswa" className="text-sm text-moss">
        ← Dasbor
      </Link>
      <div className="mt-4">
        <UjianRoom
          examId={exam.id}
          title={exam.title}
          subject={exam.subject}
          minutes={exam.minutes}
          questions={publicQuestions(exam)}
          initialResult={initialResult}
        />
      </div>
    </div>
  );
}
