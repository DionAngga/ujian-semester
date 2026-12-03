import type { Role } from "@/lib/auth";
import { SiteNav } from "@/components/SiteNav";

export function SiteHeader({
  title,
  schoolName,
  role,
}: {
  title: string;
  schoolName: string;
  role: Role | null;
}) {
  return <SiteNav title={title} schoolName={schoolName} role={role} />;
}

export function SiteFooter({ folderId }: { folderId: string }) {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-6 text-sm text-ink/60 sm:px-6">
        <p>
          Setiap PDF di{" "}
          <a
            className="underline decoration-moss/40 underline-offset-2 hover:text-moss"
            href={`https://drive.google.com/drive/folders/${folderId}`}
            target="_blank"
            rel="noreferrer"
          >
            folder Google Drive
          </a>{" "}
          ditampilkan utuh. Soal baru di folder itu ikut muncul. Siswa hanya melihat soal.
        </p>
      </div>
    </footer>
  );
}
