import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

// Правила возвращены вместо тотального отключения: линтер должен ловить
// мёртвые импорты, случайный console.log в клиентском коде, debugger и
// переприсваиваемые let. Ветки (fallthrough), пустые catch и т.п. остаются
// мягкими — в прототипе они осознанны (обработка ошибок "проглотили и живём").
const eslintConfig = [
  ...nextCoreWebVitals,
  ...nextTypescript,
  {
    rules: {
      // TypeScript rules
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-non-null-assertion": "off",
      "@typescript-eslint/ban-ts-comment": "off",
      "@typescript-eslint/prefer-as-const": "off",
      "@typescript-eslint/no-unused-disable-directive": "off",
      // неиспользуемые переменные/импорты — сигнал; параметры функций — нет
      // (React-компоненты часто принимают пропсы "на будущее")
      "@typescript-eslint/no-unused-vars": ["warn", { args: "none", ignoreRestSiblings: true }],

      // React rules
      "react-hooks/exhaustive-deps": "warn",
      "react-hooks/purity": "off",
      "react/no-unescaped-entities": "off",
      "react/display-name": "off",
      "react/prop-types": "off",
      "react-compiler/react-compiler": "off",

      // Next.js rules
      "@next/next/no-img-element": "off",
      "@next/next/no-html-link-for-pages": "off",

      // General JavaScript rules
      "prefer-const": "error",
      "no-debugger": "error",
      // console.log в src — предупреждение; warn/error допустимы (серверные логи)
      "no-console": ["warn", { allow: ["warn", "error"] }],
      "no-unused-vars": ["warn", { args: "none", ignoreRestSiblings: true }],

      // Правила, остающиеся выключенными для прототипа
      "no-empty": "off", // пустые catch {} — нормальный паттерн "тихо деградируем"
      "no-irregular-whitespace": "off",
      "no-case-declarations": "off",
      "no-fallthrough": "off",
      "no-mixed-spaces-and-tabs": "off",
      "no-redeclare": "off",
      "no-undef": "off", // типизацию проверяет TypeScript
      "no-unreachable": "off",
      "no-useless-escape": "off",
    },
  },
  {
    // CLI-скрипты и тесты: console.log — их основной интерфейс вывода
    files: ["scripts/**", "test/**"],
    rules: {
      "no-console": "off",
    },
  },
  {
    // Сгенерированные shadcn/ui компоненты: неиспользуемые параметры
    // и переменные — нормальный паттерн библиотеки, не трогаем.
    files: ["src/components/ui/**", "src/hooks/**"],
    rules: {
      "no-unused-vars": "off",
      "@typescript-eslint/no-unused-vars": "off",
    },
  },
  {
    ignores: [
      "node_modules/**",
      ".next/**",
      "out/**",
      "build/**",
      "next-env.d.ts",
      "examples/**",
      "skills",
      "apps/**",
      "database/**",
      "infrastructure/**",
    ],
  },
];

export default eslintConfig;
