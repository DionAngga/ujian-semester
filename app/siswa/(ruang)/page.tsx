import Link from "next/link";
import type { Metadata } from "next";
import { getSession } from "@/lib/auth";
import { EXAMS, formatDeadline, readAttempts } from "@/lib/ujian";

export const metadata: Metadata = { title: "Siswa" };

export const dynamic = "force-dynamic";

export default async function SiswaPage() {
  const session = await getSession();
  const attempts = await readAttempts(session?.username ?? "");
  const byExam = new Map(attempts.map((item) => [item.examId, item]));
  const done = EXAMS.filter((exam) => byExam.has(exam.id));
  const average = done.length
    ? Math.round(done.reduce((sum, exam) => sum + ((byExam.get(exam.id)?.score ?? 0) / exam.questions.length) * 100, 0) / done.length)
    : 0;
  const active = EXAMS.filter((exam) => !byExam.has(exam.id) && new Date(exam.deadline).getTime() > Date.now()).sort(
    (a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime(),
  );

  return (
    <div>
      <p className="text-xs uppercase tracking-[0.16em] text-moss">Dasbor</p>
      <h1 className="mt-2 font-serif text-3xl sm:text-4xl lg:text-5xl">Latihan dan ujian</h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink/70 sm:text-base">
        Kerjakan soal Matematika. Nilai muncul otomatis setelah kamu mengumpulkan jawaban.
      </p>

      <section className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <article className="rounded-3xl border border-line bg-card p-5">
          <p className="text-sm text-ink/60">Total latihan dikerjakan</p>
          <p className="mt-2 font-serif text-4xl">{done.length}</p>
        </article>
        <article className="rounded-3xl border border-line bg-card p-5">
          <p className="text-sm text-ink/60">Nilai rata-rata</p>
          <p className="mt-2 font-serif text-4xl">{average}</p>
        </article>
        <article className="rounded-3xl border border-line bg-card p-5 sm:col-span-2 xl:col-span-1">
          <p className="text-sm text-ink/60">Jadwal ujian aktif</p>
          <p className="mt-2 font-serif text-2xl leading-tight">{active[0] ? active[0].title : "Tidak ada"}</p>
          <p className="mt-1 text-sm text-ink/60">{active[0] ? formatDeadline(active[0].deadline) : "Semua jadwal sudah lewat atau selesai"}</p>
        </article>
      </section>

      <section className="mt-8">
        <h2 className="font-serif text-2xl sm:text-3xl">Daftar latihan dan ujian</h2>
        <ul className="mt-4 grid gap-3">
          {EXAMS.map((exam) => {
            const attempt = byExam.get(exam.id);
            return (
              <li key={exam.id} className="rounded-3xl border border-line bg-card p-4 sm:p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-xs uppercase tracking-[0.14em] text-moss">{exam.subject}</p>
                    <h3 className="mt-1 break-words font-serif text-2xl">{exam.title}</h3>
                    <p className="mt-2 text-sm text-ink/70">
                      {attempt ? `Selesai · nilai ${attempt.score}/${attempt.total}` : "Belum dikerjakan"}
                      {" · "}
                      Tenggat {formatDeadline(exam.deadline)}
                    </p>
                  </div>
                  <Link
                    href={`/siswa/ujian/${exam.id}`}
                    className="inline-flex min-h-11 items-center justify-center rounded-full bg-moss px-5 py-2 text-center text-paper hover:bg-mossdeep"
                  >
                    {attempt ? "Lihat Hasil" : "Kerjakan"}
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
