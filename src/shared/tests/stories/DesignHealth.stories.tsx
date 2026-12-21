import type { Meta, StoryObj } from "@storybook/react-vite";

const reportUrl = "./design-health/index.html";

const meta = {
  title: "Design System/Design Health",
  parameters: { layout: "fullscreen" },
  tags: ["!test"],
  loaders: [
    async () => {
      try {
        const response = await fetch("./design-health/design-health.json", {
          cache: "no-store",
        });
        const report = response.ok && (await response.json());
        return { reportReady: report?.schemaVersion === 1 };
      } catch {
        return { reportReady: false };
      }
    },
  ],
} satisfies Meta;

export default meta;

export const Dashboard: StoryObj<typeof meta> = {
  render: (_args, { loaded }) => (
    <main className="min-h-screen bg-bg p-4 text-fg sm:p-6">
      {!loaded.reportReady ? (
        <>
          <h1 className="text-2xl font-semibold">Design Health</h1>
          <p className="mt-3">
            Нет отчёта в этой сборке. Запустите{" "}
            <code>npm run design:health</code> и откройте дашборд из собранного
            Storybook.
          </p>
        </>
      ) : (
        <>
          <a
            className="mb-3 inline-block underline"
            href={reportUrl}
            target="_blank"
            rel="noopener"
          >
            Открыть отчёт Design Health отдельно
          </a>
          <iframe
            className="h-[85vh] w-full rounded-md border"
            src={reportUrl}
            title="Design Health: визуальные проверки и дрейф"
          />
        </>
      )}
    </main>
  ),
};
