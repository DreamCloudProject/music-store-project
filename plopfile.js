export default function (plop) {
  // Хелпер собирает одиночные JSX-скобки в MDX: "{{" в Handlebars — это подстановка шаблона.
  plop.setHelper("jsxOf", (name, suffix) => `{${name}${suffix ?? ""}}`);

  const namePrompt = {
    type: "input",
    name: "name",
    message:
      "Имя компонента (PascalCase или kebab-case, например StatusChip или status-chip):",
    filter: (value) => value.trim(),
    validate: (value) => {
      const trimmed = value.trim();

      if (!trimmed) {
        return "Имя обязательно";
      }
      if (!/^[A-Za-z][A-Za-z0-9-]*$/.test(trimmed)) {
        return "Имя должно быть в PascalCase или kebab-case (например StatusChip или status-chip)";
      }

      return true;
    },
  };

  plop.setGenerator("component", {
    description:
      "Генерация UI-примитива (FSD shared/ui) со story и unit-тестом",
    prompts: [namePrompt],
    actions: [
      {
        type: "add",
        path: "src/shared/ui/{{kebabCase name}}.tsx",
        templateFile: "plop-templates/component.hbs",
        abortOnFail: true,
      },
      {
        type: "add",
        path: "src/shared/tests/stories/{{pascalCase name}}.stories.tsx",
        templateFile: "plop-templates/story.hbs",
        abortOnFail: true,
      },
      {
        type: "add",
        path: "src/shared/tests/unit/{{kebabCase name}}.unit.test.tsx",
        templateFile: "plop-templates/test.hbs",
        abortOnFail: true,
      },
    ],
  });

  plop.setGenerator("mdx", {
    description: "Генерация MDX-документации для существующего компонента",
    prompts: [namePrompt],
    actions: [
      {
        type: "add",
        path: "src/shared/tests/stories/{{pascalCase name}}.mdx",
        templateFile: "plop-templates/mdx.hbs",
        abortOnFail: true,
      },
    ],
  });
}
