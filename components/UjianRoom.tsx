"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";

type Choice = { id: string; text: string };
type Question = { id: string; prompt: string; choices: Choice[] };
type Review = Question & { answer: string; chosen: string };

export function UjianRoom({
  examId,
  title,
  subject,
  minutes,
  questions,
  initialResult,
}: {
  examId: string;
  title: string;
  subject: string;
  minutes: number;
  questions: Question[];
  initialResult: { score: number; total: number; review: Review[] } | null;
}) {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [remaining, setRemaining] = useState(minutes * 60);
  const [result, setResult] = useState(initialResult);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const submitted = useRef(Boolean(initialResult));
  const answersRef = useRef(answers);
  answersRef.current = answers;
  const question = questions[index];

  const storageKey = `ujian-mulai-${examId}`;
  const finishRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    if (result) return;
    const saved = window.sessionStorage.getItem(storageKey);
    const started = saved ? Number(saved) : Date.now();
    if (!saved) window.sessionStorage.setItem(storageKey, String(started));
    const tick = () => {
      const left = Math.max(0, minutes * 60 - Math.floor((Date.now() - started) / 1000));
      setRemaining(left);
      if (left === 0) finishRef.current();
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [minutes, result, storageKey]);

  async function finish() {
    if (submitted.current) return;
    submitted.current = true;
    setPending(true);
    setError("");
    const response = await fetch("/api/siswa/ujian", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ examId, answers: answersRef.current }),
    });
    const data = (await response.json()) as {
      error?: string;
      score?: number;
      total?: number;
      review?: Review[];
    };
    setPending(false);
    if (!response.ok || data.score == null || data.total == null || !data.review) {
      submitted.current = false;
      setError(data.error ?? "Nilai gagal disimpan.");
      return;
    }
    window.sessionStorage.removeItem(storageKey);
    setResult({ score: data.score, total: data.total, review: data.review });
    router.refresh();
  }

  finishRef.current = () => {
    void finish();
  };

  const clock = useMemo(() => {
    const m = Math.floor(remaining / 60);
    const s = remaining % 60;
    return `${m}:${String(s).padStart(2, "0")}`;
  }, [remaining]);

  if (result) {
    const percent = Math.round((result.score / result.total) * 100);
    return (
      <div>
        <p className="text-xs uppercase tracking-[0.16em] text-moss">{subject}</p>
        <h1 className="mt-2 font-serif text-3xl sm:text-4xl">{title}</h1>
        <div className="mt-6 rounded-3xl border border-line bg-card p-6 text-center">
          <p className="text-sm text-ink/60">Nilai kamu</p>
          <p className="mt-2 font-serif text-5xl text-moss sm:text-6xl">
            {result.score}/{result.total}
          </p>
          <p className="mt-2 text-ink/70">{percent} dari 100</p>
        </div>
        <ul className="mt-6 space-y-4">
          {result.review.map((item, itemIndex) => {
            const correct = item.chosen === item.answer;
            return (
              <li key={item.id} className="rounded-3xl border border-line bg-card p-4 sm:p-5">
                <p className="text-sm text-ink/50">Soal {itemIndex + 1}</p>
                <p className="mt-1 text-base sm:text-lg">{item.prompt}</p>
                <p className={`mt-3 text-sm ${correct ? "text-moss" : "text-clay"}`}>
                  Jawabanmu: {item.chosen || "kosong"} · Kunci: {item.answer}
                </p>
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_15rem] lg:gap-6">
      <div className="min-w-0">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-[0.16em] text-moss">{subject}</p>
            <h1 className="mt-1 break-words font-serif text-3xl sm:text-4xl">{title}</h1>
          </div>
          <p className={`rounded-full px-4 py-2 text-lg font-medium tabular-nums ${remaining < 60 ? "bg-clay text-paper" : "bg-ink text-paper"}`}>
            {clock}
          </p>
        </div>
        <article className="mt-5 rounded-3xl border border-line bg-card p-4 sm:p-6">
          <p className="text-sm text-ink/50">
            Soal {index + 1} dari {questions.length}
          </p>
          <h2 className="mt-2 text-lg leading-snug sm:text-xl">{question.prompt}</h2>
          <div className="mt-5 grid gap-3">
            {question.choices.map((choice) => {
              const selected = answers[question.id] === choice.id;
              return (
                <button
                  key={choice.id}
                  type="button"
                  onClick={() => setAnswers((current) => ({ ...current, [question.id]: choice.id }))}
                  className={`min-h-12 rounded-2xl border px-4 py-3 text-left text-base ${
                    selected ? "border-moss bg-moss text-paper" : "border-line bg-white"
                  }`}
                >
                  {choice.id}. {choice.text}
                </button>
              );
            })}
          </div>
        </article>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            disabled={index === 0}
            onClick={() => setIndex((value) => Math.max(0, value - 1))}
            className="min-h-11 rounded-full border border-line bg-card px-4 py-2 disabled:opacity-40"
          >
            Sebelumnya
          </button>
          <button
            type="button"
            disabled={index === questions.length - 1}
            onClick={() => setIndex((value) => Math.min(questions.length - 1, value + 1))}
            className="min-h-11 rounded-full border border-line bg-card px-4 py-2 disabled:opacity-40"
          >
            Berikutnya
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => void finish()}
            className="min-h-11 rounded-full bg-moss px-4 py-2 text-paper disabled:opacity-60 sm:ml-auto"
          >
            {pending ? "Menilai…" : "Kumpulkan"}
          </button>
        </div>
        {error ? <p className="mt-3 text-sm text-clay">{error}</p> : null}
      </div>
      <nav className="mt-6 lg:mt-0" aria-label="Nomor soal">
        <p className="text-sm text-ink/60">Nomor soal</p>
        <div className="mt-3 grid grid-cols-5 gap-2 sm:grid-cols-8 lg:grid-cols-4">
          {questions.map((item, itemIndex) => {
            const answered = Boolean(answers[item.id]);
            const current = itemIndex === index;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setIndex(itemIndex)}
                className={`h-11 w-full rounded-2xl text-base ${
                  current ? "bg-ink text-paper" : answered ? "bg-moss text-paper" : "bg-white text-ink"
                }`}
              >
                {itemIndex + 1}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
