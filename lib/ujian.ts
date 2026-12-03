import { cookies } from "next/headers";
import fs from "fs/promises";
import path from "path";
import { dataPath } from "./data-path";

export type Choice = {
  id: string;
  text: string;
};

export type Question = {
  id: string;
  prompt: string;
  choices: Choice[];
  answer: string;
};

export type Exam = {
  id: string;
  subject: string;
  title: string;
  minutes: number;
  deadline: string;
  questions: Question[];
};

export type Attempt = {
  examId: string;
  answers: Record<string, string>;
  score: number;
  total: number;
  finishedAt: string;
};

const PROGRESS_PATH = dataPath("progress.json");
const NILAI_COOKIE = "banksoal_nilai";

export const EXAMS: Exam[] = [
  {
    id: "latihan-bilangan",
    subject: "Matematika",
    title: "Latihan Bilangan",
    minutes: 8,
    deadline: "2026-12-11T23:59:00+07:00",
    questions: [
      {
        id: "b1",
        prompt: "Hasil dari 12 + (−7) − (−3) adalah …",
        choices: [
          { id: "A", text: "2" },
          { id: "B", text: "8" },
          { id: "C", text: "−2" },
          { id: "D", text: "16" },
        ],
        answer: "B",
      },
      {
        id: "b2",
        prompt: "Hasil dari −4 × (−6) + 5 adalah …",
        choices: [
          { id: "A", text: "19" },
          { id: "B", text: "−29" },
          { id: "C", text: "29" },
          { id: "D", text: "−19" },
        ],
        answer: "C",
      },
      {
        id: "b3",
        prompt: "Hasil dari 36 : (−4) + 7 adalah …",
        choices: [
          { id: "A", text: "−2" },
          { id: "B", text: "2" },
          { id: "C", text: "−16" },
          { id: "D", text: "16" },
        ],
        answer: "A",
      },
      {
        id: "b4",
        prompt: "Nilai dari |−15| − |8| adalah …",
        choices: [
          { id: "A", text: "−7" },
          { id: "B", text: "7" },
          { id: "C", text: "23" },
          { id: "D", text: "−23" },
        ],
        answer: "B",
      },
      {
        id: "b5",
        prompt: "FPB dari 18 dan 24 adalah …",
        choices: [
          { id: "A", text: "4" },
          { id: "B", text: "6" },
          { id: "C", text: "8" },
          { id: "D", text: "12" },
        ],
        answer: "B",
      },
      {
        id: "b6",
        prompt: "Hasil dari 2³ × 3² adalah …",
        choices: [
          { id: "A", text: "36" },
          { id: "B", text: "48" },
          { id: "C", text: "72" },
          { id: "D", text: "18" },
        ],
        answer: "C",
      },
    ],
  },
  {
    id: "uts-matematika",
    subject: "Matematika",
    title: "Ujian Tengah Semester",
    minutes: 12,
    deadline: "2026-12-18T09:00:00+07:00",
    questions: [
      {
        id: "u1",
        prompt: "Hasil dari 3/4 + 1/2 adalah …",
        choices: [
          { id: "A", text: "4/6" },
          { id: "B", text: "5/4" },
          { id: "C", text: "1" },
          { id: "D", text: "2/3" },
        ],
        answer: "B",
      },
      {
        id: "u2",
        prompt: "Pada peta berskala 1 : 500, jarak 4 cm mewakili jarak sebenarnya …",
        choices: [
          { id: "A", text: "20 m" },
          { id: "B", text: "200 m" },
          { id: "C", text: "2 m" },
          { id: "D", text: "40 m" },
        ],
        answer: "A",
      },
      {
        id: "u3",
        prompt: "Penyelesaian dari 2x + 5 = 17 adalah …",
        choices: [
          { id: "A", text: "x = 5" },
          { id: "B", text: "x = 11" },
          { id: "C", text: "x = 6" },
          { id: "D", text: "x = 8" },
        ],
        answer: "C",
      },
      {
        id: "u4",
        prompt: "Rata-rata dari data 6, 8, 10, 8, 8 adalah …",
        choices: [
          { id: "A", text: "7" },
          { id: "B", text: "8" },
          { id: "C", text: "9" },
          { id: "D", text: "10" },
        ],
        answer: "B",
      },
      {
        id: "u5",
        prompt: "Peluang muncul mata dadu genap pada satu kali lemparan adalah …",
        choices: [
          { id: "A", text: "1/6" },
          { id: "B", text: "1/3" },
          { id: "C", text: "1/2" },
          { id: "D", text: "2/3" },
        ],
        answer: "C",
      },
      {
        id: "u6",
        prompt: "Luas persegi panjang dengan panjang 8 cm dan lebar 5 cm adalah …",
        choices: [
          { id: "A", text: "13 cm²" },
          { id: "B", text: "26 cm²" },
          { id: "C", text: "40 cm²" },
          { id: "D", text: "80 cm²" },
        ],
        answer: "C",
      },
    ],
  },
  {
    id: "latihan-aljabar",
    subject: "Matematika",
    title: "Latihan Aljabar",
    minutes: 10,
    deadline: "2026-11-20T15:00:00+07:00",
    questions: [
      {
        id: "a1",
        prompt: "Jika 2x + 3 = 11, nilai x adalah …",
        choices: [
          { id: "A", text: "3" },
          { id: "B", text: "4" },
          { id: "C", text: "5" },
          { id: "D", text: "7" },
        ],
        answer: "B",
      },
      {
        id: "a2",
        prompt: "Jika 5(x − 2) = 15, nilai x adalah …",
        choices: [
          { id: "A", text: "3" },
          { id: "B", text: "4" },
          { id: "C", text: "5" },
          { id: "D", text: "7" },
        ],
        answer: "C",
      },
      {
        id: "a3",
        prompt: "Nilai x² untuk x = −3 adalah …",
        choices: [
          { id: "A", text: "−9" },
          { id: "B", text: "6" },
          { id: "C", text: "9" },
          { id: "D", text: "−6" },
        ],
        answer: "C",
      },
      {
        id: "a4",
        prompt: "Bentuk sederhana dari 3a + 2a adalah …",
        choices: [
          { id: "A", text: "5a" },
          { id: "B", text: "6a" },
          { id: "C", text: "5a²" },
          { id: "D", text: "a⁵" },
        ],
        answer: "A",
      },
      {
        id: "a5",
        prompt: "Jika y = 2x − 1 dan x = 4, nilai y adalah …",
        choices: [
          { id: "A", text: "5" },
          { id: "B", text: "6" },
          { id: "C", text: "7" },
          { id: "D", text: "9" },
        ],
        answer: "C",
      },
    ],
  },
];

const SEEDED: Attempt = {
  examId: "latihan-aljabar",
  answers: { a1: "B", a2: "C", a3: "A", a4: "A", a5: "C" },
  score: 4,
  total: 5,
  finishedAt: "2026-11-18T10:30:00+07:00",
};

type ProgressFile = Record<string, Attempt[]>;

let chain: Promise<unknown> = Promise.resolve();

function locked<T>(fn: () => Promise<T>): Promise<T> {
  const run = chain.then(fn, fn);
  chain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export function getExam(id: string) {
  return EXAMS.find((exam) => exam.id === id) ?? null;
}

export function publicQuestions(exam: Exam) {
  return exam.questions.map(({ id, prompt, choices }) => ({ id, prompt, choices }));
}

export function scoreAnswers(exam: Exam, answers: Record<string, string>) {
  let score = 0;
  for (const question of exam.questions) {
    if (answers[question.id] === question.answer) score += 1;
  }
  return { score, total: exam.questions.length };
}

export async function readAttempts(username: string) {
  const all = await readProgress();
  return all[username] ?? [];
}

export async function saveAttempt(username: string, exam: Exam, answers: Record<string, string>) {
  const graded = scoreAnswers(exam, answers);
  const attempt: Attempt = {
    examId: exam.id,
    answers,
    score: graded.score,
    total: graded.total,
    finishedAt: new Date().toISOString(),
  };
  await locked(async () => {
    const all = await readProgress();
    const list = all[username] ?? [];
    const next = list.filter((item) => item.examId !== exam.id);
    next.push(attempt);
    all[username] = next;
    await writeProgress(all);
  });
  return attempt;
}

async function readProgress(): Promise<ProgressFile> {
  if (process.env.VERCEL) {
    try {
      const raw = (await cookies()).get(NILAI_COOKIE)?.value;
      if (!raw) return {};
      const parsed = JSON.parse(raw) as ProgressFile;
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }
  try {
    const raw = await fs.readFile(PROGRESS_PATH, "utf8");
    const parsed = JSON.parse(raw) as ProgressFile;
    if (!parsed || typeof parsed !== "object") return { siswa: [SEEDED] };
    return parsed;
  } catch {
    return { siswa: [SEEDED] };
  }
}

async function writeProgress(all: ProgressFile) {
  if (process.env.VERCEL) {
    (await cookies()).set(NILAI_COOKIE, JSON.stringify(all), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 180,
    });
    return;
  }
  await fs.mkdir(path.dirname(PROGRESS_PATH), { recursive: true });
  await fs.writeFile(PROGRESS_PATH, JSON.stringify(all, null, 2), "utf8");
}

export function formatDeadline(iso: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}
